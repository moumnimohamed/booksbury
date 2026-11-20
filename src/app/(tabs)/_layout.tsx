import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';

import { TabBar, TabBarItem } from '@/components/navigation/TabBar';
import { MiniPlayer } from '@/components/player/MiniPlayer';

/** The four tabs of the Figma tab bar, with the mini player docked above it. */
export default function TabsLayout() {
  return (
    <Tabs>
      <TabSlot />
      <MiniPlayer />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="home" href="/" asChild>
            <TabBarItem icon="home" activeIcon="home-active" label="Home" />
          </TabTrigger>
          <TabTrigger name="explore" href="/explore" asChild>
            <TabBarItem icon="more" activeIcon="more-active" label="Explore" />
          </TabTrigger>
          <TabTrigger name="library" href="/library" asChild>
            <TabBarItem icon="save" label="Library" />
          </TabTrigger>
          <TabTrigger name="settings" href="/settings" asChild>
            <TabBarItem icon="profile" label="Settings" />
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}
