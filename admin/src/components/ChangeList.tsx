import type { ReactNode } from 'react';
import { Badge, Box, Flex, Typography } from '@strapi/design-system';
import type { FieldChange, ItemChange } from '../../../server/src/types';
import { diffRefs, isRef, refLabel, type RefStatus } from '../utils/refDiff';
import { MediaPreview } from './MediaPreview';
import type { Labels } from '../utils/strapiAdmin';
import { blocksToText, diffText } from '../utils/textDiff';

const TEXT_TYPES = new Set(['string', 'text', 'richtext', 'email', 'uid']);

const KIND_LABEL: Record<string, string> = {
  added: 'Added',
  removed: 'Removed',
  changed: 'Changed',
  moved: 'Moved',
};

type Mark = 'same' | 'added' | 'removed';

const MARK_STYLE: Record<Mark, { background?: string; textColor: string }> = {
  same: { textColor: 'neutral800' },
  added: { background: 'success100', textColor: 'success700' },
  removed: { background: 'danger100', textColor: 'danger700' },
};

/** Inline text marked as added (green) or removed (red, struck through). */
const Marked = ({ kind, children }: { kind: Mark; children: ReactNode }) => {
  const { background, textColor } = MARK_STYLE[kind];
  return (
    <Box
      tag={kind === 'added' ? 'ins' : kind === 'removed' ? 'del' : 'span'}
      background={background}
      hasRadius={kind !== 'same'}
      // A little room so a removed word and its replacement don't read as one word.
      marginRight={kind === 'removed' ? 1 : 0}
      style={{ textDecoration: kind === 'removed' ? 'line-through' : 'none' }}
    >
      <Typography textColor={textColor}>{children}</Typography>
    </Box>
  );
};

const Empty = () => (
  <Typography textColor="neutral500" style={{ fontStyle: 'italic' }}>
    empty
  </Typography>
);

const TextDiff = ({ before, after }: { before: string | null; after: string | null }) => (
  <Box padding={3} background="neutral100" hasRadius>
    <Typography style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
      {diffText(before, after).map((part, index) => (
        <Marked key={index} kind={part.kind}>
          {part.value}
        </Marked>
      ))}
    </Typography>
  </Box>
);

const formatScalar = (value: unknown) =>
  typeof value === 'boolean' ? (value ? 'true' : 'false') : String(value);

const ScalarDiff = ({ before, after }: { before: unknown; after: unknown }) => (
  <Flex gap={2} wrap="wrap">
    {before === null ? <Empty /> : <Marked kind="removed">{formatScalar(before)}</Marked>}
    <Typography textColor="neutral500" aria-label="becomes">
      →
    </Typography>
    {after === null ? <Empty /> : <Marked kind="added">{formatScalar(after)}</Marked>}
  </Flex>
);

const CHIP: Record<RefStatus, Mark> = { kept: 'same', added: 'added', removed: 'removed' };

const RefsDiff = ({ before, after }: { before: unknown; after: unknown }) => {
  const { entries, orderChanged } = diffRefs(before, after);
  return (
    <Flex direction="column" alignItems="flex-start" gap={1}>
      <Flex gap={1} wrap="wrap">
        {entries.map(({ ref, status }, index) => (
          <Box
            key={`${status}-${index}`}
            paddingLeft={2}
            paddingRight={2}
            paddingTop={1}
            paddingBottom={1}
            hasRadius
            borderColor="neutral200"
            background={MARK_STYLE[CHIP[status]].background ?? 'neutral0'}
          >
            <Flex gap={2}>
              {ref.$type === 'media' && <MediaPreview media={ref} faded={status === 'removed'} />}
              <Typography
                variant="pi"
                textColor={MARK_STYLE[CHIP[status]].textColor}
                style={{ textDecoration: status === 'removed' ? 'line-through' : 'none' }}
              >
                {status === 'added' ? '+ ' : status === 'removed' ? '− ' : ''}
                {refLabel(ref)}
              </Typography>
            </Flex>
          </Box>
        ))}
      </Flex>
      {orderChanged && (
        <Typography variant="pi" textColor="neutral600">
          Order changed
        </Typography>
      )}
    </Flex>
  );
};

const jsonText = (value: unknown) =>
  value === null
    ? null
    : JSON.stringify(value, (_key, current) => (isRef(current) ? refLabel(current) : current), 2);

const FieldBody = ({ change, labels }: { change: FieldChange; labels: Labels }) => {
  if (change.items) return <ItemList items={change.items} labels={labels} />;
  if (change.fields) {
    return (
      <FieldList
        changes={change.fields}
        labels={labels}
        componentUid={change.component}
        parentKind={change.kind}
      />
    );
  }
  if (TEXT_TYPES.has(change.type)) {
    return (
      <TextDiff before={change.before as string | null} after={change.after as string | null} />
    );
  }
  if (change.type === 'blocks') {
    return <TextDiff before={blocksToText(change.before)} after={blocksToText(change.after)} />;
  }
  if (change.type === 'relation' || change.type === 'media') {
    return <RefsDiff before={change.before} after={change.after} />;
  }
  if (
    change.type === 'json' ||
    typeof change.before === 'object' ||
    typeof change.after === 'object'
  ) {
    return <TextDiff before={jsonText(change.before)} after={jsonText(change.after)} />;
  }
  return <ScalarDiff before={change.before} after={change.after} />;
};

const itemTitle = (item: ItemChange, labels: Labels) => {
  const name = item.component ? labels.component(item.component) : 'Item';
  // A removed item has no position in the draft; its badge says where it was.
  return item.afterIndex === undefined ? name : `${name} #${item.afterIndex + 1}`;
};

const itemBadge = (item: ItemChange) =>
  item.kind === 'moved' ||
  item.kind === 'removed' ||
  (item.kind === 'changed' && item.beforeIndex !== item.afterIndex)
    ? `${KIND_LABEL[item.kind]} · was #${(item.beforeIndex ?? 0) + 1}`
    : KIND_LABEL[item.kind];

const ItemList = ({ items, labels }: { items: ItemChange[]; labels: Labels }) => {
  const unchanged = items.filter((item) => item.kind === 'unchanged').length;
  return (
    <Flex direction="column" alignItems="stretch" gap={2}>
      {items
        .filter((item) => item.kind !== 'unchanged')
        .map((item) => (
          <Box
            key={`${item.kind}-${item.beforeIndex ?? '-'}-${item.afterIndex ?? '-'}`}
            padding={3}
            hasRadius
            borderColor="neutral200"
          >
            <Flex gap={2} paddingBottom={item.fields?.length ? 2 : 0}>
              <Typography fontWeight="semiBold">{itemTitle(item, labels)}</Typography>
              <Badge>{itemBadge(item)}</Badge>
            </Flex>
            {item.fields && item.fields.length > 0 && (
              <FieldList
                changes={item.fields}
                labels={labels}
                componentUid={item.component}
                parentKind={item.kind}
              />
            )}
          </Box>
        ))}
      {unchanged > 0 && (
        <Typography variant="pi" textColor="neutral600">
          {unchanged === 1 ? '1 item unchanged' : `${unchanged} items unchanged`}
        </Typography>
      )}
    </Flex>
  );
};

/** Fields inside a component or a list item. */
const FieldList = ({
  changes,
  labels,
  componentUid,
  parentKind,
}: {
  changes: FieldChange[];
  labels: Labels;
  componentUid?: string;
  /** Inside an added or removed item, every field shares its kind: no need to repeat it. */
  parentKind?: string;
}) => (
  <Flex direction="column" alignItems="stretch" gap={3}>
    {changes.map((change) => (
      <Flex key={change.field} direction="column" alignItems="stretch" gap={1}>
        <Flex gap={2}>
          <Typography variant="sigma" textColor="neutral600">
            {labels.field(change.field, componentUid)}
          </Typography>
          {change.kind !== 'changed' && change.kind !== parentKind && (
            <Badge>{KIND_LABEL[change.kind]}</Badge>
          )}
        </Flex>
        <FieldBody change={change} labels={labels} />
      </Flex>
    ))}
  </Flex>
);

export const sortChanges = (changes: FieldChange[], labels: Labels) =>
  [...changes].sort((a, b) => labels.order(a.field) - labels.order(b.field));

export const ChangeList = ({ changes, labels }: { changes: FieldChange[]; labels: Labels }) => (
  <Flex direction="column" alignItems="stretch" gap={4}>
    {sortChanges(changes, labels).map((change) => (
      <Box key={change.field} padding={4} hasRadius borderColor="neutral200">
        <Flex gap={2} paddingBottom={3}>
          <Typography variant="delta" tag="h3">
            {labels.field(change.field)}
          </Typography>
          <Badge>{KIND_LABEL[change.kind]}</Badge>
          {change.shared && <Badge>Shared by all locales</Badge>}
        </Flex>
        <FieldBody change={change} labels={labels} />
      </Box>
    ))}
  </Flex>
);
