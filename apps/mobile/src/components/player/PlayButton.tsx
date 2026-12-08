import Pause from 'lucide-react-native/icons/pause';
import Play from 'lucide-react-native/icons/play';
import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/ui/Icon';
import { Spinner } from '@/components/ui/Spinner';
import { Tap } from '@/components/ui/Tap';
import { useAudience } from '@/hooks/useAudience';
import type { ColorName } from '@/theme/tokens';

type PlayButtonVariant = 'primary' | 'ink' | 'plain';

const COLORS: Record<PlayButtonVariant, { fill: ColorName; pressed: ColorName; icon: ColorName }> = {
  primary: { fill: 'sun400', pressed: 'accentStrong', icon: 'onSun' },
  ink: { fill: 'ink', pressed: 'inkMuted', icon: 'onInk' },
  plain: { fill: 'transparent', pressed: 'surface200', icon: 'ink' },
};

type PlayButtonProps = {
  isPlaying: boolean;
  isBuffering: boolean;
  onPress: () => void;
  /** `primary` is the yellow button of the audio player, the one yellow of its screen. */
  variant?: PlayButtonVariant;
  /** Diameter. Follows the mascot dial (48px, 56px for kids) when left out. */
  size?: number;
  disabled?: boolean;
};

/**
 * Play or pause, with a spinner while the audio buffers. A loading
 * `IconButton` ignores presses. This one stays pressable, so a slow stream
 * can still be paused before it starts.
 */
export const PlayButton = ({ isPlaying, isBuffering, onPress, variant = 'primary', size, disabled = false }: PlayButtonProps) => {
  const { t } = useTranslation();
  const { touch } = useAudience();
  const palette = COLORS[variant];
  const diameter = size ?? touch;

  return (
    <Tap
      center
      bg={palette.fill}
      pressedBg={palette.pressed}
      radius="pill"
      onPress={onPress}
      disabled={disabled}
      hitSlop={Math.max(0, (touch - diameter) / 2)}
      accessibilityLabel={isPlaying ? t('player.pause') : t('player.play')}
      accessibilityState={{ busy: isBuffering, disabled }}
      style={{ width: diameter, height: diameter }}>
      {isBuffering ? <Spinner color={palette.icon} /> : <Icon as={isPlaying ? Pause : Play} size={Math.round(diameter * 0.46)} color={palette.icon} filled />}
    </Tap>
  );
};
