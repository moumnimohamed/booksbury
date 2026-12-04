import Animated, { ZoomIn } from 'react-native-reanimated';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/store/authStore';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

const DUNKEY_SIZE = 150;

type AccountPageProps = OnboardingPageProps & {
  /** Moves the pager on, once the learner signed in. */
  onSignedIn: () => void;
};

/**
 * The account page of the onboarding: create one or log in, or simply swipe
 * on. After signing in, the pager moves to the genres by itself.
 */
export const AccountPage = ({ isActive, index, progress, onSignedIn }: AccountPageProps) => {
  const user = useAuthStore((state) => state.user);
  const openSignInSheet = useAuthStore((state) => state.openSignInSheet);

  const handleOpenAccount = (): void => openSignInSheet('Create an account or log in to keep your flashcards.', onSignedIn);

  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title="Keep your cards safe"
      subtitle="An account keeps your flashcards on every phone and in Chrome. You need it to listen and to make cards."
      picture={
        <Animated.View key={isActive ? 'in' : 'out'} entering={isActive ? ZoomIn.springify() : undefined}>
          <Dunkey mood="happy" size={DUNKEY_SIZE} />
        </Animated.View>
      }>
      <Box flex justify="end" gap={2}>
        {user ? (
          <Text variant="label" color="inkMuted" align="center">
            {`Signed in as ${user.name ?? user.email ?? 'you'}`}
          </Text>
        ) : (
          <>
            {/* Ink, not yellow: the yellow is the arrow that moves on. */}
            <Button variant="ink" full label="Create an account or log in" onPress={handleOpenAccount} />
            <Text variant="caption" color="inkSubtle" align="center">
              Or swipe on and do it later.
            </Text>
          </>
        )}
      </Box>
    </IntroPageLayout>
  );
};
