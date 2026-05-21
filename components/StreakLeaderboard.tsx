'use client'

import { cn } from '@/lib/utils'
import type { Member } from '@/types'

interface StreakLeaderboardProps {
  members: Member[]
}

export function StreakLeaderboard({ members }: StreakLeaderboardProps) {
  const top10 = [...members]
    .filter(m => (m.streakDays ?? 0) > 0)
    .sort((a, b) => (b.streakDays ?? 0) - (a.streakDays ?? 0))
    .slice(0, 10)

  if (top10.length === 0) {
    return (
      <div className="rounded-2xl border border-[#27272a] bg-[#18181b] p-6 text-center text-[#52525b] text-sm">
        No active streaks yet
      </div>
    )
  }

  const medals = ['🥇', '🥈', '🥉']

  return (
    <div className="rounded-2xl border border-[#27272a] bg-[#18181b] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#27272a]">
        <h3 className="text-sm font-semibold text-[#f4f4f5]">🔥 Streak Leaderboard</h3>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[#27272a] text-[#71717a] text-xs">
            <th className="px-4 py-2 text-left w-10">#</th>
            <th className="px-4 py-2 text-left">Member</th>
            <th className="px-4 py-2 text-right">Streak</th>
            <th className="px-4 py-2 text-right">Tier</th>
          </tr>
        </thead>
        <tbody>
          {top10.map((member, i) => (
            <tr key={member.id} className={cn('border-b border-[#27272a] last:border-0', i % 2 === 0 ? 'bg-[#18181b]' : 'bg-[#1c1c1f]')}>
              <td className="px-4 py-2 text-[#f4f4f5]">{medals[i] ?? i + 1}</td>
              <td className="px-4 py-2 text-[#f4f4f5] font-medium">{member.name}</td>
              <td className="px-4 py-2 text-right text-[#D1FF26] font-bold">{member.streakDays ?? 0}d</td>
              <td className="px-4 py-2 text-right">
                <span className={cn('px-2 py-0.5 rounded-full text-xs capitalize',
                  member.membershipTier === 'elite' ? 'bg-purple-950 text-purple-400' :
                  member.membershipTier === 'premium' ? 'bg-blue-950 text-blue-400' :
                  'bg-[#3f3f46] text-[#a1a1aa]'
                )}>{member.membershipTier}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
