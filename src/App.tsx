import { useEffect, useMemo, useState } from 'react'
import { useRaft } from './useRaft'
import { STR, dirOf, type Lang } from './i18n'
import ClusterCanvas from './components/ClusterCanvas'
import ControlPanel from './components/ControlPanel'
import LogMatrix from './components/LogMatrix'
import EventLog from './components/EventLog'
import StateMachine from './components/StateMachine'
import SpecChecklist from './components/SpecChecklist'
import About from './components/About'
import type { NodeRole } from './services/RaftOrchestrator'

function Panel({ title, children, className = '' }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-700/50 bg-panel/60 p-5 float-in ${className}`}>
      {title && <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4">{title}</h2>}
      {children}
    </section>
  )
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-900/40 px-4 py-3 min-w-[110px]">
      <div className="text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-lg font-bold mt-0.5" style={{ color: accent ?? '#e6edf3' }}>
        {value}
      </div>
    </div>
  )
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="inline-block w-3 h-3 rounded-full" style={{ background: color }} />
      <span className="text-xs text-slate-400">{label}</span>
    </div>
  )
}

export default function App() {
  const [lang, setLang] = useState<Lang>('en')
  const t = STR[lang]
  const raft = useRaft(5)
  const s = raft.snapshot

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dirOf(lang)
    document.body.dir = dirOf(lang)
  }, [lang])

  const roleLabel = useMemo(
    () => (role: NodeRole) =>
      role === 'leader' ? t.roleLeader : role === 'candidate' ? t.roleCandidate : t.roleFollower,
    [t],
  )

  const aliveCount = s.nodes.filter((n) => n.alive).length

  return (
    <div className="min-h-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            <span className="text-emerald-400">{t.appTitle}</span>{' '}
            <span className="text-slate-200">· {t.appSubtitle}</span>
          </h1>
          <p className="text-slate-400 mt-1 text-sm">{t.tagline}</p>
        </div>
        <button
          onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
          className="rounded-lg border border-slate-700 bg-slate-900/50 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-emerald-500/50"
        >
          {lang === 'en' ? 'العربية' : 'English'}
        </button>
      </header>

      {/* Stats */}
      <div className="flex flex-wrap gap-3 mb-6">
        <Stat label={t.term} value={String(s.term)} accent="#fbbf24" />
        <Stat label={t.leader} value={s.leaderId ?? t.none} accent={s.leaderId ? '#34d399' : '#fb7185'} />
        <Stat label={t.quorum} value={`${s.quorum} / ${s.size}`} />
        <Stat label={t.committed} value={String(s.stateMachine.applied)} accent="#34d399" />
        <Stat label={t.servers} value={`${aliveCount} / ${s.size}`} />
        <Stat
          label={t.status}
          value={s.partitioned ? t.partitioned : t.healthy}
          accent={s.partitioned ? '#fb7185' : '#34d399'}
        />
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Panel title={t.sectionCluster} className="lg:col-span-2">
          <ClusterCanvas
            nodes={s.nodes}
            packets={s.packets}
            leaderId={s.leaderId}
            roleLabel={roleLabel}
            deadLabel={t.dead}
            onToggle={raft.toggleNode}
          />
          <div className="flex flex-wrap gap-4 justify-center mt-2 pt-3 border-t border-slate-800/60">
            <LegendDot color="#10b981" label={t.legHeartbeat} />
            <LegendDot color="#f59e0b" label={t.legVoteReq} />
            <LegendDot color="#38bdf8" label={t.legVoteGrant} />
            <LegendDot color="#fb7185" label={t.legReply} />
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title={t.controls}>
            <ControlPanel
              t={t}
              playing={raft.playing}
              setPlaying={raft.setPlaying}
              speed={raft.speed}
              setSpeed={raft.setSpeed}
              partitioned={s.partitioned}
              onSubmit={raft.submit}
              onKillLeader={raft.killLeader}
              onPartition={raft.togglePartition}
              onAddNode={raft.addNode}
              onRemoveNode={raft.removeNode}
              onReset={() => raft.reset()}
            />
          </Panel>
          <Panel title={t.sectionStateMachine}>
            <StateMachine sm={s.stateMachine} t={t} />
          </Panel>
        </div>
      </div>

      {/* Logs + events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-5">
        <Panel title={t.sectionLogs}>
          <LogMatrix nodes={s.nodes} leaderId={s.leaderId} t={t} />
        </Panel>
        <Panel title={t.sectionEvents}>
          <EventLog events={s.events} lang={lang} t={t} />
        </Panel>
      </div>

      {/* Criteria + about */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-5">
        <Panel title={t.sectionSpecs}>
          <SpecChecklist lang={lang} note={t.specsNote} />
        </Panel>
        <div className="space-y-5">
          <About lang={lang} title={t.aboutTitle} />
        </div>
      </div>

      <footer className="mt-8 pt-5 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
        <span>{t.footerNote}</span>
        <span className="font-semibold text-slate-300">{t.authorBy} {t.authorName}</span>
      </footer>
    </div>
  )
}
