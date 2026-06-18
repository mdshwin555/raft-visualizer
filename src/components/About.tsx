import type { Lang } from '../i18n'

const PARAS: Record<Lang, string[]> = {
  en: [
    'Raft keeps a cluster of servers agreeing on one shared, ordered log even when servers crash or the network splits. At any moment every server is a Follower, a Candidate, or the single Leader of the current term.',
    'When a follower hears no heartbeat before its randomized election timeout it becomes a candidate, increments the term, and asks the others to vote. A candidate that gathers a majority (N/2 + 1) becomes leader and starts broadcasting AppendEntries heartbeats to keep its authority.',
    'Client writes go to the leader, which replicates them down its log. An entry is committed — safe to apply to the state machine — only once a majority has stored it. Split the network and the minority stalls while the majority keeps progressing; heal it and divergent, uncommitted entries roll back to match the leader.',
  ],
  ar: [
    'تضمن خوارزمية Raft اتفاق مجموعة مخدمات على سجلّ واحد مرتّب ومشترك حتى عند تعطّل المخدمات أو انقسام الشبكة. في كل لحظة يكون كل مخدّم إمّا تابعاً (Follower) أو مرشّحاً (Candidate) أو القائد (Leader) الوحيد للفترة الحالية.',
    'عند غياب نبضات القائد لمدة تتجاوز المهلة العشوائية، يعلن التابع نفسه مرشّحاً، يزيد رقم الفترة، ويطلب الأصوات. المرشّح الذي يجمع الأغلبية (N/2 + 1) يصبح قائداً ويبدأ ببثّ نبضات AppendEntries للحفاظ على سلطته.',
    'تذهب كتابات العميل إلى القائد فيكرّرها في سجلّه. ولا يُعتمد السجلّ (فيصبح آمناً للتطبيق على آلة الحالة) إلا بعد تخزينه على الأغلبية. اقسم الشبكة فتتوقّف الأقلية بينما تتقدّم الأغلبية، ثم اشفِها فتتراجع السجلات المتضاربة غير المعتمدة لتطابق القائد.',
  ],
}

export default function About({ lang, title }: { lang: Lang; title: string }) {
  return (
    <details className="group rounded-2xl border border-slate-700/50 bg-panel/60 open:bg-panel/80">
      <summary className="cursor-pointer list-none px-5 py-4 flex items-center justify-between">
        <span className="font-semibold text-slate-100">ℹ️ {title}</span>
        <span className="text-slate-500 group-open:rotate-180 transition-transform">▾</span>
      </summary>
      <div className="px-5 pb-5 space-y-3">
        {PARAS[lang].map((p, i) => (
          <p key={i} className="text-sm text-slate-300 leading-relaxed">
            {p}
          </p>
        ))}
      </div>
    </details>
  )
}
