export interface ReviewTarget {
  documentId: string;
  locale: string | null;
  /** Changes on every save, so the diff refetches. */
  version: string | null;
}

interface EditViewProps {
  activeTab: 'draft' | 'published' | null;
  documentId?: string;
  document?: Record<string, any>;
}

/**
 * The entry to review, or null when there is nothing to show: no Draft & Publish, on the Published
 * tab, never published, or no changes since the last publish.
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
  if (activeTab !== 'draft' || document?.status !== 'modified' || typeof id !== 'string') {
    return null;
  }
  return {
    documentId: id,
    locale: typeof document.locale === 'string' ? document.locale : null,
    version: typeof document.updatedAt === 'string' ? document.updatedAt : null,
  };
};
