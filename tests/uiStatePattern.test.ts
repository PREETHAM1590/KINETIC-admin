import { UI_TIMINGS, calculateBackoff, uiStateReducer, type UIState } from '@/lib/uiStatePattern'

type SampleData = { value: number }

function createState(overrides: Partial<UIState<SampleData>> = {}): UIState<SampleData> {
  return {
    isLoading: false,
    progress: undefined,
    error: undefined,
    errorCode: undefined,
    isRetryable: false,
    retryCount: 0,
    lastRetryAt: undefined,
    isEmpty: true,
    emptyMessage: '',
    emptyIcon: undefined,
    data: null,
    pagination: undefined,
    ...overrides,
  }
}

describe('uiStatePattern', () => {
  it('transitions to loading and clears error', () => {
    const state = createState({ error: 'boom', isRetryable: true, retryCount: 2 })
    const next = uiStateReducer(state, { type: 'LOADING' })

    expect(next.isLoading).toBe(true)
    expect(next.error).toBeUndefined()
  })

  it('transitions to success with payload', () => {
    const state = createState({ isLoading: true })
    const payload = { value: 42 }
    const next = uiStateReducer(state, { type: 'SUCCESS', payload })

    expect(next.isLoading).toBe(false)
    expect(next.data).toEqual(payload)
    expect(next.isEmpty).toBe(false)
  })

  it('transitions to error and increments retry count', () => {
    const state = createState({ retryCount: 1 })
    const error = new Error('network')
    const next = uiStateReducer(state, { type: 'ERROR', payload: error })

    expect(next.isLoading).toBe(false)
    expect(next.error).toBe(error)
    expect(next.isRetryable).toBe(true)
    expect(next.retryCount).toBe(2)
  })

  it('uses expected shared timing constants', () => {
    expect(UI_TIMINGS.LOADING_DELAY_MS).toBe(300)
    expect(UI_TIMINGS.ERROR_DISPLAY_MIN_MS).toBe(2000)
    expect(UI_TIMINGS.ANIMATION_DURATION_MS).toBe(250)
  })

  it('calculates exponential backoff capped at attempt 4', () => {
    expect(calculateBackoff(0)).toBe(1000)
    expect(calculateBackoff(1)).toBe(2000)
    expect(calculateBackoff(4)).toBe(16000)
    expect(calculateBackoff(12)).toBe(16000)
  })
})
