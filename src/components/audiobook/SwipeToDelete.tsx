import { Trash2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Box } from '@/components/ui/box';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { layout } from '@/constants/layout';
import { useThemeColor } from '@/hooks/useThemeColor';

type SwipeToDeleteProps = {
  children: ReactNode;
  /** What is being deleted, read by screen readers. */
  label: string;
  /**
   * Called when the revealed Delete action is pressed. Resolve to `false`
   * when the deletion was cancelled, so the row slides back.
   */
  onDelete: () => Promise<boolean>;
};

/** Wraps a list row: swiping it to the left reveals a round coral Delete button. */
export function SwipeToDelete({ children, label, onDelete }: SwipeToDeleteProps) {
  const background = useThemeColor('background');
  return (
    <Swipeable
      friction={2}
      rightThreshold={layout.swipeAction / 2}
      overshootRight={false}
      // Opaque, so the action stays hidden behind the row until it is swiped.
      childrenContainerStyle={{ backgroundColor: background }}
      renderRightActions={(_progress, _translation, row) => (
        <Pressable
          onPress={async () => {
            const deleted = await onDelete();
            if (!deleted) row.close();
          }}
          accessibilityLabel={`Delete ${label}`}
          className="items-center justify-center"
          style={{ width: layout.swipeAction }}>
          <Box className="h-12 w-12 items-center justify-center rounded-full bg-brand">
            <Icon as={Trash2} size="lg" className="text-brand-foreground" />
          </Box>
        </Pressable>
      )}>
      {children}
    </Swipeable>
  );
}
