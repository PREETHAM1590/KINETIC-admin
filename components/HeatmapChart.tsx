'use client'

import React, { useMemo } from 'react'
import { cn } from '@/lib/utils'

interface HeatmapChartProps {
  data: { day: number; hour: number; value: number }[]
  className?: string
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const HOURS = Array.from({ length: 24 }, (_, i) => {
  if (i === 0) return '12a'
  if (i < 12) return `${i}a`
  if (i === 12) return '12p'
  return `${i - 12}p`
})

function getColor(value: number, max: number): string {
  if (max === 0 || value === 0) return '#27272a'
  const ratio = value / max
  if (ratio < 0.2) return '#2a3a0a'
  if (ratio < 0.4) return '#3d5512'
  if (ratio < 0.6) return '#5a7c1a'
  if (ratio < 0.8) return '#8fb822'
  return '#D1FF26'
}

export function HeatmapChart({ data, className }: HeatmapChartProps) {
  const max = useMemo(() => Math.max(...data.map((d) => d.value), 0), [data])

  const grid = useMemo(() => {
    const map: Record<string, number> = {}
    data.forEach((d) => { map[`${d.day}-${d.hour}`] = d.value })
    return map
  }, [data])

  return (
    <div className={cn('overflow-x-auto', className)}>
      <div className="min-w-[600px]">
        {/* Hour labels */}
        <div className="flex ml-10 mb-1">
          {HOURS.map((h, i) => (
            <div key={i} className="flex-1 text-center text-[9px] text-[#52525b]">
              {i % 3 === 0 ? h : ''}
            </div>
          ))}
        </div>

        {/* Grid rows */}
        {DAYS.map((day, dayIndex) => (
          <div key={dayIndex} className="flex items-center gap-1 mb-1">
            <span className="w-9 text-right text-[10px] text-[#52525b] shrink-0">{day}</span>
            {HOURS.map((_, hourIndex) => {
              const val = grid[`${dayIndex}-${hourIndex}`] ?? 0
              return (
                <div
                  key={hourIndex}
                  className="flex-1 h-5 rounded-sm transition-colors"
                  style={{ backgroundColor: getColor(val, max) }}
                  title={`${day} ${HOURS[hourIndex]}: ${val} visits`}
                />
              )
            })}
          </div>
        ))}

        {/* Legend */}
        <div className="flex items-center gap-2 mt-3 ml-10">
          <span className="text-xs text-[#71717a]">Low</span>
          {[0.1, 0.3, 0.5, 0.7, 0.9].map((ratio, i) => (
            <div
              key={i}
              className="w-4 h-4 rounded-sm"
              style={{ backgroundColor: getColor(ratio * max, max) }}
            />
          ))}
          <span className="text-xs text-[#71717a]">High</span>
        </div>
      </div>
    </div>
  )
}
