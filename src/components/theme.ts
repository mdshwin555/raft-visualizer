import type { NodeRole, RpcKind } from '../services/RaftOrchestrator'

export const ROLE_COLOR: Record<NodeRole, { fill: string; ring: string; text: string }> = {
  follower: { fill: '#16202e', ring: '#33425a', text: '#9fb0c9' },
  candidate: { fill: '#3a2a07', ring: '#f59e0b', text: '#fbbf24' },
  leader: { fill: '#06371f', ring: '#10b981', text: '#34d399' },
}

export function packetColor(kind: RpcKind, success?: boolean): string {
  switch (kind) {
    case 'AppendEntries':
      return '#10b981'
    case 'RequestVote':
      return '#f59e0b'
    case 'RequestVoteReply':
      return success ? '#38bdf8' : '#fb7185'
    case 'AppendEntriesReply':
      return success ? '#34d399' : '#fb7185'
    default:
      return '#64748b'
  }
}

export const TONE_COLOR: Record<string, string> = {
  info: '#7dd3fc',
  leader: '#34d399',
  vote: '#fbbf24',
  commit: '#4ade80',
  warn: '#fb923c',
  danger: '#fb7185',
}
