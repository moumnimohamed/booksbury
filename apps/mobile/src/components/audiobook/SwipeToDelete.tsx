import Trash2 from 'lucide-react-native/icons/trash-2';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Box } from '@/components/ui/Box';
import { Icon } from '@/components/ui/Icon';
import { Tap } from '@/components/ui/Tap';
import { layout } from '@/constants/layout';
import { useAudience } from '@/hooks/useAudience';
import { useTheme } from '@/hooks/useTheme';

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

/** Wraps a list row: swiping it to the left reveals a round Delete button in the danger colour. */
export const SwipeToDelete = ({ children, label, onDelete }: SwipeToDeleteProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { touch } = useAudience();

  return (
    <Swipeable
      friction={2}
      rightThreshold={layout.swipeAction / 2}
      overshootRight={false}
      // Opaque, so the action stays hidden behind the row until it is swiped.
      childrenContainerStyle={{ backgroundColor: colors.surface0 }}
      renderRightActions={(_progress, _translation, row) => (
        <Tap
          onPress={async () => {
            const isDeleted = await onDelete();
            if (!isDeleted) row.close();
          }}
          accessibilityLabel={t('ui.deleteItem', { label })}
          center
          style={{ width: layout.swipeAction }}>
          <Box center bg="danger" radius="pill" style={{ width: touch, height: touch }}>
            <Icon as={Trash2} color="surface0" />
          </Box>
        </Tap>
      )}>
      {children}
    </Swipeable>
  );
};
