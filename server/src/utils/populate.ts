import { isComparable, isMorphRelation, type Attributes, type SchemaContext } from './attributes';

export const MAX_DEPTH = 5;

// `formats` holds the resized versions Strapi generates for images (thumbnail, small…).
export const MEDIA_FIELDS = ['id', 'name', 'url', 'mime', 'formats'];

export interface PopulateContext extends SchemaContext {
  /** Fields to load on a relation target: documentId plus its main field. */
  relationFields: (targetUid: string) => string[];
  maxDepth?: number;
}

type Populate = Record<string, unknown>;

/**
 * Builds the populate tree the diff needs from the schema: components and dynamic zones in full
 * (down to `maxDepth`), relations and media with only the fields that identify them.
 *
 * Fields deeper than `maxDepth` are not loaded; their paths are pushed to `truncated`.
 */
export const buildPopulate = (
  attributes: Attributes,
  context: PopulateContext,
  truncated: string[] = [],
  path = '',
  depth = 0,
): Populate => {
  const maxDepth = context.maxDepth ?? MAX_DEPTH;
  const populate: Populate = {};

  const nested = (componentUid: string, nestedPath: string): Populate | true => {
    const componentAttributes = context.getComponentAttributes(componentUid);
    if (!componentAttributes) return true;
    const inner = buildPopulate(componentAttributes, context, truncated, nestedPath, depth + 1);
    return Object.keys(inner).length > 0 ? { populate: inner } : true;
  };

  for (const [name, attribute] of Object.entries(attributes)) {
    if (!isComparable(name, attribute)) continue;
    const fieldPath = path ? `${path}.${name}` : name;

    switch (attribute.type) {
      case 'relation':
        populate[name] = isMorphRelation(attribute)
          ? true
          : { fields: context.relationFields(attribute.target) };
        break;

      case 'media':
        populate[name] = { fields: MEDIA_FIELDS };
        break;

      case 'component':
        if (depth >= maxDepth) {
          truncated.push(fieldPath);
          break;
        }
        populate[name] = nested(attribute.component, fieldPath);
        break;

      case 'dynamiczone': {
        if (depth >= maxDepth) {
          truncated.push(fieldPath);
          break;
        }
        const on: Populate = {};
        for (const componentUid of attribute.components ?? []) {
          on[componentUid] = nested(componentUid, `${fieldPath}[${componentUid}]`);
        }
        populate[name] = { on };
        break;
      }

      default:
        break;
    }
  }

  return populate;
};
