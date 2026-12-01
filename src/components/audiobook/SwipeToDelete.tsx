import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme';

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
  const { colors, dimensions, radius } = useTheme();

  return (
    <Swipeable
      friction={2}
      rightThreshold={dimensions.swipeAction / 2}
      overshootRight={false}
      // Opaque, so the action stays hidden behind the row until it is swiped.
      childrenContainerStyle={{ backgroundColor: colors.background }}
      renderRightActions={(_progress, _translation, row) => (
        <Pressable
          onPress={async () => {
            const deleted = await onDelete();
            if (!deleted) row.close();
          }}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${label}`}
          style={{ width: dimensions.swipeAction, alignItems: 'center', justifyContent: 'center' }}>
          {({ pressed }) => (
            <View
              style={{
                width: dimensions.roundButton,
                height: dimensions.roundButton,
                borderRadius: radius.pill,
                backgroundColor: colors.accent,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.8 : 1,
              }}>
              <Icon name="trash" size={dimensions.icon.sm} color="textOnAccent" />
            </View>
          )}
        </Pressable>
      )}>
      {children}
    </Swipeable>
  );
}
