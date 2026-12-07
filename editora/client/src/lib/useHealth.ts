import { useCallback, useEffect, useState } from 'react';
import { fetchHealth, type Health } from './api';

export type HealthState =
  | { phase: 'loading' }
  | { phase: 'ok'; health: Health }
  | { phase: 'error'; message: string };

export function useHealth() {
  const [state, setState] = useState<HealthState>({ phase: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ phase: 'loading' });
    fetchHealth(controller.signal)
      .then((health) => setState({ phase: 'ok', health }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const detail = error instanceof Error ? error.message : 'Unknown error';
        setState({
          phase: 'error',
          message: `Could not reach the local engine. Is it running? (${detail})`,
        });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
