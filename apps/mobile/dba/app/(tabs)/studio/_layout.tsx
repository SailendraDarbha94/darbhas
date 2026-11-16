import { TabStack } from '@/components/tab-stack';

// Deep links into the studio keep the overview beneath them, so Back always has somewhere to go.
export const unstable_settings = { anchor: 'index' };

/**
 * The studio is a stack inside the Studio tab: sign-in or the overview at its
 * root, then works, the editor, My Site and the admin-only screens.
 */
export default function StudioLayout() {
  return <TabStack />;
}
