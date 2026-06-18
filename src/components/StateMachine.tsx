import type { ClusterSnapshot } from '../services/RaftOrchestrator'

interface Props {
  sm: ClusterSnapshot['stateMachine']
  t: Record<string, string>
}

export default function StateMachine({ sm, t }: Props) {
  const keys = Object.keys(sm.kv)
  return (
    <div>
      <div className="text-xs text-slate-400 mb-2">
        {sm.applied} {t.smApplied}
      </div>
      {keys.length === 0 ? (
        <p className="text-sm text-slate-500">{t.smEmpty}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {keys.map((k) => (
            <div
              key={k}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 mono text-sm"
            >
              <span className="text-emerald-300 font-semibold">{k}</span>
              <span className="text-slate-500"> = </span>
              <span className="text-slate-100">{sm.kv[k]}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
