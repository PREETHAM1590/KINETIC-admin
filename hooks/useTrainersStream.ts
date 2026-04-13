import { useEffect, useState } from 'react'
import { subscribeToTrainers } from '@/lib/firestore'
import { createStreamState, type TrainersStreamState } from '@/lib/gymData/contracts'

export function useTrainersStream(gymId?: string | null): TrainersStreamState {
  const [state, setState] = useState<TrainersStreamState>(createStreamState([], Boolean(gymId)))

  useEffect(() => {
    if (!gymId) {
      setState(createStreamState([], false))
      return
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }))

    return subscribeToTrainers(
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
