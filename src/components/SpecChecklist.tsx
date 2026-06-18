import type { Lang } from '../i18n'

interface Item {
  task: string
  file: string
  en: string
  ar: string
}

const ITEMS: Item[] = [
  {
    task: 'CS-1',
    file: 'RaftConsensusLog.ts',
    en: 'Broadcast periodical AppendEntries heartbeats to retain leader authority.',
    ar: 'بثّ نبضات AppendEntries دورياً للحفاظ على سلطة القائد.',
  },
  {
    task: 'CS-1',
    file: 'RaftConsensusLog.ts',
    en: 'Decline streams from stale terms or unmatched previous indexes.',
    ar: 'رفض الرسائل من فترات قديمة أو فهارس سابقة غير مطابقة.',
  },
  {
    task: 'CS-1',
    file: 'RaftConsensusLog.ts',
    en: 'Update the commit index upon successful majority consensus.',
    ar: 'تحديث مؤشّر الاعتماد عند توافق الأغلبية.',
  },
  {
    task: 'BE-5',
    file: 'RaftOrchestrator.ts',
    en: 'Maintain an active cluster of Follower / Candidate / Leader nodes.',
    ar: 'كلستر فعّال يحاكي عُقد تابع / مرشّح / قائد.',
  },
  {
    task: 'BE-5',
    file: 'RaftOrchestrator.ts',
    en: 'Heartbeats display leadership updates on the control board.',
    ar: 'النبضات تُظهر تغيّر القيادة على لوحة التحكّم.',
  },
  {
    task: 'BE-5',
    file: 'RaftOrchestrator.ts',
    en: 'Commit on majority consent and trace rollbacks on partition recovery.',
    ar: 'الاعتماد بالأغلبية وتتبّع التراجع عند تعافي الانقسام.',
  },
]

export default function SpecChecklist({ lang, note }: { lang: Lang; note: string }) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-400 mb-2">{note}</p>
      {ITEMS.map((it, i) => (
        <div key={i} className="flex items-start gap-2.5 text-sm">
          <span className="text-emerald-400 mt-0.5 shrink-0">✔</span>
          <span className="text-slate-200 leading-snug flex-1">{lang === 'ar' ? it.ar : it.en}</span>
          <span className="shrink-0 mono text-[10px] text-slate-500 mt-0.5">{it.task}</span>
        </div>
      ))}
    </div>
  )
}
