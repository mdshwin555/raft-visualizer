import type { NodeSnapshot, PacketSnapshot } from '../services/RaftOrchestrator'
import { ROLE_COLOR, packetColor } from './theme'

interface Props {
  nodes: NodeSnapshot[]
  packets: PacketSnapshot[]
  leaderId: string | null
  roleLabel: (role: NodeSnapshot['role']) => string
  deadLabel: string
  onToggle: (id: string) => void
}

const W = 620
const H = 560
const CX = W / 2
const CY = H / 2 - 6
const NODE_R = 34

function layout(n: number): { x: number; y: number }[] {
  const R = n <= 3 ? 130 : n <= 5 ? 180 : 205
  const out: { x: number; y: number }[] = []
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
    out.push({ x: CX + R * Math.cos(a), y: CY + R * Math.sin(a) })
  }
  return out
}

export default function ClusterCanvas({ nodes, packets, leaderId, roleLabel, deadLabel, onToggle }: Props) {
  const pos = layout(nodes.length)
  const posOf: Record<string, { x: number; y: number }> = {}
  nodes.forEach((n, i) => (posOf[n.id] = pos[i]))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" role="img" aria-label="Raft cluster">
      <defs>
        <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* mesh links */}
      {nodes.map((a, i) =>
        nodes.slice(i + 1).map((b) => {
          const pa = posOf[a.id]
          const pb = posOf[b.id]
          return (
            <line
              key={`${a.id}-${b.id}`}
              x1={pa.x}
              y1={pa.y}
              x2={pb.x}
              y2={pb.y}
              stroke="#16202e"
              strokeWidth={1.5}
            />
          )
        }),
      )}

      {/* in-flight RPC packets */}
      {packets.map((p) => {
        const a = posOf[p.from]
        const b = posOf[p.to]
        if (!a || !b) return null
        const x = a.x + (b.x - a.x) * p.progress
        const y = a.y + (b.y - a.y) * p.progress
        const c = packetColor(p.kind, p.success)
        return <circle key={p.id} cx={x} cy={y} r={5} fill={c} filter="url(#glow)" />
      })}

      {/* nodes */}
      {nodes.map((n) => {
        const { x, y } = posOf[n.id]
        const role = ROLE_COLOR[n.role]
        const isLeader = n.alive && n.id === leaderId
        const showRing = n.alive && n.role !== 'leader' && n.electionProgress > 0.02
        return (
          <g
            key={n.id}
            onClick={() => onToggle(n.id)}
            className="cursor-pointer"
            opacity={n.alive ? 1 : 0.4}
          >
            {/* leader heartbeat pulse */}
            {isLeader && (
              <circle cx={x} cy={y} r={NODE_R} fill="none" stroke="#10b981" strokeWidth={2}>
                <animate attributeName="r" values={`${NODE_R};${NODE_R + 18}`} dur="1.4s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.55;0" dur="1.4s" repeatCount="indefinite" />
              </circle>
            )}

            {/* election countdown ring */}
            {showRing && (
              <circle
                cx={x}
                cy={y}
                r={NODE_R + 6}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={3}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={`${n.electionProgress} ${1 - n.electionProgress}`}
                transform={`rotate(-90 ${x} ${y})`}
                opacity={0.85}
              />
            )}

            {/* body */}
            <circle
              cx={x}
              cy={y}
              r={NODE_R}
              fill={n.alive ? role.fill : '#0d1521'}
              stroke={n.alive ? role.ring : '#33425a'}
              strokeWidth={isLeader ? 3 : 2}
              strokeDasharray={n.alive ? undefined : '4 4'}
              filter={isLeader ? 'url(#glow)' : undefined}
            />

            {isLeader && (
              <text x={x} y={y - NODE_R - 12} textAnchor="middle" fontSize={18}>
                👑
              </text>
            )}

            {/* id */}
            <text x={x} y={y - 2} textAnchor="middle" fontSize={20} fontWeight={700} fill="#e6edf3">
              {n.id}
            </text>
            {/* term */}
            <text x={x} y={y + 15} textAnchor="middle" fontSize={11} fill={n.alive ? role.text : '#64748b'} className="mono">
              T{n.currentTerm}
            </text>

            {/* role / status label */}
            <text
              x={x}
              y={y + NODE_R + 18}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill={n.alive ? role.text : '#fb7185'}
            >
              {n.alive ? roleLabel(n.role) : deadLabel}
            </text>

            {/* candidate vote tally */}
            {n.alive && n.role === 'candidate' && (
              <text x={x} y={y - NODE_R - 8} textAnchor="middle" fontSize={11} fill="#fbbf24" className="mono">
                {n.votes} ▲
              </text>
            )}

            {!n.alive && (
              <text x={x} y={y - NODE_R - 6} textAnchor="middle" fontSize={14} fill="#fb7185">
                ✕
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
