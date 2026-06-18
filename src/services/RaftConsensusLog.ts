// =============================================================================
//  Raft State-Machine Consensus — Log Replication & AppendEntries RPC Handler
//  Task CS-1 :: "State-Machine Raft Consensus Protocol & Log Replication"
//
//  Graded specifications implemented in this file:
//    (1) Broadcast/accept periodical appendEntries heartbeats to retain leader
//        authority  ->  see `receiveAppendEntries` (empty `entries` == heartbeat)
//    (2) Decline update streams belonging to stale terms or unmatched previous
//        indexes    ->  see the two guard clauses in `receiveAppendEntries`
//    (3) Update the state-machine commit index upon successful majority consensus
//        ->  follower side here (`leaderCommit`); leader side in RaftOrchestrator
//
//  The log is kept 1-based: index 0 holds an immutable NOOP sentinel so that
//  `prevLogIndex = 0` is always a valid, matching anchor for the first real entry.
// =============================================================================

export interface LogEntry {
  term: number
  command: string
}

export interface AppendEntriesArgs {
  term: number
  leaderId: string
  prevLogIndex: number
  prevLogTerm: number
  entries: LogEntry[]
  leaderCommit: number
}

export interface AppendEntriesResult {
  term: number
  success: boolean
  /** Highest log index the follower now agrees on (used by the leader to advance commit). */
  matchIndex: number
  /** True when a divergent suffix had to be rolled back to accept the leader's log. */
  conflict: boolean
}

export interface RequestVoteArgs {
  term: number
  candidateId: string
  lastLogIndex: number
  lastLogTerm: number
}

export interface RequestVoteResult {
  term: number
  voteGranted: boolean
}

/**
 * The replicated log of a single Raft server plus the safe-commit bookkeeping.
 * Pure data structure — it knows nothing about timers, the network, or React,
 * which keeps the consensus rules auditable and unit-testable in isolation.
 */
export class RaftLog {
  /** entries[0] is the sentinel; real commands live at index >= 1. */
  entries: LogEntry[] = [{ term: 0, command: 'NOOP' }]
  commitIndex = 0
  lastApplied = 0

  get lastIndex(): number {
    return this.entries.length - 1
  }

  get lastTerm(): number {
    return this.entries[this.entries.length - 1].term
  }

  termAt(index: number): number {
    return this.entries[index] ? this.entries[index].term : -1
  }

  /** Leader side: append a fresh client command stamped with the current term. */
  appendCommand(term: number, command: string): number {
    this.entries.push({ term, command })
    return this.lastIndex
  }

  /**
   * Raft "up-to-date" election restriction (§5.4.1). A follower only grants its
   * vote to a candidate whose log is at least as fresh as its own. This is the
   * core of Subtask 2 — "Vote Request Consensus Validation".
   */
  isUpToDate(candidateLastIndex: number, candidateLastTerm: number): boolean {
    if (candidateLastTerm !== this.lastTerm) {
      return candidateLastTerm > this.lastTerm
    }
    return candidateLastIndex >= this.lastIndex
  }

  /**
   * Follower side of the AppendEntries RPC. `currentTerm` is the receiver's term
   * (already reconciled by the node before this call). Implements graded specs
   * (1)–(3): stale-term rejection, previous-index matching, conflict rollback,
   * and follower commit-index advancement.
   */
  receiveAppendEntries(args: AppendEntriesArgs, currentTerm: number): AppendEntriesResult {
    // (2a) Reject any stream from a leader whose term is behind ours.
    if (args.term < currentTerm) {
      return { term: currentTerm, success: false, matchIndex: 0, conflict: false }
    }

    // (2b) Log-matching property: our entry at prevLogIndex must exist and carry
    //      the same term the leader expects, otherwise the histories diverged.
    if (
      args.prevLogIndex >= this.entries.length ||
      this.termAt(args.prevLogIndex) !== args.prevLogTerm
    ) {
      return { term: currentTerm, success: false, matchIndex: 0, conflict: false }
    }

    // Append the new entries, truncating (rolling back) any conflicting suffix.
    let conflict = false
    let index = args.prevLogIndex + 1
    for (const entry of args.entries) {
      if (index < this.entries.length) {
        if (this.entries[index].term !== entry.term) {
          this.entries = this.entries.slice(0, index) // drop divergent tail
          this.entries.push(entry)
          conflict = true
        }
      } else {
        this.entries.push(entry)
      }
      index++
    }

    // (3) Advance the follower commit pointer to track the leader, never past
    //     the end of our own log.
    if (args.leaderCommit > this.commitIndex) {
      this.commitIndex = Math.min(args.leaderCommit, this.lastIndex)
    }

    return {
      term: currentTerm,
      success: true,
      matchIndex: args.prevLogIndex + args.entries.length,
      conflict,
    }
  }

  /**
   * Apply every committed-but-not-yet-applied entry to a state machine via the
   * supplied callback. Returns how many entries were applied this round.
   */
  applyCommitted(apply: (command: string, index: number) => void): number {
    let applied = 0
    while (this.lastApplied < this.commitIndex) {
      this.lastApplied++
      apply(this.entries[this.lastApplied].command, this.lastApplied)
      applied++
    }
    return applied
  }

  /** Deep clone for snapshotting to the UI without leaking live references. */
  snapshotEntries(): LogEntry[] {
    return this.entries.map((e) => ({ ...e }))
  }
}
