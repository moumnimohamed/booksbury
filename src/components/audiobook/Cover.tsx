import { BookOpen } from 'lucide-react-native';
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native';

import { Box } from '@/components/ui/box';
import { Icon } from '@/components/ui/icon';
import { Image } from '@/components/ui/image';

type CoverProps = {
  uri: string | null;
  width?: DimensionValue;
  height?: DimensionValue;
  aspectRatio?: number;
  /** Tailwind radius class, `rounded-lg` by default. */
  rounded?: string;
  style?: StyleProp<ViewStyle>;
};

/** Book artwork from a URL (a video thumbnail or a flashcard photo), with a book icon while there is none. */
export function Cover({ uri, width = '100%', height, aspectRatio, rounded = 'rounded-lg', style }: CoverProps) {
  return (
    <Box className={`items-center justify-center overflow-hidden bg-muted ${rounded}`} style={[{ width, height, aspectRatio }, style]}>
      {uri ? (
        <Image source={{ uri }} alt="" className="h-full w-full" resizeMode="cover" />
      ) : (
        <Icon as={BookOpen} size="xl" className="text-muted-foreground" />
      )}
    </Box>
  );
}
