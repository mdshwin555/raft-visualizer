import { useCallback, useEffect, useRef, useState } from 'react'
import { RaftCluster, type ClusterSnapshot } from './services/RaftOrchestrator'

/**
 * React binding around the framework-agnostic {@link RaftCluster} engine.
 * A single requestAnimationFrame loop advances simulated time and pushes a fresh
 * immutable snapshot into React state every frame, so the UI is a pure function
 * of the consensus engine's state.
 */
export function useRaft(initialSize = 5) {
  const clusterRef = useRef<RaftCluster | null>(null)
  if (clusterRef.current === null) clusterRef.current = new RaftCluster(initialSize)
  const cluster = clusterRef.current

  const [snapshot, setSnapshot] = useState<ClusterSnapshot>(() => cluster.getSnapshot())
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)

  const playingRef = useRef(playing)
  const speedRef = useRef(speed)
  useEffect(() => {
    playingRef.current = playing
  }, [playing])
  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (t: number) => {
      const realDelta = t - last
      last = t
      if (playingRef.current) {
        // Cap the real delta (a backgrounded tab can produce huge gaps) then
        // scale by the speed multiplier and integrate in fixed slices so timers
        // never overshoot at high speeds.
        let remaining = Math.min(realDelta, 80) * speedRef.current
        const SLICE = 30
        while (remaining > 0) {
          cluster.tick(Math.min(SLICE, remaining))
          remaining -= SLICE
        }
      }
      setSnapshot(cluster.getSnapshot())
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cluster])

  const submit = useCallback((cmd: string) => cluster.submit(cmd), [cluster])
  const killNode = useCallback((id: string) => cluster.killNode(id), [cluster])
  const reviveNode = useCallback((id: string) => cluster.reviveNode(id), [cluster])
  const toggleNode = useCallback(
    (id: string) => {
      const n = cluster.getSnapshot().nodes.find((x) => x.id === id)
      if (!n) return
      if (n.alive) cluster.killNode(id)
      else cluster.reviveNode(id)
    },
    [cluster],
  )
  const killLeader = useCallback(() => {
    const leaderId = cluster.getSnapshot().leaderId
    if (leaderId) cluster.killNode(leaderId)
  }, [cluster])
  const togglePartition = useCallback(() => cluster.togglePartition(), [cluster])
  const addNode = useCallback(() => cluster.addNode(), [cluster])
  const removeNode = useCallback(() => cluster.removeNode(), [cluster])
  const reset = useCallback((size?: number) => cluster.reset(size ?? cluster.nodes.length), [cluster])

  return {
    snapshot,
    playing,
    setPlaying,
    speed,
    setSpeed,
    submit,
    killNode,
    reviveNode,
    toggleNode,
    killLeader,
    togglePartition,
    addNode,
    removeNode,
    reset,
  }
}
