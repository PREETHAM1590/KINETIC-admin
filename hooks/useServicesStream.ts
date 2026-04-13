import { useEffect, useState } from 'react'
import { subscribeToServices } from '@/lib/firestore'
import { createStreamState, type ServicesStreamState } from '@/lib/gymData/contracts'

export function useServicesStream(gymId?: string | null): ServicesStreamState {
  const [state, setState] = useState<ServicesStreamState>(createStreamState([], Boolean(gymId)))

  useEffect(() => {
    if (!gymId) {
      setState(createStreamState([], false))
      return
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }))

    return subscribeToServices(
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
