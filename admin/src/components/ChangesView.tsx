import { Flex, Loader, Typography } from '@strapi/design-system';
import { useChanges } from '../hooks/useChanges';
import type { ChangesResponse } from '../../../server/src/types';
import { useLabels } from '../utils/strapiAdmin';
import { ChangeList } from './ChangeList';

export interface ChangesViewProps {
  model: string;
  documentId: string;
  locale?: string | null;
  version?: string | null;
  /** Changes already loaded by the side panel: skips the request. */
  data?: ChangesResponse | null;
}

/** The full diff, used by the side panel's modal and by the document action. */
export const ChangesView = ({
  model,
  documentId,
  locale,
  version,
  data: preloaded,
}: ChangesViewProps) => {
  const labels = useLabels(model);
  const fetched = useChanges({ model, documentId, locale, version, enabled: !preloaded });
  const { isLoading, isForbidden, error } = fetched;
  const data = preloaded ?? fetched.data;

  if (isLoading && !data) {
    return (
      <Flex justifyContent="center" padding={6}>
        <Loader small>Loading changes</Loader>
      </Flex>
    );
  }
  if (isForbidden) {
    return <Typography>Your role cannot review changes.</Typography>;
  }
  if (error || !data) {
    return <Typography textColor="danger600">We couldn't load the changes. Try again.</Typography>;
  }
  if (data.status === 'draft') {
    return (
      <Typography>This entry has never been published, so there is nothing to compare.</Typography>
    );
  }
  if (data.changes.length === 0) {
    return <Typography>The draft is the same as the published version.</Typography>;
  }

  return (
    <Flex direction="column" alignItems="stretch" gap={4}>
      <ChangeList changes={data.changes} labels={labels} />
      {data.truncated.length > 0 && (
        <Typography variant="pi" textColor="neutral600">
          Not compared (nested too deep): {data.truncated.join(', ')}
        </Typography>
      )}
    </Flex>
  );
};
