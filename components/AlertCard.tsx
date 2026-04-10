import React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { AlertTriangle, Info, CheckCircle, XCircle, ChevronRight } from 'lucide-react'

type AlertType = 'warning' | 'error' | 'info' | 'success'

interface AlertCardProps {
  type: AlertType
  title: string
  description: string
  count?: number
  href?: string
  onClick?: () => void
}

const config: Record<AlertType, { bg: string; border: string; icon: React.FC<{ className?: string }>; iconColor: string; badgeBg: string; badgeText: string }> = {
  warning: {
    bg: 'bg-amber-950/30',
    border: 'border-amber-800/50',
    icon: AlertTriangle,
    iconColor: 'text-amber-400',
    badgeBg: 'bg-amber-900',
    badgeText: 'text-amber-300',
  },
  error: {
    bg: 'bg-red-950/30',
    border: 'border-red-800/50',
    icon: XCircle,
    iconColor: 'text-red-400',
    badgeBg: 'bg-red-900',
    badgeText: 'text-red-300',
  },
  info: {
    bg: 'bg-blue-950/30',
    border: 'border-blue-800/50',
    icon: Info,
    iconColor: 'text-blue-400',
    badgeBg: 'bg-blue-900',
    badgeText: 'text-blue-300',
  },
  success: {
    bg: 'bg-green-950/30',
    border: 'border-green-800/50',
    icon: CheckCircle,
    iconColor: 'text-green-400',
    badgeBg: 'bg-green-900',
    badgeText: 'text-green-300',
  },
}

export function AlertCard({ type, title, description, count, href, onClick }: AlertCardProps) {
  const c = config[type]
  const Icon = c.icon

  const inner = (
    <div
      className={cn(
        'flex items-start gap-3 p-4 rounded-xl border transition-colors',
        c.bg,
        c.border,
        (href || onClick) && 'hover:brightness-110 cursor-pointer'
      )}
      onClick={onClick}
    >
      <Icon className={cn('w-5 h-5 shrink-0 mt-0.5', c.iconColor)} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-[#f4f4f5]">{title}</p>
          {count !== undefined && count > 0 && (
            <span className={cn('text-xs font-bold px-1.5 py-0.5 rounded-full', c.badgeBg, c.badgeText)}>
              {count}
            </span>
          )}
        </div>
        <p className="text-xs text-[#71717a] mt-0.5 line-clamp-2">{description}</p>
      </div>
      {href && <ChevronRight className="w-4 h-4 text-[#52525b] shrink-0 mt-0.5" />}
    </div>
  )

  if (href) {
    return <Link href={href}>{inner}</Link>
  }

  return inner
}
