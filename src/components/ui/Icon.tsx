import type { LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/hooks/useTheme';
import { sizes, type ColorName } from '@/theme/tokens';

export type IconProps = {
  /** A lucide icon, imported on its own: `import Play from 'lucide-react-native/icons/play'`. */
  as: LucideIcon;
  size?: number;
  color?: ColorName;
  /** Filled shape. Only for play, pause and the streak flame (DESIGN.md). */
  filled?: boolean;
};

/** A rounded line icon in the DESIGN.md style: 24px, 2.2px stroke, a colour token. */
export const Icon = ({ as: Glyph, size = sizes.icon, color = 'ink', filled = false }: IconProps) => {
  const { colors } = useTheme();
  return <Glyph size={size} color={colors[color]} strokeWidth={sizes.iconStroke} fill={filled ? colors[color] : 'none'} />;
};
