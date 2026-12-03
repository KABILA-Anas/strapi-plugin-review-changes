import { ReviewAction } from './components/ReviewAction';
import { ReviewPanel } from './components/ReviewPanel';
import { PLUGIN_ID } from './pluginId';

export default {
  register(app: any) {
    app.registerPlugin({ id: PLUGIN_ID, name: PLUGIN_ID });
  },

  bootstrap(app: any) {
    const contentManager = app.getPlugin('content-manager');
    contentManager.apis.addEditViewSidePanel([ReviewPanel]);
    contentManager.apis.addDocumentAction((actions: any[]) => [...actions, ReviewAction]);
  },
};
