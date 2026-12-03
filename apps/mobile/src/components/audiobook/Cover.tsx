import { Image } from 'expo-image';
import BookOpen from 'lucide-react-native/icons/book-open';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/hooks/useTheme';
import { radius as radii, type Radius } from '@/theme/tokens';

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  dim: { backgroundColor: 'rgba(0, 0, 0, 0.25)' },
});

/** Blur of the copy behind a whole thumbnail. */
const BACKDROP_BLUR = 24;

type CoverProps = {
  uri: string | null;
  width?: DimensionValue;
  height?: DimensionValue;
  aspectRatio?: number;
  /** `radius-md` by default, as DESIGN.md asks for book covers. */
  radius?: Radius;
  /**
   * `crop` (default) fills the box and cuts what overflows: right for
   * generated covers and photos, which have the box's shape. `blur` shows the
   * whole image over a blurred copy of itself: right for wide video
   * thumbnails in a tall book cover, which cropping would mostly cut off.
   */
  fill?: 'crop' | 'blur';
  style?: StyleProp<ViewStyle>;
};

/**
 * Artwork from a URL (a generated cover, a video thumbnail or a flashcard
 * photo), with a book icon while there is none. Decorative: the title is
 * always written next to it, so screen readers skip it.
 */
export const Cover = ({ uri, width = '100%', height, aspectRatio, radius = 'md', fill = 'crop', style }: CoverProps) => {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.box, { width, height, aspectRatio, borderRadius: radii[radius], backgroundColor: colors.surface200 }, style]}>
      {!uri && <Icon as={BookOpen} color="inkSubtle" />}
      {!!uri && fill === 'crop' && <Image source={{ uri }} contentFit="cover" style={styles.fill} />}
      {!!uri && fill === 'blur' && (
        <>
          <Image source={{ uri }} contentFit="cover" blurRadius={BACKDROP_BLUR} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, styles.dim]} />
          <Image source={{ uri }} contentFit="contain" style={styles.fill} />
        </>
      )}
    </View>
  );
};
