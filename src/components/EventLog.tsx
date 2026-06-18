import { AnimatePresence, motion } from 'framer-motion'
import type { Lang } from '../i18n'
import type { RaftEvent } from '../services/RaftOrchestrator'
import { TONE_COLOR } from './theme'

interface Props {
  events: RaftEvent[]
  lang: Lang
  t: Record<string, string>
}

export default function EventLog({ events, lang, t }: Props) {
  const ordered = [...events].reverse() // newest first
  return (
    <div className="h-64 overflow-y-auto pr-1">
      {ordered.length === 0 && <p className="text-sm text-slate-500">{t.eventsEmpty}</p>}
      <AnimatePresence initial={false}>
        {ordered.map((e) => (
          <motion.div
            key={e.id}
            initial={{ opacity: 0, x: lang === 'ar' ? -12 : 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex items-start gap-2 py-1.5 border-b border-slate-800/60 text-sm"
          >
            <span className="mono text-[11px] text-slate-500 w-12 shrink-0 pt-0.5">
              {(e.t / 1000).toFixed(1)}s
            </span>
            {e.nodeId && (
              <span
                className="shrink-0 text-[11px] font-bold rounded px-1.5 py-0.5"
                style={{ color: TONE_COLOR[e.tone], background: `${TONE_COLOR[e.tone]}1a` }}
              >
                {e.nodeId}
              </span>
            )}
            <span style={{ color: TONE_COLOR[e.tone] }} className="leading-snug">
              {lang === 'ar' ? e.ar : e.en}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
