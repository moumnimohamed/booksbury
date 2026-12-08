import { useCallback, useEffect, useRef, useState } from 'react';

import { i18n } from '@/i18n/i18n';
import { errorMessage } from '@/utils/errors';

export type AsyncTaskState<T> =
  | { status: 'idle'; data: null; error: null }
  | { status: 'loading'; data: T | null; error: null }
  | { status: 'success'; data: T; error: null }
  | { status: 'error'; data: null; error: string };

const idle = { status: 'idle', data: null, error: null } as const;

/**
 * Runs an abortable async function and tracks its loading, success and error
 * states. A new run cancels the previous one, and so does unmounting.
 */
export const useAsyncTask = <T>() => {
  const [taskState, setTaskState] = useState<AsyncTaskState<T>>(idle);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  // Stable identities, so callers can list them as effect dependencies.
  const run = useCallback(async (task: (signal: AbortSignal) => Promise<T>): Promise<T | null> => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setTaskState((previous) => ({ status: 'loading', data: previous.data, error: null }));
    try {
      const data = await task(current.signal);
      if (current.signal.aborted) return null;
      setTaskState({ status: 'success', data, error: null });
      return data;
    } catch (error) {
      if (current.signal.aborted) return null;
      setTaskState({ status: 'error', data: null, error: errorMessage(error, i18n.t('ui.somethingWentWrong')) });
      return null;
    }
  }, []);

  const reset = useCallback((): void => {
    controller.current?.abort();
    setTaskState(idle);
  }, []);

  return { state: taskState, run, reset };
};
