import type { ParseKeys } from 'i18next';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { toast } from 'sonner-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { deleteAccount } from '@/services/appwrite/accountDeletion';
import { isEmailSignatureValid } from '@/utils/accountForm';
import { errorMessage } from '@/utils/errors';

const DUNKEY_SIZE = 64;

/** What goes with the account, said before anything is deleted. */
const LOST_KEYS = [
  'account.lostAccount',
  'account.lostCards',
  'account.lostProgress',
  'account.lostReminder',
  'account.lostPhone',
] as const satisfies readonly ParseKeys[];

type DeleteAccountSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  /** The account's email: the learner types it again as a signature. */
  email: string;
  /** Called once the account is deleted in Appwrite: the phone is cleared there. */
  onDeleted: () => Promise<void>;
};

/**
 * The last step before deleting an account for good: what will be lost, and
 * the learner's email typed again as a signature. "Delete forever" stays off
 * until it matches. Nothing on the phone is cleared unless Appwrite deleted
 * the account, so a failure can be tried again.
 */
export const DeleteAccountSheet = ({ isOpen, onClose, email, onDeleted }: DeleteAccountSheetProps) => {
  const { t } = useTranslation();
  const [typedEmail, setTypedEmail] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const isSigned = isEmailSignatureValid(typedEmail, email);

  const handleClose = (): void => {
    // The deletion runs on: closing now would hide whether it worked.
    if (isDeleting) return;
    setTypedEmail('');
    onClose();
  };

  const handleDelete = async (): Promise<void> => {
    if (!isSigned || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteAccount();
    } catch (error) {
      setIsDeleting(false);
      toast.error(t('account.accountNotDeleted'), { description: errorMessage(error, t('account.checkConnection')) });
      return;
    }
    await onDeleted();
    setIsDeleting(false);
    toast.success(t('account.accountDeleted'), { description: t('account.accountDeletedDetail') });
    onClose();
  };

  return (
    <Sheet isOpen={isOpen} onClose={handleClose}>
      <SheetScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Box px={4} pt={1} pb={4} gap={4}>
          <Box row align="center" gap={3}>
            <Dunkey mood="sleepy" size={DUNKEY_SIZE} />
            <Box flex gap={1}>
              <Text variant="title" accessibilityRole="header">
                {t('account.deleteAccountTitle')}
              </Text>
              <Text color="danger" variant="label">
                {t('account.cannotBeUndone')}
              </Text>
            </Box>
          </Box>

          <Box gap={2}>
            <Text variant="label" color="inkMuted">
              {t('account.youWillLose')}
            </Text>
            {LOST_KEYS.map((lineKey) => (
              <Box key={lineKey} row gap={2}>
                <Text color="inkMuted">•</Text>
                <Text flex>{t(lineKey)}</Text>
              </Box>
            ))}
            <Text variant="caption" color="inkSubtle">
              {t('account.coversStay')}
            </Text>
          </Box>

          <TextField
            label={t('account.typeEmailToConfirm', { email })}
            value={typedEmail}
            onChangeText={setTypedEmail}
            placeholder={email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            editable={!isDeleting}
            accessibilityLabel={t('account.typeEmailToConfirmLabel', { email })}
          />

          <Box gap={2}>
            <Button
              variant="ink"
              full
              icon={Trash2}
              label={t('account.deleteForever')}
              loading={isDeleting}
              disabled={!isSigned || isDeleting}
              onPress={() => void handleDelete()}
            />
            <Button variant="ghost" full label={t('common.cancel')} disabled={isDeleting} onPress={handleClose} />
          </Box>
        </Box>
      </SheetScrollView>
    </Sheet>
  );
};
