import type { Member, MRRData, ChurnData, HeatmapCell } from '@/types'

/**
 * Monthly Recurring Revenue
 * Normalizes all memberships to a monthly value
 */
export function calculateMRR(activeMemberships: Pick<Member, 'billingPeriod' | 'price'>[]): number {
  return activeMemberships.reduce((sum, m) => {
    const monthlyValue = m.billingPeriod === 'annual' ? m.price / 12 : m.price
    return sum + monthlyValue
  }, 0)
}

/**
 * Churn rate as a percentage
 * @param startOfMonthCount - members at start of period
 * @param churned - members who did not renew
 */
export function calculateChurnRate(startOfMonthCount: number, churned: number): number {
  if (startOfMonthCount === 0) return 0
  return (churned / startOfMonthCount) * 100
}

/**
 * At-risk members: haven't visited in 14+ days
 */
export function getAtRiskMembers<T extends Pick<Member, 'lastVisitMs'>>(
  members: T[],
  thresholdDays = 14
): T[] {
  const threshold = thresholdDays * 24 * 60 * 60 * 1000
  return members.filter((m) => Date.now() - m.lastVisitMs > threshold)
}

/**
 * Members expiring within N days
 */
export function getExpiringMembers<T extends Pick<Member, 'expiryMs' | 'status'>>(
  members: T[],
  withinDays = 7
): T[] {
  const now = Date.now()
  const threshold = withinDays * 24 * 60 * 60 * 1000
  return members.filter(
    (m) => m.status === 'active' && m.expiryMs - now > 0 && m.expiryMs - now <= threshold
  )
}

/**
 * Build MRR trend from monthly analytics docs
 */
export function buildMRRTrend(
  monthlyData: { month: string; revenue: number; newRevenue?: number; churnedRevenue?: number }[]
): MRRData[] {
  return monthlyData.map((d) => ({
    month: d.month,
    mrr: d.revenue,
    newRevenue: d.newRevenue ?? 0,
    churnedRevenue: d.churnedRevenue ?? 0,
  }))
}

/**
 * Build churn rate trend
 */
export function buildChurnTrend(
  monthlyData: { month: string; startCount: number; churned: number }[]
): ChurnData[] {
  return monthlyData.map((d) => ({
    month: d.month,
    churnRate: calculateChurnRate(d.startCount, d.churned),
    churned: d.churned,
    total: d.startCount,
  }))
}

/**
 * Build peak hours heatmap (7 days × 24 hours)
 * Expects attendance entries with entryTime timestamps
 */
export function buildHeatmapData(
  attendanceEntries: { entryTime: number }[]
): HeatmapCell[] {
  const grid: Record<string, number> = {}

  for (const entry of attendanceEntries) {
    const date = new Date(entry.entryTime)
    const day = date.getDay()
    const hour = date.getHours()
    const key = `${day}-${hour}`
    grid[key] = (grid[key] ?? 0) + 1
  }

  const cells: HeatmapCell[] = []
  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      cells.push({ day, hour, value: grid[`${day}-${hour}`] ?? 0 })
    }
  }

  return cells
}

export function formatCurrency(amount: number, locale = 'en-IN', currency = 'INR'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount)
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`
}
