import type { DocumentActionComponent } from '@strapi/content-manager/strapi-admin';
import { getReviewTarget } from '../utils/editView';
import { ChangesView } from './ChangesView';

/** "Review changes" in the edit view's actions menu, next to Publish. */
export const ReviewAction: DocumentActionComponent = ({
  activeTab,
  document,
  documentId,
  model,
}) => {
  const target = getReviewTarget({ activeTab, document, documentId });
  if (!target) return null;

  return {
    label: 'Review changes',
    position: 'panel',
    dialog: {
      type: 'modal',
      title: 'Changes since last publish',
      content: <ChangesView model={model} {...target} />,
    },
  };
};
