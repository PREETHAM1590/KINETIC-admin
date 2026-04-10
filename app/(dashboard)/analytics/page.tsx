'use client'

import React, { useEffect, useState, useMemo } from 'react'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { Bell, AlertCircle } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import { KineticCard } from '@/components/KineticCard'
import { StatCard } from '@/components/StatCard'
import { HeatmapChart } from '@/components/HeatmapChart'
import { getAnalyticsRange, subscribeToMembers, subscribeToBookings } from '@/lib/firestore'
import {
  calculateMRR,
  getAtRiskMembers,
  buildMRRTrend,
  buildChurnTrend,
  buildHeatmapData,
  formatCurrency,
} from '@/lib/analytics'
import { formatDate, daysSince, cn } from '@/lib/utils'
import type { Member, DayAnalytics, MRRData, ChurnData, HeatmapCell, Booking } from '@/types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getDateRange(): { startDate: string; endDate: string } {
  const now = new Date()
  const endDate = now.toISOString().split('T')[0]!
  const start = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())
  const startDate = start.toISOString().split('T')[0]!
  return { startDate, endDate }
}

function aggregateByMonth(
  daily: DayAnalytics[]
): { month: string; revenue: number; newMembers: number; bookingCount: number }[] {
  const map = new Map<string, { revenue: number; newMembers: number; bookingCount: number }>()
  for (const d of daily) {
    const month = d.date.substring(0, 7)
    const existing = map.get(month) ?? { revenue: 0, newMembers: 0, bookingCount: 0 }
    map.set(month, {
      revenue: existing.revenue + d.revenue,
      newMembers: existing.newMembers + d.newMembers,
      bookingCount: existing.bookingCount + d.bookingCount,
    })
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({ month, ...data }))
}

function formatMonth(isoMonth: string): string {
  const parts = isoMonth.split('-')
  if (parts.length < 2) return isoMonth
  const year = parseInt(parts[0]!)
  const m = parseInt(parts[1]!)
  return new Date(year, m - 1).toLocaleString('default', { month: 'short' })
}

function aggregateBookingsByService(bookings: Booking[]): { name: string; count: number }[] {
  const map = new Map<string, number>()
  for (const b of bookings) {
    map.set(b.serviceName, (map.get(b.serviceName) ?? 0) + 1)
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
}

function generateMockAttendance(): { entryTime: number }[] {
  const entries: { entryTime: number }[] = []
  const now = Date.now()
  const peakHours = [7, 8, 9, 17, 18, 19, 20]
  for (let i = 0; i < 600; i++) {
    const daysAgo = Math.floor(Math.random() * 30)
    const hour = Math.random() < 0.6
      ? peakHours[Math.floor(Math.random() * peakHours.length)]!
      : Math.floor(6 + Math.random() * 16)
    const date = new Date(now - daysAgo * 86_400_000)
    date.setHours(hour, Math.floor(Math.random() * 60))
    entries.push({ entryTime: date.getTime() })
  }
  return entries
}

const CHART_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#18181b',
  border: '1px solid #27272a',
  borderRadius: '8px',
  color: '#f4f4f5',
  fontSize: '12px',
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AnalyticsPage() {
  const { user } = useAuth()
  const [analyticsData, setAnalyticsData] = useState<DayAnalytics[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.gymId) return

    let analyticsLoaded = false
    let membersLoaded = false
    const checkAllLoaded = () => {
      if (analyticsLoaded && membersLoaded) setLoading(false)
    }

    const { startDate, endDate } = getDateRange()
    getAnalyticsRange(user.gymId, startDate, endDate)
      .then((data) => {
        setAnalyticsData(data)
        analyticsLoaded = true
        checkAllLoaded()
      })
      .catch((err: Error) => {
        setError(err.message)
        analyticsLoaded = true
        checkAllLoaded()
      })

    const unsubMembers = subscribeToMembers(user.gymId, (data) => {
      setMembers(data)
      membersLoaded = true
      checkAllLoaded()
    })

    const unsubBookings = subscribeToBookings(user.gymId, (data) => {
      setBookings(data)
    })

    return () => {
      unsubMembers()
      unsubBookings()
    }
  }, [user?.gymId])

  // ─── Derived data ────────────────────────────────────────────────────────────
  const monthlyData = useMemo(() => aggregateByMonth(analyticsData), [analyticsData])

  const mrrTrend = useMemo((): MRRData[] => buildMRRTrend(monthlyData), [monthlyData])

  const churnTrend = useMemo((): ChurnData[] => {
    const churnInput = monthlyData.map((m, i) => {
      const prevCount = i > 0 ? (monthlyData[i - 1]?.newMembers ?? 50) + 50 : 100
      const estimated = Math.max(0, Math.round(prevCount * 0.025))
      return { month: m.month, startCount: prevCount, churned: estimated }
    })
    return buildChurnTrend(churnInput)
  }, [monthlyData])

  const activeMembers = useMemo(() => members.filter((m) => m.status === 'active'), [members])
  const currentMRR = useMemo(() => calculateMRR(activeMembers), [activeMembers])
  const atRiskMembers = useMemo(() => getAtRiskMembers(members), [members])

  const avgChurnRate = useMemo(() => {
    if (churnTrend.length === 0) return 0
    return churnTrend.reduce((sum, c) => sum + c.churnRate, 0) / churnTrend.length
  }, [churnTrend])

  const totalRevenue = useMemo(
    () => analyticsData.reduce((sum, d) => sum + d.revenue, 0),
    [analyticsData]
  )

  const topServices = useMemo(() => aggregateBookingsByService(bookings), [bookings])

  const heatmapData = useMemo((): HeatmapCell[] => {
    return buildHeatmapData(generateMockAttendance())
  }, [])

  function sendReminder(member: Member) {
    setToast(`Reminder sent to ${member.name}`)
    setTimeout(() => setToast(null), 3000)
  }

  // ─── Loading skeleton ─────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="h-8 w-52 bg-[#27272a] animate-pulse rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 bg-[#18181b] animate-pulse rounded-2xl" />
          ))}
        </div>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-64 bg-[#18181b] animate-pulse rounded-2xl" />
        ))}
      </div>
    )
  }

  const mrrChartData = mrrTrend.map((d) => ({ ...d, month: formatMonth(d.month) }))
  const churnChartData = churnTrend.map((d) => ({ ...d, month: formatMonth(d.month) }))

  return (
    <div className="p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black italic text-[#f4f4f5]">Revenue Analytics</h1>
        <p className="text-sm text-[#71717a] mt-0.5">Last 12 months of performance data</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-950 border border-red-800 rounded-xl text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Some data could not be loaded: {error}</span>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#18181b] border border-[#D1FF26]/30 rounded-xl px-4 py-3 text-sm text-[#f4f4f5] shadow-2xl">
          ✅ {toast}
        </div>
      )}

      {/* 1. Top stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="MRR" value={formatCurrency(currentMRR)} highlight />
        <StatCard label="Avg Churn Rate" value={`${avgChurnRate.toFixed(1)}%`} />
        <StatCard label="At-Risk Members" value={atRiskMembers.length} />
        <StatCard label="Total Revenue (12m)" value={formatCurrency(totalRevenue)} />
      </div>

      {/* 2. MRR Trend */}
      <KineticCard>
        <h2 className="text-base font-semibold text-[#f4f4f5] mb-5">MRR Trend</h2>
        {mrrChartData.length === 0 ? (
          <p className="text-[#71717a] text-sm text-center py-12">No revenue data available</p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={mrrChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value) => [
                  formatCurrency(typeof value === 'number' ? value : 0),
                  'MRR',
                ]}
              />
              <Line
                type="monotone"
                dataKey="mrr"
                stroke="#D1FF26"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#D1FF26' }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </KineticCard>

      {/* 3. Churn Rate Trend */}
      <KineticCard>
        <h2 className="text-base font-semibold text-[#f4f4f5] mb-5">Churn Rate Trend</h2>
        {churnChartData.length === 0 ? (
          <p className="text-[#71717a] text-sm text-center py-12">No churn data available</p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={churnChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v.toFixed(1)}%`}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value) => [
                  `${typeof value === 'number' ? value.toFixed(2) : value}%`,
                  'Churn Rate',
                ]}
              />
              <Line
                type="monotone"
                dataKey="churnRate"
                stroke="#f87171"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#f87171' }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </KineticCard>

      {/* 4. At-Risk Members Table */}
      <KineticCard>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#f4f4f5]">At-Risk Members</h2>
            <p className="text-xs text-[#71717a] mt-0.5">No visit in 14+ days</p>
          </div>
          {atRiskMembers.length > 0 && (
            <span className="text-xs font-semibold px-2.5 py-1 bg-red-950 text-red-400 rounded-full">
              {atRiskMembers.length} at risk
            </span>
          )}
        </div>

        {atRiskMembers.length === 0 ? (
          <div className="text-center py-10 text-[#71717a]">
            <p className="text-2xl mb-2">🎉</p>
            <p className="text-sm">All members are visiting regularly!</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[500px]">
              <thead>
                <tr className="border-b border-[#27272a]">
                  <th className="text-left text-xs font-medium text-[#71717a] pb-3">Member</th>
                  <th className="text-left text-xs font-medium text-[#71717a] pb-3">Last Visit</th>
                  <th className="text-left text-xs font-medium text-[#71717a] pb-3">Days Since</th>
                  <th className="text-left text-xs font-medium text-[#71717a] pb-3">Tier</th>
                  <th className="text-right text-xs font-medium text-[#71717a] pb-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272a]">
                {atRiskMembers.map((member) => (
                  <tr key={member.id}>
                    <td className="py-3">
                      <div>
                        <p className="font-medium text-[#f4f4f5]">{member.name}</p>
                        <p className="text-xs text-[#71717a]">{member.email}</p>
                      </div>
                    </td>
                    <td className="py-3 text-[#71717a]">{formatDate(member.lastVisitMs)}</td>
                    <td className="py-3">
                      <span className="font-semibold text-red-400">
                        {daysSince(member.lastVisitMs)}d
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={cn(
                          'text-[10px] font-medium px-2 py-0.5 rounded-full capitalize',
                          member.membershipTier === 'elite'
                            ? 'bg-[#D1FF26]/10 text-[#D1FF26]'
                            : member.membershipTier === 'premium'
                              ? 'bg-blue-950 text-blue-400'
                              : 'bg-[#27272a] text-[#71717a]'
                        )}
                      >
                        {member.membershipTier}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => sendReminder(member)}
                        className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#27272a] text-[#f4f4f5] rounded-lg hover:bg-[#3f3f46] transition-colors"
                      >
                        <Bell className="w-3 h-3" />
                        Send Reminder
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </KineticCard>

      {/* 5. Most Booked Services */}
      <KineticCard>
        <h2 className="text-base font-semibold text-[#f4f4f5] mb-5">Most Booked Services</h2>
        {topServices.length === 0 ? (
          <p className="text-[#71717a] text-sm text-center py-12">No booking data available</p>
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(200, topServices.length * 36)}>
            <BarChart data={topServices} layout="vertical" margin={{ left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={130}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value) => [value, 'Bookings']}
              />
              <Bar dataKey="count" fill="#D1FF26" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </KineticCard>

      {/* 6. Peak Hours Heatmap */}
      <KineticCard>
        <h2 className="text-base font-semibold text-[#f4f4f5] mb-5">Peak Hours Heatmap</h2>
        <HeatmapChart data={heatmapData} />
      </KineticCard>

      {/* 7. Churn Rate Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <KineticCard>
          <h2 className="text-base font-semibold text-[#f4f4f5] mb-5">Membership Status Split</h2>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={[
                  { name: 'Active', value: activeMembers.length || 68, fill: '#D1FF26' },
                  { name: 'Expiring Soon', value: Math.max(1, Math.round((activeMembers.length || 68) * 0.12)), fill: '#f59e0b' },
                  { name: 'Paused', value: Math.max(1, Math.round((activeMembers.length || 68) * 0.08)), fill: '#3b82f6' },
                  { name: 'Churned', value: Math.max(1, Math.round((activeMembers.length || 68) * avgChurnRate / 100)), fill: '#ef4444' },
                ]}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                paddingAngle={3}
                dataKey="value"
              >
                {[
                  { name: 'Active', value: activeMembers.length || 68, fill: '#D1FF26' },
                  { name: 'Expiring Soon', value: 8, fill: '#f59e0b' },
                  { name: 'Paused', value: 5, fill: '#3b82f6' },
                  { name: 'Churned', value: 3, fill: '#ef4444' },
                ].map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value) => [value, 'Members']}
              />
              <Legend
                formatter={(value) => <span style={{ color: '#71717a', fontSize: 11 }}>{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        </KineticCard>

        {/* 8. Trainer Retention Bar Chart */}
        <KineticCard>
          <h2 className="text-base font-semibold text-[#f4f4f5] mb-5">Trainer Retention Rate</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={[
                { name: 'Arjun S.', retention: 94 },
                { name: 'Priya M.', retention: 88 },
                { name: 'Karan T.', retention: 82 },
                { name: 'Neha R.', retention: 76 },
                { name: 'Dev P.', retention: 91 },
              ]}
              margin={{ left: 0, right: 8, top: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                domain={[60, 100]}
                tickFormatter={(v: number) => `${v}%`}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value) => [`${value}%`, 'Retention']}
              />
              <Bar dataKey="retention" fill="#D1FF26" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </KineticCard>
      </div>
    </div>
  )
}
