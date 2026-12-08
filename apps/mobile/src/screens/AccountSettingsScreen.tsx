import { useRouter } from 'expo-router';
import KeyRound from 'lucide-react-native/icons/key-round';
import Lock from 'lucide-react-native/icons/lock';
import Mail from 'lucide-react-native/icons/mail';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { toast } from 'sonner-native';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { changeEmail, changePassword } from '@/services/appwrite/authService';
import { haptics } from '@/services/haptics/haptics';
import { clearLocalData } from '@/services/storage/localData';
import { useAuthStore } from '@/store/authStore';
import { space } from '@/theme/tokens';
import { isEmailAddress, MIN_PASSWORD_LENGTH, validatePasswordChange } from '@/utils/accountForm';
import { confirmDestructive } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';

import { DeleteAccountSheet } from './DeleteAccountSheet';

const styles = StyleSheet.create({
  content: { gap: space[4], paddingHorizontal: space[4], paddingTop: space[2] },
});

/**
 * The account's own settings, at the end of Profile: change the email,
 * change the password, or delete the profile for good (an alert, then the
 * email typed again as a signature).
 */
export const AccountSettingsScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const bottomSpace = useBottomSpace();
  const user = useAuthStore((state) => state.user);
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [isChangingEmail, setIsChangingEmail] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isDeleteSheetOpen, setIsDeleteSheetOpen] = useState(false);

  const canChangeEmail = isEmailAddress(newEmail) && emailPassword.length > 0 && newEmail.trim().toLowerCase() !== (user?.email ?? '').toLowerCase();

  const handleChangeEmail = async (): Promise<void> => {
    setIsChangingEmail(true);
    try {
      await changeEmail(newEmail, emailPassword);
      toast.success(t('account.emailChanged'), { description: t('account.emailChangedDetail', { email: newEmail.trim() }) });
      setNewEmail('');
      setEmailPassword('');
    } catch (error) {
      toast.error(t('account.emailNotChanged'), { description: errorMessage(error, t('account.tryAgain')) });
    } finally {
      setIsChangingEmail(false);
    }
  };

  const handleChangePassword = async (): Promise<void> => {
    const problem = validatePasswordChange(currentPassword, newPassword, t);
    setPasswordError(problem);
    if (problem) return;
    setIsChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      toast.success(t('account.passwordChanged'), { description: t('account.passwordChangedDetail') });
      setCurrentPassword('');
      setNewPassword('');
    } catch (error) {
      toast.error(t('account.passwordNotChanged'), { description: errorMessage(error, t('account.tryAgain')) });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleDeleteProfile = async (): Promise<void> => {
    haptics.warning();
    const isConfirmed = await confirmDestructive({
      title: t('account.deleteProfileConfirmTitle'),
      message: t('account.deleteProfileConfirmMessage'),
      confirmLabel: t('common.continue'),
    });
    if (isConfirmed) setIsDeleteSheetOpen(true);
  };

  const handleDeleted = async (): Promise<void> => {
    await clearLocalData();
    router.replace('/');
  };

  if (!user) {
    return (
      <Screen header={<ScreenHeader leading="back" title={t('account.title')} />}>
        <Box flex center px={5}>
          <Text color="inkMuted" align="center">
            {t('account.logInToManage')}
          </Text>
        </Box>
      </Screen>
    );
  }

  return (
    <Screen header={<ScreenHeader leading="back" title={t('account.title')} />} safeBottom={false}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace + space[4] }]}>
        <Card gap={3}>
          <Box gap={1}>
            <Text variant="headline" accessibilityRole="header">
              {t('account.email')}
            </Text>
            <Text color="inkMuted">{user.email ? t('account.youLogInWith', { email: user.email }) : t('account.noEmailYet')}</Text>
          </Box>
          <TextField
            label={t('account.newEmail')}
            icon={Mail}
            value={newEmail}
            onChangeText={setNewEmail}
            placeholder={t('account.emailPlaceholder')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
          />
          <TextField
            label={t('account.yourPassword')}
            icon={Lock}
            value={emailPassword}
            onChangeText={setEmailPassword}
            placeholder={t('account.confirmItIsYou')}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
          />
          <Button
            variant="neutral"
            full
            label={t('account.changeEmail')}
            loading={isChangingEmail}
            disabled={!canChangeEmail || isChangingEmail}
            onPress={() => void handleChangeEmail()}
          />
        </Card>

        <Card gap={3}>
          <Text variant="headline" accessibilityRole="header">
            {t('account.password')}
          </Text>
          <TextField
            label={t('account.currentPassword')}
            icon={Lock}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
          />
          <TextField
            label={t('account.newPassword')}
            icon={KeyRound}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder={t('auth.passwordMin', { count: MIN_PASSWORD_LENGTH })}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            errorText={passwordError}
          />
          <Button
            variant="neutral"
            full
            label={t('account.changePassword')}
            loading={isChangingPassword}
            disabled={isChangingPassword || currentPassword.length === 0 || newPassword.length === 0}
            onPress={() => void handleChangePassword()}
          />
        </Card>

        <Card gap={3}>
          <Box gap={1}>
            <Text variant="headline" color="danger" accessibilityRole="header">
              {t('account.deleteProfile')}
            </Text>
            <Text color="inkMuted">{t('account.deleteProfileDetail')}</Text>
          </Box>
          <Button variant="ghost" full icon={Trash2} label={t('account.deleteProfile')} onPress={() => void handleDeleteProfile()} />
        </Card>
      </ScrollView>

      {!!user.email && (
        <DeleteAccountSheet isOpen={isDeleteSheetOpen} onClose={() => setIsDeleteSheetOpen(false)} email={user.email} onDeleted={handleDeleted} />
      )}
    </Screen>
  );
};
