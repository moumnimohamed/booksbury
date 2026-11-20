import { Image } from 'expo-image';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme';

type CoverProps = {
  uri: string | null;
  width?: DimensionValue;
  height?: DimensionValue;
  aspectRatio?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

/** Book artwork. The image is data (a video thumbnail), so it stays dynamic. */
export function Cover({ uri, width = '100%', height, aspectRatio, borderRadius, style }: CoverProps) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={[
        {
          width,
          height,
          aspectRatio,
          borderRadius: borderRadius ?? radius.sm,
          backgroundColor: colors.imagePlaceholder,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={150}
          accessible={false}
        />
      ) : (
        <Icon name="book" color="textSecondary" />
      )}
    </View>
  );
}
