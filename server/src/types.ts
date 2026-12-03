// Shared between the server and the admin panel.

export type ChangeKind = 'added' | 'removed' | 'changed';

export interface FieldChange {
  /** Attribute name on the content type. */
  field: string;
  /** Strapi attribute type (string, relation, component, dynamiczone…). */
  type: string;
  /** added: empty when published, filled in the draft. removed: the opposite. */
  kind: ChangeKind;
  /** Normalised published value. */
  before: unknown;
  /** Normalised draft value. */
  after: unknown;
  /** Field with localization turned off: one value for every locale. */
  shared?: boolean;
  /** Component uid, for component fields. */
  component?: string;
  /** Single component: what changed inside it (every field, when the component was added or removed). */
  fields?: FieldChange[];
  /** Repeatable component or dynamic zone: items matched between the two versions, in draft order. */
  items?: ItemChange[];
}

export type ItemKind = 'unchanged' | 'added' | 'removed' | 'changed' | 'moved';

export interface ItemChange {
  kind: ItemKind;
  /** Component uid (always set for dynamic zones, set for repeatable components too). */
  component?: string;
  /** Position in the published list (0-based). Missing for added items. */
  beforeIndex?: number;
  /** Position in the draft list (0-based). Missing for removed items. */
  afterIndex?: number;
  /** What changed inside the item; for added or removed items, every filled field. */
  fields?: FieldChange[];
}

export type ReviewStatus = 'draft' | 'published' | 'modified';

export interface ChangesResponse {
  /**
   * draft: never published, nothing to compare.
   * published: draft and published are identical.
   * modified: see `changes`.
   */
  status: ReviewStatus;
  changes: FieldChange[];
  /** Fields left out because they are nested deeper than the plugin loads. */
  truncated: string[];
}
