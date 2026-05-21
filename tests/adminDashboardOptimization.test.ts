import { buildVirtualWindow } from '@/lib/adminDashboardOptimization'

describe('adminDashboardOptimization', () => {
  it('returns deterministic page windows', () => {
    const values = Array.from({ length: 100 }, (_, index) => index + 1)
    const page = buildVirtualWindow(values, 2, 20)

    expect(page).toHaveLength(20)
    expect(page[0]).toBe(21)
    expect(page[19]).toBe(40)
  })

  it('clamps invalid paging inputs', () => {
    const values = [1, 2, 3, 4]

    expect(buildVirtualWindow(values, 0, 2)).toEqual([1, 2])
    expect(buildVirtualWindow(values, 1, 0)).toEqual([1])
  })
})
