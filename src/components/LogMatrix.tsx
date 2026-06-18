import type { NodeSnapshot } from '../services/RaftOrchestrator'
import { ROLE_COLOR } from './theme'

interface Props {
  nodes: NodeSnapshot[]
  leaderId: string | null
  t: Record<string, string>
}

export default function LogMatrix({ nodes, leaderId, t }: Props) {
  return (
    <div className="space-y-2">
      {nodes.map((n) => {
        const role = ROLE_COLOR[n.role]
        return (
          <div key={n.id} className="flex items-center gap-3" style={{ opacity: n.alive ? 1 : 0.45 }}>
            <div className="flex items-center gap-2 w-24 shrink-0">
              <span
                className="inline-block w-2.5 h-2.5 rounded-full"
                style={{ background: n.alive ? role.ring : '#475569' }}
              />
              <span className="font-bold text-sm">{n.id}</span>
              {n.id === leaderId && <span className="text-xs">👑</span>}
            </div>
            <div className="flex gap-1 overflow-x-auto py-1">
              {n.log.map((e, i) => {
                if (i === 0)
                  return (
                    <div
                      key={i}
                      className="shrink-0 w-11 h-11 rounded-md border border-slate-700/60 bg-slate-800/40 grid place-items-center text-slate-500 text-xs"
                      title="sentinel"
                    >
                      ∅
                    </div>
                  )
                const committed = i <= n.commitIndex
                return (
                  <div
                    key={i}
                    title={`#${i} · term ${e.term} · ${e.command} · ${committed ? t.logCommitted : t.logUncommitted}`}
                    className={`shrink-0 w-11 h-11 rounded-md grid place-content-center text-center border ${
                      committed
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-amber-500/50 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    <div className="text-[11px] font-bold leading-none">#{i}</div>
                    <div className="text-[9px] leading-none mt-0.5 opacity-80 mono">t{e.term}</div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
