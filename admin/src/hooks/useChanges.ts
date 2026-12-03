import { useEffect, useRef, useState } from 'react';
import { useFetchClient } from '@strapi/strapi/admin';
import type { ChangesResponse } from '../../../server/src/types';
import { PLUGIN_ID } from '../pluginId';

interface UseChangesArgs {
  model: string;
  documentId?: string;
  locale?: string | null;
  enabled: boolean;
  /** Changes when the draft is saved or published, so the diff refetches. */
  version?: string | null;
}

interface UseChangesResult {
  data: ChangesResponse | null;
  isLoading: boolean;
  /** The user's role has no access to the plugin: hide everything. */
  isForbidden: boolean;
  error: unknown;
}

const IDLE: UseChangesResult = { data: null, isLoading: false, isForbidden: false, error: null };

/**
 * The side panel, the actions menu and the modal all ask for the same diff when the edit view
 * renders. Requests for the same entry, locale and version share one call.
 */
const requests = new Map<string, Promise<ChangesResponse>>();
const MAX_CACHED = 20;

export const useChanges = ({
  model,
  documentId,
  locale,
  enabled,
  version,
}: UseChangesArgs): UseChangesResult => {
  const { get } = useFetchClient();
  const getRef = useRef(get);
  getRef.current = get;

  const [state, setState] = useState<UseChangesResult>(IDLE);

  useEffect(() => {
    if (!enabled || !documentId) {
      setState(IDLE);
      return;
    }

    const key = [model, documentId, locale ?? '', version ?? ''].join('|');
    let request = requests.get(key);
    if (!request) {
      request = getRef
        .current<ChangesResponse>(`/${PLUGIN_ID}/changes`, {
          params: { uid: model, documentId, locale: locale ?? undefined },
        })
        .then(({ data }) => data);
      // A failed call is not reused: the next render tries again.
      request.catch(() => requests.delete(key));
      requests.set(key, request);
      if (requests.size > MAX_CACHED) requests.delete(requests.keys().next().value!);
    }

    let cancelled = false;
    setState((previous) => ({ ...previous, isLoading: true, error: null }));
    request
      .then((data) => {
        if (!cancelled) setState({ data, isLoading: false, isForbidden: false, error: null });
      })
      .catch((error: any) => {
        if (cancelled) return;
        const isForbidden = error?.status === 403 || error?.response?.status === 403;
        setState({ data: null, isLoading: false, isForbidden, error: isForbidden ? null : error });
      });

    return () => {
      cancelled = true;
    };
  }, [model, documentId, locale, enabled, version]);

  return state;
};
