import { TabStack } from '@/components/tab-stack';

// A deep link to a work keeps the feed beneath it, so Back always has somewhere to go.
export const unstable_settings = { anchor: 'index' };

/** The Home tab: the feed, then the writers' pages and works opened from it. */
export default function HomeLayout() {
  return <TabStack />;
}
