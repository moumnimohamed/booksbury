import { useRouter } from 'expo-router';
import KeyRound from 'lucide-react-native/icons/key-round';
import Lock from 'lucide-react-native/icons/lock';
import Mail from 'lucide-react-native/icons/mail';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useState } from 'react';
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
      toast.success('Email changed', { description: `You now log in with ${newEmail.trim()}.` });
      setNewEmail('');
      setEmailPassword('');
    } catch (error) {
      toast.error('Email not changed', { description: errorMessage(error, 'Try again.') });
    } finally {
      setIsChangingEmail(false);
    }
  };

  const handleChangePassword = async (): Promise<void> => {
    const problem = validatePasswordChange(currentPassword, newPassword);
    setPasswordError(problem);
    if (problem) return;
    setIsChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      toast.success('Password changed', { description: 'Use the new one next time you log in.' });
      setCurrentPassword('');
      setNewPassword('');
    } catch (error) {
      toast.error('Password not changed', { description: errorMessage(error, 'Try again.') });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleDeleteProfile = async (): Promise<void> => {
    haptics.warning();
    const isConfirmed = await confirmDestructive({
      title: 'Delete your profile?',
      message: 'Your account, flashcards, progress and everything on this phone will be lost for good. This cannot be undone.',
      confirmLabel: 'Continue',
    });
    if (isConfirmed) setIsDeleteSheetOpen(true);
  };

  const handleDeleted = async (): Promise<void> => {
    await clearLocalData();
    router.replace('/');
  };

  if (!user) {
    return (
      <Screen header={<ScreenHeader leading="back" title="Manage account" />}>
        <Box flex center px={5}>
          <Text color="inkMuted" align="center">
            Log in to manage your account.
          </Text>
        </Box>
      </Screen>
    );
  }

  return (
    <Screen header={<ScreenHeader leading="back" title="Manage account" />} safeBottom={false}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace + space[4] }]}>
        <Card gap={3}>
          <Box gap={1}>
            <Text variant="headline" accessibilityRole="header">
              Email
            </Text>
            <Text color="inkMuted">{`You log in with ${user.email ?? 'no email yet'}.`}</Text>
          </Box>
          <TextField
            label="New email"
            icon={Mail}
            value={newEmail}
            onChangeText={setNewEmail}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
          />
          <TextField
            label="Your password"
            icon={Lock}
            value={emailPassword}
            onChangeText={setEmailPassword}
            placeholder="To confirm it is you"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
          />
          <Button
            variant="neutral"
            full
            label="Change email"
            loading={isChangingEmail}
            disabled={!canChangeEmail || isChangingEmail}
            onPress={() => void handleChangeEmail()}
          />
        </Card>

        <Card gap={3}>
          <Text variant="headline" accessibilityRole="header">
            Password
          </Text>
          <TextField
            label="Current password"
            icon={Lock}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
          />
          <TextField
            label="New password"
            icon={KeyRound}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            errorText={passwordError}
          />
          <Button
            variant="neutral"
            full
            label="Change password"
            loading={isChangingPassword}
            disabled={isChangingPassword || currentPassword.length === 0 || newPassword.length === 0}
            onPress={() => void handleChangePassword()}
          />
        </Card>

        <Card gap={3}>
          <Box gap={1}>
            <Text variant="headline" color="danger" accessibilityRole="header">
              Delete profile
            </Text>
            <Text color="inkMuted">Delete your account and everything in it, for good. You will be asked to confirm.</Text>
          </Box>
          <Button variant="ghost" full icon={Trash2} label="Delete profile" onPress={() => void handleDeleteProfile()} />
        </Card>
      </ScrollView>

      {!!user.email && (
        <DeleteAccountSheet isOpen={isDeleteSheetOpen} onClose={() => setIsDeleteSheetOpen(false)} email={user.email} onDeleted={handleDeleted} />
      )}
    </Screen>
  );
};
