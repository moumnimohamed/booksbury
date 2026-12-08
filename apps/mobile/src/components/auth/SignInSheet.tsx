import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import Lock from 'lucide-react-native/icons/lock';
import Mail from 'lucide-react-native/icons/mail';
import UserRound from 'lucide-react-native/icons/user-round';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { toast } from 'sonner-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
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

const MODE_KEYS = ['sign-up', 'log-in'] as const satisfies readonly AccountMode[];
const MODE_LABELS = { 'sign-up': 'auth.createAccount', 'log-in': 'auth.logIn' } as const;

/**
 * The sign-in sheet, opened by `requireAccount` when an action needs an
 * account (playing a book, adding a card, selecting text), from the
 * onboarding and from Profile. Email and password for now. Google shows up
 * once its client id is in the build. After signing in, the action the
 * learner started goes on by itself. Mounted once, at the root.
 */
export const SignInSheet = () => {
  const { t } = useTranslation();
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
  const modeOptions = MODE_KEYS.map((mode) => ({ key: mode, label: t(MODE_LABELS[mode]) }));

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
    toast.success(name ? t('auth.welcomeNamed', { name }) : t('auth.signedIn'), { description: t('auth.cardsSaved') });
    pendingAction?.();
  };

  const handleChangeMode = (mode: AccountMode): void => {
    setAccountMode(mode);
    setFormError(null);
  };

  const handleSubmit = async (): Promise<void> => {
    const problem = validateAccountForm({ mode: accountMode, name: learnerName, email, password }, t);
    setFormError(problem);
    if (problem) return;
    setIsSubmitting(true);
    try {
      if (isSignUp) await signUpWithEmail(learnerName, email, password);
      else await logInWithEmail(email, password);
      finishSignIn();
    } catch (error) {
      toast.error(t(isSignUp ? 'auth.accountNotCreated' : 'auth.notLoggedIn'), { description: errorMessage(error, t('account.tryAgain')) });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogle = async (): Promise<void> => {
    setIsGoogleSigningIn(true);
    try {
      if (await signInWithGoogle()) finishSignIn();
    } catch (error) {
      toast.error(t('auth.notSignedIn'), { description: errorMessage(error, t('account.tryAgain')) });
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const fieldError = (field: AccountFormError['field']): string | null => (formError?.field === field ? formError.message : null);

  return (
    <Sheet isOpen={isOpen} onClose={handleClose}>
      <SheetScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Box px={4} pt={1} style={styles.content}>
          <Box row align="center" gap={3}>
            <Dunkey mood="happy" size={DUNKEY_SIZE} />
            <Box flex gap={1}>
              <Text variant="title" accessibilityRole="header">
                {t(isSignUp ? 'auth.makeYourAccount' : 'auth.welcomeBack')}
              </Text>
              <Text color="inkMuted">{reason ?? t('auth.defaultReason')}</Text>
            </Box>
          </Box>

          <SegmentedControl options={modeOptions} value={accountMode} onChange={handleChangeMode} />

          <Box gap={3}>
            {isSignUp && (
              <TextField
                label={t('auth.nameOptional')}
                icon={UserRound}
                value={learnerName}
                onChangeText={setLearnerName}
                placeholder={t('auth.firstName')}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="givenName"
                maxLength={MAX_NAME_LENGTH}
                returnKeyType="next"
                errorText={fieldError('name')}
              />
            )}
            <TextField
              label={t('auth.email')}
              icon={Mail}
              value={email}
              onChangeText={setEmail}
              placeholder={t('auth.emailPlaceholder')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              errorText={fieldError('email')}
            />
            <TextField
              label={t('auth.password')}
              icon={Lock}
              value={password}
              onChangeText={setPassword}
              placeholder={isSignUp ? t('auth.passwordMin', { count: MIN_PASSWORD_LENGTH }) : t('auth.yourPassword')}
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
                  accessibilityLabel={t(isPasswordVisible ? 'auth.hidePassword' : 'auth.showPassword')}
                  onPress={() => setIsPasswordVisible((current) => !current)}
                />
              }
            />
          </Box>

          <Box gap={2} style={styles.stretch}>
            <Button
              variant="primary"
              full
              label={t(isSignUp ? 'auth.createAccount' : 'auth.logIn')}
              loading={isSubmitting}
              disabled={isBusy}
              onPress={() => void handleSubmit()}
            />
            {isGoogleSignInAvailable && (
              <Button
                variant="neutral"
                full
                label={t('auth.continueWithGoogle')}
                loading={isGoogleSigningIn}
                disabled={isBusy}
                onPress={() => void handleGoogle()}
              />
            )}
            <Button variant="ghost" full label={t('auth.notNow')} onPress={handleClose} />
          </Box>

          <Text variant="caption" color="inkSubtle" align="center">
            {t('auth.privacyNote')}
          </Text>
        </Box>
      </SheetScrollView>
    </Sheet>
  );
};
