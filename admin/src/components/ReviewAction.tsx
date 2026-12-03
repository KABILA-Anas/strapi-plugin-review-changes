import type { DocumentActionComponent } from '@strapi/content-manager/strapi-admin';
import { useCanReview } from '../hooks/useCanReview';
import { useChanges } from '../hooks/useChanges';
import { getReviewTarget } from '../utils/editView';
import { ChangesView } from './ChangesView';

/**
 * "Review changes" in the edit view's actions menu, next to Publish. Shown only to roles with the
 * plugin permission, and only when the draft really differs from the published version. It
 * shares its request with the side panel.
 */
export const ReviewAction: DocumentActionComponent = ({
  activeTab,
  document,
  documentId,
  model,
}) => {
  const canReview = useCanReview();
  const target = getReviewTarget({ activeTab, document, documentId });
  const { data } = useChanges({
    model,
    documentId: target?.documentId,
    locale: target?.locale,
    version: target?.version,
    enabled: canReview && target !== null,
  });

  if (!canReview || !target || data?.status !== 'modified') return null;

  return {
    label: 'Review changes',
    position: 'panel',
    dialog: {
      type: 'modal',
      title: 'Changes since last publish',
      content: <ChangesView model={model} {...target} data={data} />,
    },
  };
};
