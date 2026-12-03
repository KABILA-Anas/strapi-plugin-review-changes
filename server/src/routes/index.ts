import { READ_ACTION } from '../pluginId';

// The plugin permission decides who sees the review. What they see inside it is then limited by
// their Content Manager permissions (content type, locale, fields, conditions).
const policies = [
  'admin::isAuthenticatedAdmin',
  { name: 'admin::hasPermissions', config: { actions: [READ_ACTION] } },
];

export default {
  admin: {
    type: 'admin',
    routes: [{ method: 'GET', path: '/changes', handler: 'review.changes', config: { policies } }],
  },
};
