import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import Lock from 'lucide-react-native/icons/lock';
import Mail from 'lucide-react-native/icons/mail';
import UserRound from 'lucide-react-native/icons/user-round';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { toast } from 'sonner-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { currentLearnerName } from '@/hooks/useLearnerName';
import { isGoogleSignInAvailable, logInWithEmail, signInWithGoogle, signUpWithEmail } from '@/services/appwrite/authService';
import { useAuthStore } from '@/store/authStore';
import { space } from '@/theme/tokens';
import { MAX_NAME_LENGTH, MIN_PASSWORD_LENGTH, validateAccountForm, type AccountFormError, type AccountMode } from '@/utils/accountForm';
import { errorMessage } from '@/utils/errors';

const styles = StyleSheet.create({
  content: { gap: space[4], paddingBottom: space[4] },
  stretch: { alignSelf: 'stretch' },
});

const DUNKEY_SIZE = 72;

const MODES: readonly { key: AccountMode; label: string }[] = [
  { key: 'sign-up', label: 'Create account' },
  { key: 'log-in', label: 'Log in' },
];

/**
 * The sign-in sheet, opened by `requireAccount` when an action needs an
 * account (playing a book, adding a card, selecting text), from the
 * onboarding and from Profile. Email and password for now. Google shows up
 * once its client id is in the build. After signing in, the action the
 * learner started goes on by itself. Mounted once, at the root.
 */
export const SignInSheet = () => {
  const isOpen = useAuthStore((state) => state.isSignInSheetOpen);
  const reason = useAuthStore((state) => state.signInReason);
  const closeSignInSheet = useAuthStore((state) => state.closeSignInSheet);
  const [accountMode, setAccountMode] = useState<AccountMode>('sign-up');
  const [learnerName, setLearnerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [formError, setFormError] = useState<AccountFormError | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const isSignUp = accountMode === 'sign-up';
  const isBusy = isSubmitting || isGoogleSigningIn;

  const handleClose = (): void => {
    setPassword('');
    setFormError(null);
    closeSignInSheet();
  };

  /** Closes the sheet, greets the learner and carries on with what they started. */
  const finishSignIn = (): void => {
    const { pendingAction } = useAuthStore.getState();
    handleClose();
    const name = currentLearnerName();
    toast.success(name ? `Salam ${name}!` : 'Signed in', { description: 'Your cards are saved to your account.' });
    pendingAction?.();
  };

  const handleChangeMode = (mode: AccountMode): void => {
    setAccountMode(mode);
    setFormError(null);
  };

  const handleSubmit = async (): Promise<void> => {
    const problem = validateAccountForm({ mode: accountMode, name: learnerName, email, password });
    setFormError(problem);
    if (problem) return;
    setIsSubmitting(true);
    try {
      if (isSignUp) await signUpWithEmail(learnerName, email, password);
      else await logInWithEmail(email, password);
      finishSignIn();
    } catch (error) {
      toast.error(isSignUp ? 'Account not created' : 'Not logged in', { description: errorMessage(error, 'Try again.') });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogle = async (): Promise<void> => {
    setIsGoogleSigningIn(true);
    try {
      if (await signInWithGoogle()) finishSignIn();
    } catch (error) {
      toast.error('Not signed in', { description: errorMessage(error, 'Try again.') });
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const fieldError = (field: AccountFormError['field']): string | null => (formError?.field === field ? formError.message : null);

  return (
    <Sheet isOpen={isOpen} onClose={handleClose}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Box px={4} pt={1} style={styles.content}>
          <Box row align="center" gap={3}>
            <Dunkey mood="happy" size={DUNKEY_SIZE} />
            <Box flex gap={1}>
              <Text variant="title" accessibilityRole="header">
                {isSignUp ? 'Make your account' : 'Welcome back'}
              </Text>
              <Text color="inkMuted">{reason ?? 'Your flashcards live in your account, on every phone and in Chrome.'}</Text>
            </Box>
          </Box>

          <SegmentedControl options={MODES} value={accountMode} onChange={handleChangeMode} />

          <Box gap={3}>
            {isSignUp && (
              <TextField
                label="Name (optional)"
                icon={UserRound}
                value={learnerName}
                onChangeText={setLearnerName}
                placeholder="First name"
                autoCapitalize="words"
                autoComplete="name"
                textContentType="givenName"
                maxLength={MAX_NAME_LENGTH}
                returnKeyType="next"
                errorText={fieldError('name')}
              />
            )}
            <TextField
              label="Email"
              icon={Mail}
              value={email}
              onChangeText={setEmail}
              placeholder="name@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              errorText={fieldError('email')}
            />
            <TextField
              label="Password"
              icon={Lock}
              value={password}
              onChangeText={setPassword}
              placeholder={isSignUp ? `At least ${MIN_PASSWORD_LENGTH} characters` : 'Your password'}
              secureTextEntry={!isPasswordVisible}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              textContentType={isSignUp ? 'newPassword' : 'password'}
              returnKeyType="go"
              onSubmitEditing={() => void handleSubmit()}
              errorText={fieldError('password')}
              trailing={
                <IconButton
                  icon={isPasswordVisible ? EyeOff : Eye}
                  variant="plain"
                  size={36}
                  iconSize={20}
                  accessibilityLabel={isPasswordVisible ? 'Hide password' : 'Show password'}
                  onPress={() => setIsPasswordVisible((current) => !current)}
                />
              }
            />
          </Box>

          <Box gap={2} style={styles.stretch}>
            <Button
              variant="primary"
              full
              label={isSignUp ? 'Create account' : 'Log in'}
              loading={isSubmitting}
              disabled={isBusy}
              onPress={() => void handleSubmit()}
            />
            {isGoogleSignInAvailable && (
              <Button variant="neutral" full label="Continue with Google" loading={isGoogleSigningIn} disabled={isBusy} onPress={() => void handleGoogle()} />
            )}
            <Button variant="ghost" full label="Not now" onPress={handleClose} />
          </Box>

          <Text variant="caption" color="inkSubtle" align="center">
            Dunkey keeps your name, email and flashcards in its Appwrite database, only for your account.
          </Text>
        </Box>
      </ScrollView>
    </Sheet>
  );
};
