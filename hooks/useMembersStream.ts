import { useEffect, useState } from "react";
import { subscribeToMembers } from "@/lib/firestore";
import { createStreamState, type MembersStreamState } from "@/lib/gymData/contracts";

export function useMembersStream(gymId?: string | null): MembersStreamState {
  const [state, setState] = useState<MembersStreamState>(createStreamState([], Boolean(gymId)));

  useEffect(() => {
    if (!gymId) {
      setState(createStreamState([], false));
      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    return subscribeToMembers(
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
