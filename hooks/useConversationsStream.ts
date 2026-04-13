import { useEffect, useState } from 'react'
import { subscribeToConversations } from '@/lib/firestore'
import { createStreamState, type ConversationsStreamState } from '@/lib/gymData/contracts'

export function useConversationsStream(gymId?: string | null): ConversationsStreamState {
  const [state, setState] = useState<ConversationsStreamState>(createStreamState([], Boolean(gymId)))

  useEffect(() => {
    if (!gymId) {
      setState(createStreamState([], false))
      return
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }))

    return subscribeToConversations(
      gymId,
      (data) => {
        setState(createStreamState(data, false))
      },
      (error) => {
        setState((prev) => ({ ...prev, isLoading: false, error: error.message }))
      }
    )
  }, [gymId])

  return state
}
