import { TabStack } from '@/components/tab-stack';

// A deep link to a writer keeps the gallery beneath it, so Back always has somewhere to go.
export const unstable_settings = { anchor: 'index' };

/** The Writers tab: the gallery, then each writer's page and their works. */
export default function WritersLayout() {
  return <TabStack />;
}
