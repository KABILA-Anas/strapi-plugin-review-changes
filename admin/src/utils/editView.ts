export interface ReviewTarget {
  documentId: string;
  locale: string | null;
  /** Changes on every save and on publish, so the diff refetches. */
  version: string;
}

interface EditViewProps {
  activeTab: 'draft' | 'published' | null;
  documentId?: string;
  document?: Record<string, any>;
}

/**
 * The entry to compare, or null when there is nothing to compare: no Draft & Publish, on the
 * Published tab, a new entry, or never published.
 *
 * Entries Strapi shows as "Published" are compared too: publishing another locale syncs the
 * shared fields into this locale's published version and makes Strapi report it as published,
 * even when its draft still has unpublished changes. The server decides whether anything changed.
 *
 * Single types have no id in their URL, so Strapi passes `documentId: undefined` to edit view
 * extensions; the loaded document still has it.
 */
export const getReviewTarget = ({
  activeTab,
  documentId,
  document,
}: EditViewProps): ReviewTarget | null => {
  const id = documentId ?? document?.documentId;
  const status = document?.status;
  if (activeTab !== 'draft' || typeof id !== 'string') return null;
  if (status !== 'modified' && status !== 'published') return null;
  return {
    documentId: id,
    locale: typeof document?.locale === 'string' ? document.locale : null,
    version: `${document?.updatedAt ?? ''}|${status}`,
  };
};
