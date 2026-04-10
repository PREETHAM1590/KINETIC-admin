import React from 'react'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string | number
  prefix?: string
  suffix?: string
  trend?: number
  trendLabel?: string
  icon?: React.ReactNode
  highlight?: boolean
}

export function StatCard({
  label,
  value,
  prefix,
  suffix,
  trend,
  trendLabel,
  icon,
  highlight = false,
}: StatCardProps) {
  const trendPositive = trend !== undefined && trend > 0
  const trendNegative = trend !== undefined && trend < 0

  return (
    <div
      className={cn(
        'bg-[#18181b] border rounded-2xl p-5 flex flex-col gap-3',
        highlight ? 'border-[#D1FF26]/30 bg-[#D1FF26]/5' : 'border-[#27272a]'
      )}
    >
      <div className="flex items-start justify-between">
        <p className="text-sm text-[#71717a] font-medium">{label}</p>
        {icon && <div className="text-[#71717a]">{icon}</div>}
      </div>

      <div className="flex items-end justify-between">
        <p className="text-2xl font-bold text-[#f4f4f5]">
          {prefix && <span className="text-lg text-[#71717a] mr-0.5">{prefix}</span>}
          {value}
          {suffix && <span className="text-lg text-[#71717a] ml-0.5">{suffix}</span>}
        </p>

        {trend !== undefined && (
          <div
            className={cn(
              'flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full',
              trendPositive && 'bg-green-950 text-green-400',
              trendNegative && 'bg-red-950 text-red-400',
              !trendPositive && !trendNegative && 'bg-[#27272a] text-[#71717a]'
            )}
          >
            {trendPositive && <TrendingUp className="w-3 h-3" />}
            {trendNegative && <TrendingDown className="w-3 h-3" />}
            {!trendPositive && !trendNegative && <Minus className="w-3 h-3" />}
            <span>{Math.abs(trend)}%</span>
          </div>
        )}
      </div>

      {trendLabel && <p className="text-xs text-[#71717a]">{trendLabel}</p>}
    </div>
  )
}
