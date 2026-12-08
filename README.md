<img src="https://raw.githubusercontent.com/KABILA-Anas/strapi-plugin-review-changes/main/docs/logo.png" width="80" height="80" alt="" />

# Strapi Review Changes

See what changed between the draft and the published version of a Strapi 5 entry, before you publish.

![The Changes since last publish panel next to the Publish button](https://raw.githubusercontent.com/KABILA-Anas/strapi-plugin-review-changes/main/docs/edit-view.png)

## What it adds

- A **Changes since last publish** panel in the edit view of a modified entry: how many fields changed,
  which ones, and a **Review changes** button that opens the full comparison.
- A **Review changes** action in the edit view's actions menu.

The comparison shows every changed field: words added and removed in text and Blocks, old and new
values, relations and media added or removed (with image thumbnails).

![The Review changes window: difficulty, prep time, description, categories, cover and gallery changes](https://raw.githubusercontent.com/KABILA-Anas/strapi-plugin-review-changes/main/docs/modal.png)

Repeatable components and dynamic zones are compared item by item, so a removed, edited, added or
reordered item is shown as such:

![A repeatable component with one item changed, one removed and one added](https://raw.githubusercontent.com/KABILA-Anas/strapi-plugin-review-changes/main/docs/card-specs.png)

![A dynamic zone with one block moved to the top and one edited](https://raw.githubusercontent.com/KABILA-Anas/strapi-plugin-review-changes/main/docs/card-sections.png)

## Requirements

- Strapi 5, any version from 5.0.0 to the latest (checked on 5.0.0 and 5.65.0)
- Draft & Publish turned on for the content type (collection types and single types, localized or not)

## Install

```bash
npm install strapi-plugin-review-changes
```

```ts
// config/plugins.ts
export default {
  'review-changes': { enabled: true },
};
```

Rebuild the admin panel, then give access to the roles that need it: **Settings › Roles › (role) ›
Plugins › Review Changes**. Super Admins have it already.

## Permissions

Every read goes through the Content Manager permissions of the logged-in user. Both versions are
sanitized with the user's permissions before they are compared, so fields the user cannot read never
show up in the comparison.

- Roles without the plugin permission see nothing, and the plugin sends no request for them.
- Locales a role cannot read cannot be compared.
- Related entries follow the Content Manager's rules: their name is shown only if the role may read it
  on the related content type (and, with conditions such as "is creator", only for entries the role
  may read). Otherwise they appear by id.

## How it compares

- Entries Strapi shows as _Published_ are compared too. Publishing another locale syncs the shared
  fields into this locale's published version, and Strapi then shows it as published even when its
  draft still has unpublished changes.
- System fields (`id`, `documentId`, dates, `createdBy`, `updatedBy`, `locale`) are ignored.
- Empty text, `null` and empty lists count as the same empty value.
- Relations are compared by `documentId`, media by file id. A draft-only rename of a related entry is not
  reported as a change.
- Component ids are ignored: Strapi gives published components new ids on every publish. Items of
  repeatable components and dynamic zones are matched by content instead: identical items in the same
  order are unchanged, identical items elsewhere are _moved_, and the remaining items of the same
  component are paired by similarity and shown as _changed_, with what changed inside them.
- Text, rich text (Markdown) and Blocks show a word-level diff. Blocks are compared as plain text, one
  paragraph per block.
- Relation and media lists show what was added and removed, and whether the order changed.
- Images show Strapi's generated thumbnail (or the original for small images); other files, and images
  that cannot be loaded, show their file type instead.
- Fields with localization turned off are marked _shared by all locales_.

## Issues and questions

Found a bug or a field type that isn't compared well? Have an idea?
[Open an issue on GitHub](https://github.com/KABILA-Anas/strapi-plugin-review-changes/issues) and
include:

- your Strapi version and the plugin version (`npm ls @strapi/strapi strapi-plugin-review-changes`)
- the field types involved (for example a repeatable component inside a dynamic zone)
- what you expected and what the plugin showed, with a screenshot if you can

For a security problem, please don't open a public issue: use
[private vulnerability reporting](https://github.com/KABILA-Anas/strapi-plugin-review-changes/security/advisories/new)
instead.

## Development

```bash
npm install
npm run watch:link   # then follow the printed steps to link it into a Strapi app
npm test
npm run test:ts:front && npm run test:ts:back
npm run build && npm run verify
```

To test in a Strapi app, use `watch:link` or install a packed tarball (`npm pack`, then
`npm install ./strapi-plugin-review-changes-x.y.z.tgz` in the app). Do not point `resolve` in
`config/plugins.ts` at this folder: the admin build then picks up this folder's own copy of
`@strapi/strapi`, and on a different Strapi version the edit view crashes.

## License

MIT
