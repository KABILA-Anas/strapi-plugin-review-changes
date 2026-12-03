import type { Core } from '@strapi/strapi';
import { contentTypes as contentTypeUtils, errors } from '@strapi/utils';
import type { ChangesResponse } from '../types';
import type { Attributes } from '../utils/attributes';
import { diffDocument, LABEL_KEY } from '../utils/diff';
import { buildPopulate } from '../utils/populate';
import { forEachRelation } from '../utils/relations';

// Permission conditions such as "is creator" need createdBy on the entry we check.
const PERMISSION_POPULATE = { createdBy: { fields: ['id'] } };

type AnyRow = Record<string, any>;

type PermissionChecker = {
  can: { read: (entity?: AnyRow | null, field?: string) => boolean };
  cannot: { read: (entity?: AnyRow | null, field?: string) => boolean };
  sanitizeOutput: (data: AnyRow) => Promise<AnyRow>;
  sanitizedQuery?: { read: (query: AnyRow) => Promise<AnyRow> };
};

export interface GetChangesParams {
  uid: unknown;
  documentId: unknown;
  locale?: unknown;
}

const reviewService = ({ strapi }: { strapi: Core.Strapi }) => {
  const createChecker = (userAbility: unknown, uid: string): PermissionChecker =>
    strapi
      .plugin('content-manager')
      .service('permission-checker')
      .create({ userAbility, model: uid });

  const getComponentAttributes = (uid: string) =>
    (strapi.components[uid as keyof typeof strapi.components] as any)?.attributes as
      Attributes | undefined;

  const mainFields = new Map<string, string | null>();
  const getMainField = async (uid: string): Promise<string | null> => {
    if (mainFields.has(uid)) return mainFields.get(uid)!;
    let mainField: string | null = null;
    try {
      const contentType = strapi.contentTypes[uid as keyof typeof strapi.contentTypes] as any;
      const configuration = await strapi
        .plugin('content-manager')
        .service('content-types')
        .findConfiguration(contentType);
      const candidate = configuration?.settings?.mainField;
      if (typeof candidate === 'string' && contentType?.attributes?.[candidate]) {
        mainField = candidate;
      }
    } catch {
      // The label is a nice-to-have: relations still compare by documentId.
    }
    mainFields.set(uid, mainField);
    return mainField;
  };

  /** Main fields of every relation target reachable from the content type, loaded once. */
  const loadMainFields = async (attributes: Attributes, seen = new Set<string>()) => {
    for (const attribute of Object.values(attributes)) {
      if (attribute.type === 'relation' && attribute.target) {
        await getMainField(attribute.target);
      }
      const nested: string[] =
        attribute.type === 'component'
          ? [attribute.component]
          : attribute.type === 'dynamiczone'
            ? (attribute.components ?? [])
            : [];
      for (const componentUid of nested) {
        if (seen.has(componentUid)) continue;
        seen.add(componentUid);
        const componentAttributes = getComponentAttributes(componentUid);
        if (componentAttributes) await loadMainFields(componentAttributes, seen);
      }
    }
  };

  /**
   * Field shown as the label of related entries, following the Content Manager's rule: the main
   * field only if the user may read it on the related content type, otherwise none (documentId).
   */
  const getLabelField = (userAbility: unknown, targetUid: string): string | null => {
    const mainField = mainFields.get(targetUid);
    if (!mainField || mainField === 'documentId') return null;
    try {
      return createChecker(userAbility, targetUid).can.read(null, mainField) ? mainField : null;
    } catch {
      return null;
    }
  };

  /**
   * Like the Content Manager, related entries the user may not read (permission conditions such
   * as "is creator") stay listed, but only by documentId: their label is removed.
   */
  const hideForbiddenLabels = async (
    userAbility: unknown,
    attributes: Attributes,
    documents: AnyRow[],
    labelFields: Map<string, string | null>,
  ) => {
    const byTarget = new Map<string, AnyRow[]>();
    for (const document of documents) {
      forEachRelation(attributes, document, { getComponentAttributes }, (target, entry) => {
        if (!labelFields.get(target)) return;
        byTarget.set(target, [...(byTarget.get(target) ?? []), entry]);
      });
    }

    for (const [target, entries] of byTarget) {
      const labelField = labelFields.get(target)!;
      const checker = createChecker(userAbility, target);
      const permissionQuery = await checker.sanitizedQuery?.read({});
      const filters = permissionQuery?.filters;
      if (!filters || Object.keys(filters).length === 0) continue;

      const ids = Array.from(new Set(entries.map((entry) => entry.id).filter(Boolean)));
      const { where } = (strapi as any)
        .get('query-params')
        .transform(target, { filters: { $and: [filters, { id: { $in: ids } }] } });
      const allowed: AnyRow[] = await strapi.db
        .query(target as any)
        .findMany({ where, select: ['id'] });
      const allowedIds = new Set(allowed.map((row) => row.id));
      for (const entry of entries) {
        if (!allowedIds.has(entry.id)) delete entry[labelField];
      }
    }
  };

  return {
    async getChanges(userAbility: unknown, params: GetChangesParams): Promise<ChangesResponse> {
      const { uid, documentId, locale } = params;
      if (typeof uid !== 'string' || typeof documentId !== 'string') {
        throw new errors.ValidationError('uid and documentId are required');
      }

      const contentType = strapi.contentTypes[uid as keyof typeof strapi.contentTypes] as any;
      if (!contentType || !contentTypeUtils.hasDraftAndPublish(contentType)) {
        throw new errors.NotFoundError(`${uid} does not use Draft & Publish`);
      }

      const checker = createChecker(userAbility, uid);
      if (checker.cannot.read()) throw new errors.ForbiddenError();

      const attributes = contentType.attributes as Attributes;
      await loadMainFields(attributes);

      const labelFields = new Map<string, string | null>();
      const labelFieldOf = (target: string) => {
        if (!labelFields.has(target)) labelFields.set(target, getLabelField(userAbility, target));
        return labelFields.get(target)!;
      };

      const truncated: string[] = [];
      const populate = buildPopulate(
        attributes,
        {
          getComponentAttributes,
          relationFields: (target) => {
            const labelField = labelFieldOf(target);
            return labelField ? ['documentId', labelField] : ['documentId'];
          },
        },
        truncated,
      );

      const query = {
        documentId,
        ...(typeof locale === 'string' && locale ? { locale } : {}),
        populate: { ...populate, ...PERMISSION_POPULATE },
      };
      const documents = strapi.documents(uid as any) as any;
      const [draft, published] = await Promise.all([
        documents.findOne({ ...query, status: 'draft' }),
        documents.findOne({ ...query, status: 'published' }),
      ]);

      if (!draft) throw new errors.NotFoundError('Document not found');
      if (checker.cannot.read(draft)) throw new errors.ForbiddenError();
      if (!published) return { status: 'draft', changes: [], truncated };

      const [safeDraft, safePublished] = await Promise.all([
        checker.sanitizeOutput(draft),
        checker.sanitizeOutput(published),
      ]);
      await hideForbiddenLabels(userAbility, attributes, [safeDraft, safePublished], labelFields);
      // Say explicitly which value is the label, so no other field is ever shown in its place.
      for (const document of [safeDraft, safePublished]) {
        forEachRelation(attributes, document, { getComponentAttributes }, (target, entry) => {
          const labelField = labelFields.get(target);
          entry[LABEL_KEY] = labelField && labelField in entry ? entry[labelField] : null;
        });
      }

      const changes = diffDocument(attributes, safeDraft, safePublished, {
        getComponentAttributes,
      });

      return { status: changes.length > 0 ? 'modified' : 'published', changes, truncated };
    },
  };
};

export default reviewService;
