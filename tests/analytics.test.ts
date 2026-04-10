/**
 * tests/analytics.test.ts
 *
 * Unit tests for lib/analytics.ts — the core analytics functions used by the
 * kinetic-admin dashboard.
 *
 * All functions are pure (no I/O, no Firebase), so no mocking is needed.
 * Time-dependent tests compute timestamps at runtime relative to Date.now()
 * and use buffers (≥1 minute away from exact thresholds) to remain stable
 * even when a CI machine is under load.
 */

import {
  calculateMRR,
  calculateChurnRate,
  getAtRiskMembers,
  getExpiringMembers,
  buildMRRTrend,
  buildChurnTrend,
  buildHeatmapData,
  formatCurrency,
  formatPercent,
} from '@/lib/analytics'

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Milliseconds in one day */
const DAY_MS = 24 * 60 * 60 * 1000

// ============================================================================
// calculateMRR
// ============================================================================

describe('calculateMRR', () => {
  it('returns 0 for an empty membership list', () => {
    expect(calculateMRR([])).toBe(0)
  })

  it('returns the price as-is for a single monthly membership', () => {
    expect(calculateMRR([{ billingPeriod: 'monthly', price: 2000 }])).toBe(2000)
  })

  it('returns price / 12 for a single annual membership', () => {
    // ₹12,000/year → ₹1,000/month
    expect(
      calculateMRR([{ billingPeriod: 'annual', price: 12000 }])
    ).toBeCloseTo(1000, 5)
  })

  it('sums two monthly + one annual membership correctly', () => {
    // 2000 + 1500 + (12000 / 12) = 2000 + 1500 + 1000 = 4500
    const memberships = [
      { billingPeriod: 'monthly' as const, price: 2000 },
      { billingPeriod: 'monthly' as const, price: 1500 },
      { billingPeriod: 'annual' as const, price: 12000 },
    ]
    expect(calculateMRR(memberships)).toBeCloseTo(4500, 5)
  })

  it('returns 0 when all memberships have a price of 0', () => {
    expect(
      calculateMRR([
        { billingPeriod: 'monthly', price: 0 },
        { billingPeriod: 'annual', price: 0 },
      ])
    ).toBe(0)
  })

  it('handles a large homogeneous monthly list', () => {
    // 10 × ₹1,000/month = ₹10,000 MRR
    const memberships = Array.from({ length: 10 }, () => ({
      billingPeriod: 'monthly' as const,
      price: 1000,
    }))
    expect(calculateMRR(memberships)).toBe(10000)
  })

  it('handles annual memberships whose price is not evenly divisible by 12', () => {
    // ₹1,000/year → ₹83.333.../month  (floating-point result is expected)
    const result = calculateMRR([{ billingPeriod: 'annual', price: 1000 }])
    expect(result).toBeCloseTo(83.33, 2)
  })
})

// ============================================================================
// calculateChurnRate
// ============================================================================

describe('calculateChurnRate', () => {
  it('returns 0 when startOfMonthCount is 0 — avoids division by zero', () => {
    expect(calculateChurnRate(0, 5)).toBe(0)
  })

  it('calculates 10 % when 10 of 100 members churned', () => {
    expect(calculateChurnRate(100, 10)).toBe(10)
  })

  it('calculates 100 % when every member churned', () => {
    expect(calculateChurnRate(50, 50)).toBe(100)
  })

  it('returns 0 % when no members churned', () => {
    expect(calculateChurnRate(200, 0)).toBe(0)
  })

  it('handles fractional churn rates correctly', () => {
    // 1 / 3 × 100 ≈ 33.33 %
    expect(calculateChurnRate(3, 1)).toBeCloseTo(33.33, 2)
  })

  it('returns the exact percentage value, not a fraction', () => {
    // Ensure the return is 0–100 scale, not 0–1 scale
    expect(calculateChurnRate(100, 25)).toBe(25)
  })
})

// ============================================================================
// getAtRiskMembers
// ============================================================================

describe('getAtRiskMembers', () => {
  it('returns an empty array when given no members', () => {
    expect(getAtRiskMembers([])).toEqual([])
  })

  it('excludes a member who visited yesterday', () => {
    const member = { lastVisitMs: Date.now() - 1 * DAY_MS }
    expect(getAtRiskMembers([member])).toHaveLength(0)
  })

  it('includes a member who last visited 15 days ago', () => {
    const member = { lastVisitMs: Date.now() - 15 * DAY_MS }
    const result = getAtRiskMembers([member])
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(member)
  })

  it('excludes a member whose last visit is just under 14 days ago (below threshold)', () => {
    // 14 days - 1 minute: clearly NOT > 14 * DAY_MS, so NOT at risk
    // Buffer avoids flakiness from millisecond drift between test setup and function call
    const member = { lastVisitMs: Date.now() - 14 * DAY_MS + 60_000 }
    expect(getAtRiskMembers([member])).toHaveLength(0)
  })

  it('includes a member whose last visit is just over 14 days ago (past threshold)', () => {
    // 14 days + 1 minute: clearly > 14 * DAY_MS, so IS at risk
    const member = { lastVisitMs: Date.now() - 14 * DAY_MS - 60_000 }
    const result = getAtRiskMembers([member])
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(member)
  })

  it('respects a custom threshold: 7 days — includes member who visited 8 days ago', () => {
    const member = { lastVisitMs: Date.now() - 8 * DAY_MS }
    const result = getAtRiskMembers([member], 7)
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(member)
  })

  it('respects a custom threshold: 7 days — excludes member who visited 6 days ago', () => {
    const member = { lastVisitMs: Date.now() - 6 * DAY_MS }
    expect(getAtRiskMembers([member], 7)).toHaveLength(0)
  })

  it('correctly partitions a mixed list into at-risk and safe members', () => {
    const safe = { id: 'safe', lastVisitMs: Date.now() - 3 * DAY_MS }
    const risky = { id: 'risky', lastVisitMs: Date.now() - 20 * DAY_MS }
    const result = getAtRiskMembers([safe, risky])
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(risky)
  })

  it('preserves all extra properties on returned members (generic T)', () => {
    // The function is generic — it must not strip application-level fields
    const member = { lastVisitMs: Date.now() - 20 * DAY_MS, name: 'Alice', memberId: 'abc-123' }
    const result = getAtRiskMembers([member])
    expect(result[0]).toHaveProperty('name', 'Alice')
    expect(result[0]).toHaveProperty('memberId', 'abc-123')
  })

  it('returns all members as at-risk when all qualify', () => {
    const members = [
      { lastVisitMs: Date.now() - 20 * DAY_MS },
      { lastVisitMs: Date.now() - 30 * DAY_MS },
      { lastVisitMs: Date.now() - 60 * DAY_MS },
    ]
    expect(getAtRiskMembers(members)).toHaveLength(3)
  })
})

// ============================================================================
// getExpiringMembers
// ============================================================================

describe('getExpiringMembers', () => {
  it('returns an empty array when given no members', () => {
    expect(getExpiringMembers([])).toEqual([])
  })

  it('includes an active member expiring in 3 days (within default 7-day window)', () => {
    const member = { status: 'active' as const, expiryMs: Date.now() + 3 * DAY_MS }
    const result = getExpiringMembers([member])
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(member)
  })

  it('excludes an active member expiring in 8 days (outside default 7-day window)', () => {
    const member = { status: 'active' as const, expiryMs: Date.now() + 8 * DAY_MS }
    expect(getExpiringMembers([member])).toHaveLength(0)
  })

  it('excludes a paused member even if expiring within the window', () => {
    // Only status === 'active' qualifies
    const member = { status: 'paused' as const, expiryMs: Date.now() + 3 * DAY_MS }
    expect(getExpiringMembers([member])).toHaveLength(0)
  })

  it('excludes an expired member whose expiryMs is in the past', () => {
    // expiryMs - now <= 0, so the guard `> 0` rejects it
    const member = { status: 'active' as const, expiryMs: Date.now() - 1 * DAY_MS }
    expect(getExpiringMembers([member])).toHaveLength(0)
  })

  it('excludes a member whose status is "expired" even with a future expiryMs', () => {
    const member = { status: 'expired' as const, expiryMs: Date.now() + 3 * DAY_MS }
    expect(getExpiringMembers([member])).toHaveLength(0)
  })

  it('excludes a member whose status is "expiring_soon" (must be strictly "active")', () => {
    const member = { status: 'expiring_soon' as const, expiryMs: Date.now() + 3 * DAY_MS }
    expect(getExpiringMembers([member])).toHaveLength(0)
  })

  it('uses custom withinDays: 14 — includes member expiring in 10 days', () => {
    const member = { status: 'active' as const, expiryMs: Date.now() + 10 * DAY_MS }
    const result = getExpiringMembers([member], 14)
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(member)
  })

  it('uses custom withinDays: 14 — excludes member expiring in 20 days', () => {
    const member = { status: 'active' as const, expiryMs: Date.now() + 20 * DAY_MS }
    expect(getExpiringMembers([member], 14)).toHaveLength(0)
  })

  it('filters a mixed list, returning only qualifying active/in-window members', () => {
    const now = Date.now()
    const expiringSoon = { id: 1, status: 'active' as const, expiryMs: now + 5 * DAY_MS }
    const tooFar      = { id: 2, status: 'active' as const, expiryMs: now + 30 * DAY_MS }
    const paused      = { id: 3, status: 'paused' as const,  expiryMs: now + 5 * DAY_MS }
    const alreadyGone = { id: 4, status: 'active' as const, expiryMs: now - 1 * DAY_MS }

    const result = getExpiringMembers([expiringSoon, tooFar, paused, alreadyGone])
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(expiringSoon)
  })

  it('preserves all extra properties on returned members (generic T)', () => {
    const member = {
      status: 'active' as const,
      expiryMs: Date.now() + 3 * DAY_MS,
      name: 'Bob',
      tier: 'elite',
    }
    const result = getExpiringMembers([member])
    expect(result[0]).toHaveProperty('name', 'Bob')
    expect(result[0]).toHaveProperty('tier', 'elite')
  })
})

// ============================================================================
// buildMRRTrend
// ============================================================================

describe('buildMRRTrend', () => {
  it('returns an empty array for empty input', () => {
    expect(buildMRRTrend([])).toEqual([])
  })

  it('maps revenue → mrr and defaults optional fields to 0', () => {
    const result = buildMRRTrend([{ month: '2024-01', revenue: 50000 }])
    expect(result).toEqual([
      { month: '2024-01', mrr: 50000, newRevenue: 0, churnedRevenue: 0 },
    ])
  })

  it('preserves explicitly provided newRevenue and churnedRevenue', () => {
    const result = buildMRRTrend([
      { month: '2024-02', revenue: 60000, newRevenue: 5000, churnedRevenue: 2000 },
    ])
    expect(result[0].newRevenue).toBe(5000)
    expect(result[0].churnedRevenue).toBe(2000)
  })

  it('maps multiple months preserving their order', () => {
    const input = [
      { month: '2024-01', revenue: 10000 },
      { month: '2024-02', revenue: 12000 },
      { month: '2024-03', revenue: 14000 },
    ]
    const result = buildMRRTrend(input)
    expect(result).toHaveLength(3)
    expect(result.map((r) => r.month)).toEqual(['2024-01', '2024-02', '2024-03'])
    expect(result.map((r) => r.mrr)).toEqual([10000, 12000, 14000])
  })

  it('sets newRevenue = 0 when only churnedRevenue is provided', () => {
    const result = buildMRRTrend([{ month: '2024-01', revenue: 5000, churnedRevenue: 500 }])
    expect(result[0].newRevenue).toBe(0)
    expect(result[0].churnedRevenue).toBe(500)
  })
})

// ============================================================================
// buildChurnTrend
// ============================================================================

describe('buildChurnTrend', () => {
  it('returns an empty array for empty input', () => {
    expect(buildChurnTrend([])).toEqual([])
  })

  it('computes churnRate from startCount and churned', () => {
    const result = buildChurnTrend([{ month: '2024-01', startCount: 100, churned: 5 }])
    expect(result[0]).toEqual({
      month: '2024-01',
      churnRate: 5,
      churned: 5,
      total: 100,
    })
  })

  it('handles zero startCount without throwing', () => {
    const result = buildChurnTrend([{ month: '2024-01', startCount: 0, churned: 0 }])
    expect(result[0].churnRate).toBe(0)
  })

  it('maps multiple months preserving order and computing churnRate for each', () => {
    const input = [
      { month: '2024-01', startCount: 100, churned: 10 },  // 10 %
      { month: '2024-02', startCount: 90,  churned: 9  },  // 10 %
      { month: '2024-03', startCount: 81,  churned: 0  },  // 0 %
    ]
    const result = buildChurnTrend(input)
    expect(result).toHaveLength(3)
    expect(result[0].churnRate).toBe(10)
    expect(result[1].churnRate).toBe(10)
    expect(result[2].churnRate).toBe(0)
  })

  it('stores original churned and total (startCount) values untouched', () => {
    const result = buildChurnTrend([{ month: '2024-04', startCount: 200, churned: 40 }])
    expect(result[0].churned).toBe(40)
    expect(result[0].total).toBe(200)
  })
})

// ============================================================================
// buildHeatmapData
// ============================================================================

describe('buildHeatmapData', () => {
  it('returns exactly 168 cells (7 days × 24 hours) for empty input', () => {
    expect(buildHeatmapData([])).toHaveLength(168)
  })

  it('sets all cell values to 0 when there are no attendance entries', () => {
    const result = buildHeatmapData([])
    expect(result.every((cell) => cell.value === 0)).toBe(true)
  })

  it('increments the correct day/hour cell for a single entry', () => {
    // Jan 8 2024 = Monday (getDay() === 1), 10:00 local time
    const ts = new Date(2024, 0, 8, 10, 0, 0).getTime()
    const result = buildHeatmapData([{ entryTime: ts }])

    const target = result.find((c) => c.day === 1 && c.hour === 10)
    expect(target?.value).toBe(1)

    // All other 167 cells must remain 0
    const others = result.filter((c) => !(c.day === 1 && c.hour === 10))
    expect(others.every((c) => c.value === 0)).toBe(true)
  })

  it('accumulates multiple entries that fall in the same day/hour slot', () => {
    // Three entries on Monday at 10:xx — all belong to the same 1×10 cell
    const base = new Date(2024, 0, 8, 10, 0, 0).getTime()
    const entries = [
      { entryTime: base },
      { entryTime: base + 15 * 60_000 }, // 10:15
      { entryTime: base + 45 * 60_000 }, // 10:45
    ]
    const result = buildHeatmapData(entries)
    expect(result.find((c) => c.day === 1 && c.hour === 10)?.value).toBe(3)
  })

  it('distributes entries across distinct cells when day/hour differ', () => {
    // Monday 10:00 → cell (1, 10)
    // Wednesday 14:00 → cell (3, 14)
    const ts1 = new Date(2024, 0, 8,  10, 0, 0).getTime() // Mon
    const ts2 = new Date(2024, 0, 10, 14, 0, 0).getTime() // Wed
    const result = buildHeatmapData([{ entryTime: ts1 }, { entryTime: ts2 }])

    expect(result.find((c) => c.day === 1 && c.hour === 10)?.value).toBe(1)
    expect(result.find((c) => c.day === 3 && c.hour === 14)?.value).toBe(1)
    // Every other cell is still 0
    const others = result.filter(
      (c) => !((c.day === 1 && c.hour === 10) || (c.day === 3 && c.hour === 14))
    )
    expect(others.every((c) => c.value === 0)).toBe(true)
  })

  it('always produces exactly 168 cells regardless of how many entries are given', () => {
    const entries = Array.from({ length: 500 }, (_, i) => ({
      entryTime: new Date(2024, 0, 1, i % 24, 0, 0).getTime(),
    }))
    expect(buildHeatmapData(entries)).toHaveLength(168)
  })

  it('covers every (day, hour) combination exactly once', () => {
    const result = buildHeatmapData([])
    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) {
        const matches = result.filter((c) => c.day === day && c.hour === hour)
        // Each slot must appear exactly once
        expect(matches).toHaveLength(1)
      }
    }
  })

  it('cells are ordered day-major then hour-minor (day 0 h0 … day 6 h23)', () => {
    const result = buildHeatmapData([])
    let idx = 0
    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) {
        expect(result[idx]).toMatchObject({ day, hour })
        idx++
      }
    }
  })

  it('handles entries on a Sunday (getDay() === 0) correctly', () => {
    // Jan 7 2024 = Sunday (getDay() === 0)
    const ts = new Date(2024, 0, 7, 23, 0, 0).getTime() // Sunday 23:00
    const result = buildHeatmapData([{ entryTime: ts }])
    expect(result.find((c) => c.day === 0 && c.hour === 23)?.value).toBe(1)
  })
})

// ============================================================================
// formatCurrency
// ============================================================================

describe('formatCurrency', () => {
  it('formats 1000 using the default en-IN / INR locale', () => {
    const result = formatCurrency(1000)
    // Check for the currency symbol (₹) or fallback text (INR)
    expect(result).toMatch(/₹|INR/)
    // Check for the formatted number (1,000 in Indian locale)
    expect(result).toContain('1,000')
  })

  it('formats 0 as zero rupees', () => {
    const result = formatCurrency(0)
    expect(result).toMatch(/₹|INR/)
    expect(result).toContain('0')
  })

  it('formats a large value with correct grouping', () => {
    const result = formatCurrency(100000)
    // en-IN groups 100,000 as 1,00,000 (Indian lakh system)
    expect(result).toMatch(/₹|INR/)
    expect(result).toMatch(/1,00,000|100,000/) // accept both lakh and western grouping
  })

  it('accepts a custom locale and currency (en-US / USD)', () => {
    const result = formatCurrency(1000, 'en-US', 'USD')
    expect(result).toMatch(/\$/)
    expect(result).toContain('1,000')
  })

  it('produces a string (not a number)', () => {
    expect(typeof formatCurrency(500)).toBe('string')
  })

  it('includes decimal places in the output', () => {
    // Default Intl currency format always includes 2 decimal places
    expect(formatCurrency(1000)).toMatch(/\.00/)
  })
})

// ============================================================================
// formatPercent
// ============================================================================

describe('formatPercent', () => {
  it('formats 10.567 to one decimal place by default → "10.6%"', () => {
    expect(formatPercent(10.567)).toBe('10.6%')
  })

  it('formats 0 → "0.0%"', () => {
    expect(formatPercent(0)).toBe('0.0%')
  })

  it('formats 100 → "100.0%"', () => {
    expect(formatPercent(100)).toBe('100.0%')
  })

  it('uses custom decimals=2: 10.567 → "10.57%"', () => {
    expect(formatPercent(10.567, 2)).toBe('10.57%')
  })

  it('uses custom decimals=0: 10.567 → "11%"', () => {
    expect(formatPercent(10.567, 0)).toBe('11%')
  })

  it('handles negative percentages', () => {
    expect(formatPercent(-5.5)).toBe('-5.5%')
  })

  it('always appends a % character', () => {
    // Use standard regex instead of jest-extended's toEndWith
    expect(formatPercent(42.1)).toMatch(/%$/)
  })

  it('produces a string, not a number', () => {
    expect(typeof formatPercent(50)).toBe('string')
  })
})
