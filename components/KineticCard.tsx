import React from 'react'
import { cn } from '@/lib/utils'

interface KineticCardProps {
  children: React.ReactNode
  className?: string
  onClick?: () => void
  hover?: boolean
}

export function KineticCard({ children, className, onClick, hover = false }: KineticCardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-[#18181b] border border-[#27272a] rounded-2xl p-5',
        hover && 'hover:border-[#3f3f46] hover:bg-[#1c1c1f] transition-colors cursor-pointer',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {children}
    </div>
  )
}
