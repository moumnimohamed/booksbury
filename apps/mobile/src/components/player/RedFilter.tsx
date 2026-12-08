import { StyleSheet, View } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';
import { redFilter } from '@/theme/tokens';

const styles = StyleSheet.create({
  // `multiply` keeps only the red part of what is under it, like the phone's own colour filter: black stays black, light turns red.
  filter: { ...StyleSheet.absoluteFill, backgroundColor: redFilter, mixBlendMode: 'multiply' },
});

/**
 * The night reading filter of the reader's text settings: a red layer over
 * everything drawn before it in its parent. Put it last. It lets touches
 * through. Sheets and the phone's status bar are drawn elsewhere, so they
 * keep their colours.
 */
export const RedFilter = () => {
  const isRedFilterOn = useSettingsStore((state) => state.reader.isRedFilterOn);
  if (!isRedFilterOn) return null;
  return <View pointerEvents="none" style={styles.filter} />;
};
