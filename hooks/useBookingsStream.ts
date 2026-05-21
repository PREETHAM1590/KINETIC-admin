import { useEffect, useState } from "react";
import { subscribeToBookings } from "@/lib/firestore";
import { createStreamState, type BookingsStreamState } from "@/lib/gymData/contracts";

export function useBookingsStream(gymId?: string | null): BookingsStreamState {
  const [state, setState] = useState<BookingsStreamState>(createStreamState([], Boolean(gymId)));

  useEffect(() => {
    if (!gymId) {
      setState(createStreamState([], false));
      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    return subscribeToBookings(
      gymId,
      (data) => {
        setState(createStreamState(data, false));
      },
      [],
      (error) => {
        setState((prev) => ({ ...prev, isLoading: false, error: error.message }));
      },
    );
  }, [gymId]);

  return state;
}
