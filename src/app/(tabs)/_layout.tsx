import { Redirect } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { Bookmark, LayoutGrid, Search, User } from 'lucide-react-native';

import { TabBar, TabBarItem } from '@/components/navigation/TabBar';
import { MiniPlayer } from '@/components/player/MiniPlayer';
import { useSettingsStore } from '@/store/settingsStore';

/** The four tabs of the Figma kit, with the mini player floating above the tab bar. */
export default function TabsLayout() {
  const onboarded = useSettingsStore((state) => state.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs>
      <TabSlot />
      <MiniPlayer />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="home" href="/" asChild>
            <TabBarItem icon={LayoutGrid} label="Home" />
          </TabTrigger>
          <TabTrigger name="search" href="/search" asChild>
            <TabBarItem icon={Search} label="Search" />
          </TabTrigger>
          <TabTrigger name="library" href="/library" asChild>
            <TabBarItem icon={Bookmark} label="Library" />
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabBarItem icon={User} label="Profile" />
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}
