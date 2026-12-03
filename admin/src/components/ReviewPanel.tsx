import { useState } from 'react';
import { Button, Flex, Modal, Typography } from '@strapi/design-system';
import type { PanelComponent } from '@strapi/content-manager/strapi-admin';
import { useCanReview } from '../hooks/useCanReview';
import { useChanges } from '../hooks/useChanges';
import { getReviewTarget } from '../utils/editView';
import { useLabels } from '../utils/strapiAdmin';
import { sortChanges } from './ChangeList';
import { ChangesView } from './ChangesView';

const TITLE = 'Changes since last publish';

/** Side panel in the edit view: a short summary, and a button that opens the full diff. */
export const ReviewPanel: PanelComponent = ({ activeTab, document, documentId, model }) => {
  const [isOpen, setIsOpen] = useState(false);
  const labels = useLabels(model);
  const canReview = useCanReview();
  const target = getReviewTarget({ activeTab, document, documentId });

  const { data } = useChanges({
    model,
    documentId: target?.documentId,
    locale: target?.locale,
    version: target?.version,
    enabled: canReview && target !== null,
  });

  if (!canReview || !target || !data || data.status !== 'modified') return null;

  const fieldNames = sortChanges(data.changes, labels).map((change) => labels.field(change.field));
  const count = data.changes.length;

  return {
    title: TITLE,
    content: (
      <Flex direction="column" alignItems="stretch" gap={2} width="100%">
        <Typography variant="pi">
          {count === 1 ? '1 field changed' : `${count} fields changed`}: {fieldNames.join(', ')}
        </Typography>
        <Button variant="secondary" fullWidth onClick={() => setIsOpen(true)}>
          Review changes
        </Button>
        <Modal.Root open={isOpen} onOpenChange={setIsOpen}>
          <Modal.Content>
            <Modal.Header>
              <Modal.Title>{TITLE}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <ChangesView model={model} {...target} data={data} />
            </Modal.Body>
            <Modal.Footer>
              <Modal.Close>
                <Button variant="tertiary">Close</Button>
              </Modal.Close>
            </Modal.Footer>
          </Modal.Content>
        </Modal.Root>
      </Flex>
    ),
  };
};
