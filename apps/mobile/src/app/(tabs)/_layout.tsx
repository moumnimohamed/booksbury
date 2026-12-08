import { Redirect } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import House from 'lucide-react-native/icons/house';
import LibraryBig from 'lucide-react-native/icons/library-big';
import Search from 'lucide-react-native/icons/search';
import User from 'lucide-react-native/icons/user';
import { useTranslation } from 'react-i18next';

import { TabBar, TabBarItem } from '@/components/navigation/TabBar';
import { MiniPlayer, MiniPlayerAccessory } from '@/components/player/MiniPlayer';
import { usesLiquidGlass } from '@/constants/glass';
import { useTheme } from '@/hooks/useTheme';
import { usePlayerStore } from '@/store/playerStore';
import { useSettingsStore } from '@/store/settingsStore';

/** System tab bar of iOS 26: Liquid Glass, shrinks while scrolling down, the mini player in its accessory. */
const NativeGlassTabs = () => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const hasBook = usePlayerStore((state) => state.bookId !== null);

  return (
    // Yellow fails as an icon colour on a light bar, so the tint is `sun-text`: ink in light, yellow in dark.
    <NativeTabs tintColor={colors.sunText} minimizeBehavior="onScrollDown">
      {hasBook && (
        <NativeTabs.BottomAccessory>
          <MiniPlayerAccessory />
        </NativeTabs.BottomAccessory>
      )}
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
        <NativeTabs.Trigger.Label>{t('tabs.home')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search">
        <NativeTabs.Trigger.Icon sf="magnifyingglass" />
        <NativeTabs.Trigger.Label>{t('tabs.search')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="library">
        <NativeTabs.Trigger.Icon sf={{ default: 'books.vertical', selected: 'books.vertical.fill' }} />
        <NativeTabs.Trigger.Label>{t('tabs.library')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} />
        <NativeTabs.Trigger.Label>{t('tabs.profile')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
};

/** The Dunkey glass tab bar, with the mini player floating above it. */
const DunkeyTabs = () => {
  const { t } = useTranslation();
  return (
    <Tabs>
      <TabSlot />
      <MiniPlayer />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="home" href="/" asChild>
            <TabBarItem icon={House} label={t('tabs.home')} />
          </TabTrigger>
          <TabTrigger name="search" href="/search" asChild>
            <TabBarItem icon={Search} label={t('tabs.search')} />
          </TabTrigger>
          <TabTrigger name="library" href="/library" asChild>
            <TabBarItem icon={LibraryBig} label={t('tabs.library')} />
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabBarItem icon={User} label={t('tabs.profile')} />
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
};

/**
 * The four tabs. iOS 26 and later keep Apple's Liquid Glass tab bar.
 * Android and older iOS get the floating Dunkey glass bar.
 */
const TabsLayout = () => {
  const hasOnboarded = useSettingsStore((state) => state.onboarded);
  if (!hasOnboarded) return <Redirect href="/onboarding" />;
  return usesLiquidGlass ? <NativeGlassTabs /> : <DunkeyTabs />;
};

export default TabsLayout;
