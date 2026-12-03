export type Attribute = { type: string; [key: string]: any };
export type Attributes = Record<string, Attribute>;

export interface SchemaContext {
  /** Attributes of a component, by its uid (e.g. "shared.seo"). */
  getComponentAttributes: (uid: string) => Attributes | undefined;
}

/** System fields: they always differ between the draft and the published row, or say nothing. */
export const IGNORED_FIELDS = new Set([
  'id',
  'documentId',
  'createdAt',
  'updatedAt',
  'publishedAt',
  'createdBy',
  'updatedBy',
  'locale',
  'localizations',
]);

const MORPH_RELATIONS = new Set(['morphToOne', 'morphToMany', 'morphOne', 'morphMany']);

export const isMorphRelation = (attribute: Attribute) =>
  attribute.type === 'relation' && MORPH_RELATIONS.has(attribute.relation);

/** Fields the plugin compares. Passwords never leave the server, admin users are system data. */
export const isComparable = (name: string, attribute: Attribute) =>
  !IGNORED_FIELDS.has(name) &&
  attribute.type !== 'password' &&
  !(attribute.type === 'relation' && attribute.target === 'admin::user');

export const isSharedField = (attribute: Attribute) =>
  attribute.pluginOptions?.i18n?.localized === false;
