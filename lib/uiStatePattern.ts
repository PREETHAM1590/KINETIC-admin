// Shared state management pattern for all surfaces

export type AsyncState<T> = 
  | { type: 'idle' }
  | { type: 'loading' }
  | { type: 'success'; data: T }
  | { type: 'error'; error: Error; retryCount: number };

export interface LoadingState {
  isLoading: boolean;
  progress?: number; // 0-100 for long operations
}

export interface ErrorState {
  error?: Error | string;
  errorCode?: string;
  isRetryable: boolean;
  retryCount: number;
  lastRetryAt?: Date;
}

export interface EmptyState {
  isEmpty: boolean;
  emptyMessage: string;
  emptyIcon?: 'inbox' | 'search' | 'settings' | 'clock';
}

export interface PaginationState {
  page: number;
  pageSize: number;
  hasNextPage: boolean;
  isLoadingMore: boolean;
}

export interface UIState<T> extends LoadingState, ErrorState, EmptyState {
  data: T | null;
  pagination?: PaginationState;
}

// Reducer for consistent state transitions
export function uiStateReducer<T>(
  state: UIState<T>,
  action: 
    | { type: 'LOADING' }
    | { type: 'SUCCESS'; payload: T }
    | { type: 'ERROR'; payload: Error }
    | { type: 'RETRY' }
    | { type: 'RESET' }
): UIState<T> {
  switch (action.type) {
    case 'LOADING':
      return { ...state, isLoading: true, error: undefined };
    case 'SUCCESS':
      return { ...state, isLoading: false, data: action.payload, error: undefined, isEmpty: false };
    case 'ERROR':
      return { 
        ...state, 
        isLoading: false, 
        error: action.payload, 
        isRetryable: true,
        retryCount: (state.retryCount || 0) + 1
      };
    case 'RETRY':
      return { ...state, isLoading: true, lastRetryAt: new Date(), retryCount: state.retryCount + 1 };
    case 'RESET':
      return { isLoading: false, error: undefined, isEmpty: true, emptyMessage: '', retryCount: 0, isRetryable: false, data: null };
    default:
      return state;
  }
}

// Timing constants for consistent UX across all surfaces
export const UI_TIMINGS = {
  LOADING_DELAY_MS: 300,        // Debounce quick operations
  ERROR_DISPLAY_MIN_MS: 2000,   // Keep error visible minimum time
  RETRY_BACKOFF_MS: 1000,       // Exponential: milliseconds * attempt
  ANIMATION_DURATION_MS: 250,   // Smooth transitions
} as const;

// Retry strategy
export function calculateBackoff(attempt: number): number {
  return UI_TIMINGS.RETRY_BACKOFF_MS * Math.pow(2, Math.min(attempt, 4));
}
