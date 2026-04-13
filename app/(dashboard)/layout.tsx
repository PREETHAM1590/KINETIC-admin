'use client'

import React, { useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { signOut } from '@/lib/auth'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Users,
  Calendar,
  UserCheck,
  Grid3X3,
  BarChart3,
  DoorOpen,
  Settings,
  ShieldAlert,
  LogOut,
  Dumbbell,
  Loader2,
} from 'lucide-react'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/memberships', label: 'Memberships', icon: Users },
  { href: '/bookings', label: 'Bookings', icon: Calendar },
  { href: '/trainers', label: 'Trainers', icon: UserCheck },
  { href: '/services', label: 'Services', icon: Grid3X3 },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/entry', label: 'Gym Entry', icon: DoorOpen },
  { href: '/privacy', label: 'Privacy', icon: ShieldAlert },
  { href: '/settings', label: 'Settings', icon: Settings, ownerOnly: true },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const [signOutError, setSignOutError] = React.useState<string | null>(null)

  useEffect(() => {
    if (!isLoading && !user) router.replace('/login')
  }, [user, isLoading, router])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b]">
        <Loader2 className="w-8 h-8 animate-spin text-[#D1FF26]" />
      </div>
    )
  }

  if (!user) {
    return null
  }

  const visibleNav = navItems.filter((item) => {
    if (item.ownerOnly && user.role !== 'owner') return false
    return true
  })

  async function handleSignOut() {
    setSignOutError(null)
    try {
      await signOut()
      router.replace('/login')
    } catch (err) {
      // Server session was not cleared — do NOT navigate away. The user must
      // retry or the session cookie will persist and authorise future requests.
      setSignOutError(
        err instanceof Error ? err.message : 'Sign out failed. Please try again.'
      )
    }
  }

  return (
    <div className="flex min-h-screen bg-[#09090b]">
      {/* Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 bg-[#18181b] border-r border-[#27272a] fixed inset-y-0 z-50">
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5 border-b border-[#27272a]">
          <div className="w-8 h-8 rounded-lg bg-[#D1FF26] flex items-center justify-center shrink-0">
            <Dumbbell className="w-4 h-4 text-black" />
          </div>
          <span className="text-[#f4f4f5] font-black italic text-lg tracking-tight">KINETIC</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#D1FF26] text-black'
                    : 'text-[#71717a] hover:text-[#f4f4f5] hover:bg-[#27272a]'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* User footer */}
        <div className="px-3 py-4 border-t border-[#27272a]">
          <div className="px-3 py-2 mb-2">
            <p className="text-xs text-[#71717a]">{user.role.toUpperCase()}</p>
            <p className="text-sm text-[#f4f4f5] font-medium truncate">
              {user.displayName ?? user.email}
            </p>
          </div>
          {signOutError && (
            <p className="px-3 pb-2 text-xs text-red-400">{signOutError}</p>
          )}
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-[#71717a] hover:text-red-400 hover:bg-[#27272a] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-50 bg-[#18181b] border-b border-[#27272a] h-14 flex items-center px-4 gap-3">
        <div className="w-7 h-7 rounded-md bg-[#D1FF26] flex items-center justify-center">
          <Dumbbell className="w-3.5 h-3.5 text-black" />
        </div>
        <span className="text-[#f4f4f5] font-black italic text-base tracking-tight">KINETIC</span>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-[#18181b] border-t border-[#27272a] flex items-center justify-around px-2 py-2">
        {visibleNav.slice(0, 5).map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg transition-colors',
                isActive ? 'text-[#D1FF26]' : 'text-[#52525b]'
              )}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px]">{item.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Main */}
      <main className="flex-1 lg:ml-60 pt-14 lg:pt-0 pb-20 lg:pb-0 overflow-y-auto">
        {children}
      </main>
    </div>
  )
}
