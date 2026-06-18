// =============================================================================
//  Raft Consensus Protocol Coordinator (cluster orchestrator)
//  Task BE-5 :: "Raft Consensus Protocol Coordinator"
//
//  Graded specifications implemented in this file:
//    (1) Maintain an active cluster mimicking Candidate / Follower / Leader nodes
//    (2) Trigger heartbeats to display leadership updates on the control board
//    (3) Commit logs on majority consent and trace rollbacks on network-partition
//        recovery
//
//  Learning objectives covered:
//    - Leader election with randomized term timeouts (Subtask 1)
//    - Quorum voting law N/2 + 1 (`majority()`)
//    - Graceful handling of node splits and dropouts (kill / revive / partition)
//
//  The orchestrator models a real asynchronous network: every RPC is an in-flight
//  message with latency, and a message that crosses a partition cut (or targets a
//  dead node) is silently dropped — exactly how Raft experiences the real world.
// =============================================================================

import {
  RaftLog,
  type AppendEntriesArgs,
  type AppendEntriesResult,
  type LogEntry,
  type RequestVoteArgs,
  type RequestVoteResult,
} from './RaftConsensusLog'

export type NodeRole = 'follower' | 'candidate' | 'leader'
export type RpcKind = 'RequestVote' | 'RequestVoteReply' | 'AppendEntries' | 'AppendEntriesReply'

type RpcPayload = AppendEntriesArgs | AppendEntriesResult | RequestVoteArgs | RequestVoteResult

interface Message {
  id: number
  kind: RpcKind
  from: string
  to: string
  sentAt: number
  arriveAt: number
  payload: RpcPayload
}

export type EventTone = 'info' | 'leader' | 'vote' | 'commit' | 'warn' | 'danger'

export interface RaftEvent {
  id: number
  t: number
  nodeId?: string
  tone: EventTone
  en: string
  ar: string
}

export interface NodeSnapshot {
  id: string
  role: NodeRole
  currentTerm: number
  votedFor: string | null
  alive: boolean
  log: LogEntry[]
  commitIndex: number
  votes: number
  /** 0..1 progress toward the next election timeout (followers & candidates). */
  electionProgress: number
  group: number
}

export interface PacketSnapshot {
  id: number
  kind: RpcKind
  from: string
  to: string
  progress: number
  success?: boolean
}

export interface ClusterSnapshot {
  now: number
  nodes: NodeSnapshot[]
  packets: PacketSnapshot[]
  leaderId: string | null
  term: number
  quorum: number
  size: number
  partitioned: boolean
  stateMachine: { applied: number; kv: Record<string, string> }
  events: RaftEvent[]
}

export interface RaftConfig {
  electionMin: number
  electionMax: number
  heartbeatInterval: number
  latencyMin: number
  latencyMax: number
}

export const DEFAULT_CONFIG: RaftConfig = {
  electionMin: 2600,
  electionMax: 5200,
  heartbeatInterval: 950,
  latencyMin: 120,
  latencyMax: 420,
}

const LETTERS = 'ABCDEFGHIJ'

class RaftNode {
  id: string
  role: NodeRole = 'follower'
  currentTerm = 0
  votedFor: string | null = null
  leaderId: string | null = null
  alive = true
  log = new RaftLog()
  votes = new Set<string>()

  // Election timing
  electionTimeoutAt = 0
  electionResetAt = 0
  electionDuration = 1

  // Leader bookkeeping
  nextHeartbeatAt = 0
  nextIndex: Record<string, number> = {}
  matchIndex: Record<string, number> = {}

  constructor(id: string) {
    this.id = id
  }
}

export class RaftCluster {
  now = 0
  config: RaftConfig
  nodes: RaftNode[] = []
  events: RaftEvent[] = []

  private messages: Message[] = []
  private partitions: string[][] | null = null
  private msgSeq = 1
  private evtSeq = 1

  constructor(size = 5, config: RaftConfig = DEFAULT_CONFIG) {
    this.config = { ...config }
    this.reset(size)
  }

  // ---------------------------------------------------------------------------
  // Cluster lifecycle
  // ---------------------------------------------------------------------------

  reset(size: number): void {
    this.now = 0
    this.messages = []
    this.events = []
    this.partitions = null
    this.msgSeq = 1
    this.evtSeq = 1
    this.nodes = []
    for (let i = 0; i < size; i++) {
      const node = new RaftNode(LETTERS[i])
      this.resetElectionTimer(node)
      this.nodes.push(node)
    }
    this.emit('info', undefined, `Cluster booted with ${size} servers — all followers.`, `إقلاع الكلستر بـ ${size} مخدمات — جميعها تابعة (Followers).`)
  }

  /** Quorum law: a strict majority of the whole cluster (N/2 + 1). */
  majority(): number {
    return Math.floor(this.nodes.length / 2) + 1
  }

  private node(id: string): RaftNode | undefined {
    return this.nodes.find((n) => n.id === id)
  }

  private rand(min: number, max: number): number {
    return min + Math.random() * (max - min)
  }

  // ---------------------------------------------------------------------------
  // Network model
  // ---------------------------------------------------------------------------

  private groupOf(id: string): number {
    if (!this.partitions) return 0
    for (let g = 0; g < this.partitions.length; g++) {
      if (this.partitions[g].includes(id)) return g
    }
    return 0
  }

  private reachable(from: string, to: string): boolean {
    const a = this.node(from)
    const b = this.node(to)
    if (!a || !b || !a.alive || !b.alive) return false
    if (!this.partitions) return true
    return this.groupOf(from) === this.groupOf(to)
  }

  private send(kind: RpcKind, from: string, to: string, payload: RpcPayload): void {
    this.messages.push({
      id: this.msgSeq++,
      kind,
      from,
      to,
      sentAt: this.now,
      arriveAt: this.now + this.rand(this.config.latencyMin, this.config.latencyMax),
      payload,
    })
  }

  private emit(tone: EventTone, nodeId: string | undefined, en: string, ar: string): void {
    this.events.push({ id: this.evtSeq++, t: this.now, nodeId, tone, en, ar })
    if (this.events.length > 220) this.events.splice(0, this.events.length - 220)
  }

  // ---------------------------------------------------------------------------
  // Simulation tick
  // ---------------------------------------------------------------------------

  tick(dt: number): void {
    this.now += dt

    // 1) Deliver every message whose travel time has elapsed.
    const arrived = this.messages.filter((m) => m.arriveAt <= this.now)
    this.messages = this.messages.filter((m) => m.arriveAt > this.now)
    for (const msg of arrived) {
      if (!this.reachable(msg.from, msg.to)) continue // dropped across the cut
      this.deliver(msg)
    }

    // 2) Drive each live node's periodic behaviour.
    for (const n of this.nodes) {
      if (!n.alive) continue
      if (n.role === 'leader') {
        if (this.now >= n.nextHeartbeatAt) this.broadcastAppendEntries(n)
      } else if (this.now >= n.electionTimeoutAt) {
        this.startElection(n)
      }
    }
  }

  private deliver(msg: Message): void {
    const n = this.node(msg.to)
    if (!n || !n.alive) return
    switch (msg.kind) {
      case 'RequestVote':
        this.onRequestVote(n, msg.payload as RequestVoteArgs)
        break
      case 'RequestVoteReply':
        this.onRequestVoteReply(n, msg.from, msg.payload as RequestVoteResult)
        break
      case 'AppendEntries':
        this.onAppendEntries(n, msg.payload as AppendEntriesArgs)
        break
      case 'AppendEntriesReply':
        this.onAppendEntriesReply(n, msg.from, msg.payload as AppendEntriesResult)
        break
    }
  }

  // ---------------------------------------------------------------------------
  // Election (Subtask 1 + 2)
  // ---------------------------------------------------------------------------

  private resetElectionTimer(n: RaftNode): void {
    n.electionDuration = this.rand(this.config.electionMin, this.config.electionMax)
    n.electionResetAt = this.now
    n.electionTimeoutAt = this.now + n.electionDuration
  }

  private startElection(n: RaftNode): void {
    // Subtask 1: silence from the leader for longer than the election timeout
    // promotes this follower to a candidate for a brand-new term.
    n.role = 'candidate'
    n.currentTerm++
    n.votedFor = n.id
    n.votes = new Set([n.id])
    n.leaderId = null
    this.resetElectionTimer(n)
    this.emit('vote', n.id, `${n.id} election timeout → candidate, term ${n.currentTerm}.`, `انتهت مهلة ${n.id} → أصبح مرشّحاً، الفترة ${n.currentTerm}.`)

    // A single-server cluster is its own majority.
    if (this.majority() <= 1) {
      this.becomeLeader(n)
      return
    }

    const args: RequestVoteArgs = {
      term: n.currentTerm,
      candidateId: n.id,
      lastLogIndex: n.log.lastIndex,
      lastLogTerm: n.log.lastTerm,
    }
    for (const peer of this.nodes) {
      if (peer.id !== n.id) this.send('RequestVote', n.id, peer.id, args)
    }
  }

  private onRequestVote(n: RaftNode, args: RequestVoteArgs): void {
    if (args.term > n.currentTerm) this.stepDown(n, args.term)

    // Subtask 2: grant only for an equal-or-newer term, when we have not already
    // voted this term, and the candidate's log is at least as up-to-date as ours.
    let granted = false
    if (
      args.term === n.currentTerm &&
      (n.votedFor === null || n.votedFor === args.candidateId) &&
      n.log.isUpToDate(args.lastLogIndex, args.lastLogTerm)
    ) {
      n.votedFor = args.candidateId
      granted = true
      this.resetElectionTimer(n)
    }

    const reply: RequestVoteResult = { term: n.currentTerm, voteGranted: granted }
    this.send('RequestVoteReply', n.id, args.candidateId, reply)
  }

  private onRequestVoteReply(n: RaftNode, from: string, reply: RequestVoteResult): void {
    if (reply.term > n.currentTerm) {
      this.stepDown(n, reply.term)
      return
    }
    if (n.role !== 'candidate' || reply.term !== n.currentTerm) return
    if (reply.voteGranted) {
      n.votes.add(from)
      if (n.votes.size >= this.majority()) this.becomeLeader(n)
    }
  }

  private becomeLeader(n: RaftNode): void {
    n.role = 'leader'
    n.leaderId = n.id
    for (const peer of this.nodes) {
      if (peer.id === n.id) continue
      n.nextIndex[peer.id] = n.log.lastIndex + 1
      n.matchIndex[peer.id] = 0
    }
    this.emit('leader', n.id, `👑 ${n.id} won the vote (${n.votes.size}/${this.nodes.length}) — leader for term ${n.currentTerm}.`, `👑 فاز ${n.id} بالأصوات (${n.votes.size}/${this.nodes.length}) — قائد للفترة ${n.currentTerm}.`)
    this.broadcastAppendEntries(n) // assert authority immediately
  }

  // ---------------------------------------------------------------------------
  // Heartbeats & log replication (graded specs 1–3)
  // ---------------------------------------------------------------------------

  private broadcastAppendEntries(leader: RaftNode): void {
    leader.nextHeartbeatAt = this.now + this.config.heartbeatInterval
    for (const peer of this.nodes) {
      if (peer.id === leader.id) continue
      const nextIdx = leader.nextIndex[peer.id] ?? leader.log.lastIndex + 1
      const prevLogIndex = nextIdx - 1
      const entries = leader.log.entries.slice(nextIdx).map((e) => ({ ...e }))
      const args: AppendEntriesArgs = {
        term: leader.currentTerm,
        leaderId: leader.id,
        prevLogIndex,
        prevLogTerm: leader.log.termAt(prevLogIndex),
        entries,
        leaderCommit: leader.log.commitIndex,
      }
      this.send('AppendEntries', leader.id, peer.id, args)
    }
  }

  private onAppendEntries(n: RaftNode, args: AppendEntriesArgs): void {
    // Stale leader — refuse and report our higher term so it steps down.
    if (args.term < n.currentTerm) {
      this.send('AppendEntriesReply', n.id, args.leaderId, {
        term: n.currentTerm,
        success: false,
        matchIndex: 0,
        conflict: false,
      })
      return
    }

    // Valid current leader: accept its authority and refresh the election timer.
    if (args.term > n.currentTerm) {
      n.currentTerm = args.term
      n.votedFor = null
    }
    n.role = 'follower'
    n.leaderId = args.leaderId
    this.resetElectionTimer(n)

    const result = n.log.receiveAppendEntries(args, n.currentTerm)
    if (result.conflict) {
      this.emit('warn', n.id, `${n.id} rolled back a divergent log suffix to match leader ${args.leaderId}.`, `${n.id} تراجع عن ذيل سجل متضارب ليطابق القائد ${args.leaderId}.`)
    }
    this.send('AppendEntriesReply', n.id, args.leaderId, result)
  }

  private onAppendEntriesReply(n: RaftNode, from: string, reply: AppendEntriesResult): void {
    if (reply.term > n.currentTerm) {
      this.stepDown(n, reply.term)
      return
    }
    if (n.role !== 'leader') return

    if (reply.success) {
      n.matchIndex[from] = Math.max(n.matchIndex[from] ?? 0, reply.matchIndex)
      n.nextIndex[from] = n.matchIndex[from] + 1
      this.advanceCommit(n)
    } else {
      // Log mismatch — back off this follower's index and retry next heartbeat.
      n.nextIndex[from] = Math.max(1, (n.nextIndex[from] ?? 1) - 1)
    }
  }

  /**
   * Spec (3): the leader advances the commit index to the highest entry that is
   * stored on a majority of servers AND belongs to the leader's current term.
   */
  private advanceCommit(leader: RaftNode): void {
    for (let idx = leader.log.lastIndex; idx > leader.log.commitIndex; idx--) {
      if (leader.log.termAt(idx) !== leader.currentTerm) continue
      let replicas = 1 // the leader itself
      for (const peer of this.nodes) {
        if (peer.id !== leader.id && (leader.matchIndex[peer.id] ?? 0) >= idx) replicas++
      }
      if (replicas >= this.majority()) {
        leader.log.commitIndex = idx
        this.emit('commit', leader.id, `✅ Entry #${idx} committed — replicated on ${replicas}/${this.nodes.length} servers.`, `✅ تم اعتماد السجل #${idx} — مكرّر على ${replicas}/${this.nodes.length} مخدمات.`)
        break
      }
    }
  }

  private stepDown(n: RaftNode, term: number): void {
    const was = n.role
    n.currentTerm = term
    n.role = 'follower'
    n.votedFor = null
    n.votes.clear()
    n.leaderId = null
    this.resetElectionTimer(n)
    if (was === 'leader') {
      this.emit('warn', n.id, `${n.id} discovered a higher term (${term}) and stepped down to follower.`, `${n.id} اكتشف فترة أحدث (${term}) وتنازل ليصبح تابعاً.`)
    }
  }

  // ---------------------------------------------------------------------------
  // Operator controls (the "control board")
  // ---------------------------------------------------------------------------

  /** Submit a client command; the leader appends it and replicates immediately. */
  submit(command: string): boolean {
    const leader = this.nodes.find((n) => n.alive && n.role === 'leader')
    if (!leader) {
      this.emit('danger', undefined, `Client command "${command}" rejected — no elected leader right now.`, `رُفض أمر العميل "${command}" — لا يوجد قائد منتخب حالياً.`)
      return false
    }
    const index = leader.log.appendCommand(leader.currentTerm, command)
    this.emit('info', leader.id, `Client wrote "${command}" → appended at ${leader.id} log #${index} (uncommitted).`, `كتب العميل "${command}" → أُضيف في سجل ${leader.id} #${index} (غير معتمد بعد).`)
    this.broadcastAppendEntries(leader)
    return true
  }

  killNode(id: string): void {
    const n = this.node(id)
    if (!n || !n.alive) return
    const wasLeader = n.role === 'leader'
    n.alive = false
    n.role = 'follower'
    this.emit('danger', id, `💥 ${id} crashed${wasLeader ? ' (it was the leader!)' : ''}.`, `💥 تعطّل ${id}${wasLeader ? ' (وكان هو القائد!)' : ''}.`)
  }

  reviveNode(id: string): void {
    const n = this.node(id)
    if (!n || n.alive) return
    n.alive = true
    n.role = 'follower'
    n.votes.clear()
    this.resetElectionTimer(n)
    this.emit('info', id, `${id} rejoined the cluster (term ${n.currentTerm}, log #${n.log.lastIndex}).`, `عاد ${id} إلى الكلستر (الفترة ${n.currentTerm}، السجل #${n.log.lastIndex}).`)
  }

  /** Toggle a symmetric network split into a minority/majority partition. */
  togglePartition(): boolean {
    if (this.partitions) {
      this.partitions = null
      this.emit('info', undefined, `🔗 Network partition healed — all servers can talk again.`, `🔗 تعافى انقسام الشبكة — كل المخدمات تتواصل مجدداً.`)
      return false
    }
    const ids = this.nodes.map((n) => n.id)
    const cut = Math.floor(ids.length / 2)
    this.partitions = [ids.slice(0, cut), ids.slice(cut)]
    this.emit('danger', undefined, `✂️ Network partitioned: {${this.partitions[0].join(',')}} | {${this.partitions[1].join(',')}}. The minority side cannot commit.`, `✂️ انقسمت الشبكة: {${this.partitions[0].join('،')}} | {${this.partitions[1].join('،')}}. الجهة الأقلية لا تستطيع الاعتماد.`)
    return true
  }

  isPartitioned(): boolean {
    return this.partitions !== null
  }

  addNode(): void {
    if (this.nodes.length >= LETTERS.length) return
    const node = new RaftNode(LETTERS[this.nodes.length])
    this.resetElectionTimer(node)
    this.nodes.push(node)
    this.emit('info', node.id, `${node.id} provisioned and joined as a follower.`, `تمت إضافة ${node.id} وانضم كتابع.`)
  }

  removeNode(): void {
    if (this.nodes.length <= 1) return
    const removed = this.nodes.pop()!
    this.messages = this.messages.filter((m) => m.from !== removed.id && m.to !== removed.id)
    if (this.partitions) this.partitions = this.partitions.map((g) => g.filter((x) => x !== removed.id))
    this.emit('warn', removed.id, `${removed.id} was decommissioned. Quorum is now ${this.majority()}/${this.nodes.length}.`, `تم سحب ${removed.id}. النصاب الآن ${this.majority()}/${this.nodes.length}.`)
  }

  // ---------------------------------------------------------------------------
  // Snapshot for the UI
  // ---------------------------------------------------------------------------

  getSnapshot(): ClusterSnapshot {
    const leader = this.nodes.find((n) => n.alive && n.role === 'leader') ?? null

    // Derive the replicated state machine from the leader's committed prefix
    // (committed entries are guaranteed identical across the majority).
    const kv: Record<string, string> = {}
    let applied = 0
    if (leader) {
      for (let i = 1; i <= leader.log.commitIndex; i++) {
        applyCommandToKv(kv, leader.log.entries[i].command)
        applied++
      }
    }

    const packets: PacketSnapshot[] = this.messages
      .filter((m) => this.reachable(m.from, m.to))
      .map((m) => ({
        id: m.id,
        kind: m.kind,
        from: m.from,
        to: m.to,
        progress: clamp01((this.now - m.sentAt) / Math.max(1, m.arriveAt - m.sentAt)),
        success:
          m.kind === 'AppendEntriesReply' || m.kind === 'RequestVoteReply'
            ? (m.payload as AppendEntriesResult & RequestVoteResult).success ??
              (m.payload as RequestVoteResult).voteGranted
            : undefined,
      }))

    const nodes: NodeSnapshot[] = this.nodes.map((n) => ({
      id: n.id,
      role: n.role,
      currentTerm: n.currentTerm,
      votedFor: n.votedFor,
      alive: n.alive,
      log: n.log.snapshotEntries(),
      commitIndex: n.log.commitIndex,
      votes: n.votes.size,
      electionProgress:
        n.alive && n.role !== 'leader'
          ? clamp01((this.now - n.electionResetAt) / Math.max(1, n.electionDuration))
          : 0,
      group: this.groupOf(n.id),
    }))

    return {
      now: this.now,
      nodes,
      packets,
      leaderId: leader ? leader.id : null,
      term: this.nodes.reduce((mx, n) => Math.max(mx, n.currentTerm), 0),
      quorum: this.majority(),
      size: this.nodes.length,
      partitioned: this.isPartitioned(),
      stateMachine: { applied, kv },
      events: this.events.slice(-60),
    }
  }
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x
}

/** Tiny command interpreter for the demo state machine: SET k v / DEL k. */
function applyCommandToKv(kv: Record<string, string>, command: string): void {
  const parts = command.trim().split(/\s+/)
  const op = (parts[0] ?? '').toUpperCase()
  if (op === 'SET' && parts.length >= 3) {
    kv[parts[1]] = parts.slice(2).join(' ')
  } else if (op === 'DEL' && parts.length >= 2) {
    delete kv[parts[1]]
  } else if (command && command !== 'NOOP') {
    kv[`op#${Object.keys(kv).length + 1}`] = command
  }
}
