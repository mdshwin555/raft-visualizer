import { useState } from 'react'

interface Props {
  t: Record<string, string>
  playing: boolean
  setPlaying: (v: boolean) => void
  speed: number
  setSpeed: (v: number) => void
  partitioned: boolean
  onSubmit: (cmd: string) => void
  onKillLeader: () => void
  onPartition: () => void
  onAddNode: () => void
  onRemoveNode: () => void
  onReset: () => void
}

const RANDOM_KEYS = ['x', 'y', 'count', 'price', 'stock', 'user']

function btn(kind: 'primary' | 'amber' | 'rose' | 'ghost'): string {
  const base =
    'px-3 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
  switch (kind) {
    case 'primary':
      return `${base} bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30`
    case 'amber':
      return `${base} bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 border border-amber-500/30`
    case 'rose':
      return `${base} bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/30`
    default:
      return `${base} bg-slate-500/10 text-slate-300 hover:bg-slate-500/20 border border-slate-600/40`
  }
}

export default function ControlPanel(p: Props) {
  const { t } = p
  const [cmd, setCmd] = useState('')

  const submit = () => {
    const value = cmd.trim()
    if (!value) return
    p.onSubmit(value)
    setCmd('')
  }

  const randomWrite = () => {
    const key = RANDOM_KEYS[Math.floor(Math.random() * RANDOM_KEYS.length)]
    const val = Math.floor(Math.random() * 100)
    p.onSubmit(`SET ${key} ${val}`)
  }

  return (
    <div className="space-y-4">
      {/* transport */}
      <div className="flex flex-wrap items-center gap-3">
        <button className={btn('ghost')} onClick={() => p.setPlaying(!p.playing)}>
          {p.playing ? `⏸ ${t.pause}` : `▶ ${t.play}`}
        </button>
        <div className="flex items-center gap-2 flex-1 min-w-[180px]">
          <span className="text-xs text-slate-400 whitespace-nowrap">{t.speedLabel}</span>
          <input
            type="range"
            min={0.25}
            max={4}
            step={0.25}
            value={p.speed}
            onChange={(e) => p.setSpeed(parseFloat(e.target.value))}
            className="w-full accent-emerald-400"
          />
          <span className="text-xs text-slate-300 mono w-10 text-right">{p.speed.toFixed(2)}×</span>
        </div>
      </div>

      {/* client command */}
      <div className="flex gap-2">
        <input
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder={t.commandPlaceholder}
          className="flex-1 bg-slate-900/70 border border-slate-700 rounded-lg px-3 py-2 text-sm mono outline-none focus:border-emerald-500/60"
        />
        <button className={btn('primary')} onClick={submit}>
          {t.submitCmd}
        </button>
        <button className={btn('ghost')} onClick={randomWrite}>
          🎲 {t.randomCmd}
        </button>
      </div>

      {/* chaos + topology */}
      <div className="flex flex-wrap gap-2">
        <button className={btn('rose')} onClick={p.onKillLeader}>
          💥 {t.killLeader}
        </button>
        <button className={btn('amber')} onClick={p.onPartition}>
          {p.partitioned ? `🔗 ${t.heal}` : `✂️ ${t.partition}`}
        </button>
        <button className={btn('ghost')} onClick={p.onAddNode}>
          ＋ {t.addServer}
        </button>
        <button className={btn('ghost')} onClick={p.onRemoveNode}>
          － {t.removeServer}
        </button>
        <button className={btn('ghost')} onClick={p.onReset}>
          ↺ {t.reset}
        </button>
      </div>

      <p className="text-xs text-slate-500">{t.clickHint}</p>
    </div>
  )
}
