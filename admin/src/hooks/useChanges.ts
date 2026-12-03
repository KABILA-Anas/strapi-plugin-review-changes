import { useEffect, useRef, useState } from 'react';
import { useFetchClient } from '@strapi/strapi/admin';
import type { ChangesResponse } from '../../../server/src/types';
import { PLUGIN_ID } from '../pluginId';

interface UseChangesArgs {
  model: string;
  documentId?: string;
  locale?: string | null;
  enabled: boolean;
  /** Changes when the draft is saved, so the diff refetches. */
  version?: string | null;
}

interface UseChangesResult {
  data: ChangesResponse | null;
  isLoading: boolean;
  /** The user's role has no access to the plugin: hide everything. */
  isForbidden: boolean;
  error: unknown;
}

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

  const [state, setState] = useState<UseChangesResult>({
    data: null,
    isLoading: false,
    isForbidden: false,
    error: null,
  });

  useEffect(() => {
    if (!enabled || !documentId) {
      setState({ data: null, isLoading: false, isForbidden: false, error: null });
      return;
    }

    let cancelled = false;
    setState((previous) => ({ ...previous, isLoading: true, error: null }));

    getRef
      .current<ChangesResponse>(`/${PLUGIN_ID}/changes`, {
        params: { uid: model, documentId, locale: locale ?? undefined },
      })
      .then(({ data }) => {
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
