import { RaftCluster } from '../src/services/RaftOrchestrator'

const c = new RaftCluster(5)

// 1) run until a leader emerges
let leader = null as ReturnType<typeof c.nodes.find> | null
for (let i = 0; i < 4000 && !leader; i++) {
  c.tick(20)
  leader = c.nodes.find((n) => n.role === 'leader') ?? null
}
console.log('ELECTION → now=%d leader=%s term=%s', Math.round(c.now), leader?.id, leader?.currentTerm)

// 2) submit three commands
c.submit('SET a 1')
c.submit('SET b 2')
c.submit('SET a 9')

// 3) run to replicate + commit
for (let i = 0; i < 800; i++) c.tick(20)

const snap = c.getSnapshot()
console.log('LEADER log length =', leader?.log.entries.length)
console.log(
  'NODES:',
  c.nodes.map((n) => `${n.id}:len${n.log.entries.length}:commit${n.log.commitIndex}:${n.role}`).join('  '),
)
console.log('COMMITTED applied =', snap.stateMachine.applied, 'kv =', JSON.stringify(snap.stateMachine.kv))

// 4) crash the leader and verify a new one is elected
const oldLeader = leader!.id
c.killNode(oldLeader)
let newLeader = null as typeof leader
for (let i = 0; i < 4000 && (!newLeader || newLeader.id === oldLeader); i++) {
  c.tick(20)
  newLeader = c.nodes.find((n) => n.alive && n.role === 'leader') ?? null
}
console.log('AFTER CRASH of %s → new leader=%s term=%s', oldLeader, newLeader?.id, newLeader?.currentTerm)
