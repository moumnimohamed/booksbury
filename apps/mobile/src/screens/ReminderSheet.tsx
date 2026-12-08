import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Clock from 'lucide-react-native/icons/clock';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { toast } from 'sonner-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Sheet } from '@/components/ui/Sheet';
import { Switch } from '@/components/ui/Switch';
import { Text } from '@/components/ui/Text';
import { requestReminderPermission } from '@/services/reminder/reminderService';
import { useLearningStore } from '@/store/learningStore';
import { formatTime, parseTime, weekdayOptions } from '@/utils/reminder';

const DUNKEY_SIZE = 64;

type ReminderSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  /** After the first finished session: a question, with "Not now". From Profile: the settings, with a switch. */
  isFirstTime?: boolean;
};

/** A `Date` today at `HH:MM`, for the time picker. */
const dateAt = (time: string): Date => {
  const { hour, minute } = parseTime(time);
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date;
};

/**
 * The weekly review reminder: which day, what time. Saved to the account,
 * and scheduled on the phone (useReminderSync).
 */
export const ReminderSheet = ({ isOpen, onClose, isFirstTime = false }: ReminderSheetProps) => {
  const { t, i18n } = useTranslation();
  const weekdays = weekdayOptions(i18n.language);
  const reminder = useLearningStore((state) => state.reminder);
  const setReminder = useLearningStore((state) => state.setReminder);
  const [reminderWeekday, setReminderWeekday] = useState(reminder.weekday);
  const [reminderTime, setReminderTime] = useState(reminder.time);
  const [isReminderOn, setIsReminderOn] = useState(isFirstTime || reminder.isEnabled);
  const [isSaving, setIsSaving] = useState(false);

  const handleTimeChange = (event: DateTimePickerEvent, picked?: Date): void => {
    if (event.type !== 'set' || !picked) return;
    setReminderTime(formatTime(picked.getHours(), picked.getMinutes()));
  };

  const handleOpenAndroidPicker = (): void =>
    DateTimePickerAndroid.open({ value: dateAt(reminderTime), mode: 'time', is24Hour: true, onChange: handleTimeChange });

  const handleSave = async (): Promise<void> => {
    if (isReminderOn) {
      setIsSaving(true);
      const isAllowed = await requestReminderPermission();
      setIsSaving(false);
      if (!isAllowed) {
        toast.error(t('reminder.notificationsOffTitle'), { description: t('reminder.notificationsOffBody') });
        return;
      }
    }
    setReminder({ isEnabled: isReminderOn, weekday: reminderWeekday, time: reminderTime, isPromptShown: true });
    if (isReminderOn) {
      const day = weekdays.find((item) => item.weekday === reminderWeekday)?.long ?? '';
      toast.success(t('reminder.setTitle'), { description: t('reminder.setBody', { day, time: reminderTime }) });
    }
    onClose();
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose}>
      <Box px={4} pt={1} pb={4} gap={4}>
        <Box row align="center" gap={3}>
          <Dunkey mood="happy" size={DUNKEY_SIZE} />
          <Box flex gap={1}>
            <Text variant="title" accessibilityRole="header">
              {isFirstTime ? t('reminder.firstTimeTitle') : t('reminder.title')}
            </Text>
            <Text color="inkMuted">{t('reminder.body')}</Text>
          </Box>
        </Box>

        {!isFirstTime && (
          <Box row align="center" gap={3}>
            <Text flex>{t('reminder.remindMe')}</Text>
            <Switch value={isReminderOn} onValueChange={setIsReminderOn} accessibilityLabel={t('reminder.title')} />
          </Box>
        )}

        {isReminderOn && (
          <>
            <Box gap={2}>
              <Text variant="label" color="inkMuted">
                {t('reminder.day')}
              </Text>
              <Box row wrap gap={2}>
                {weekdays.map((day) => (
                  <Chip
                    key={day.weekday}
                    label={day.short}
                    accessibilityLabel={day.long}
                    active={day.weekday === reminderWeekday}
                    onPress={() => setReminderWeekday(day.weekday)}
                  />
                ))}
              </Box>
            </Box>
            <Box gap={2}>
              <Text variant="label" color="inkMuted">
                {t('reminder.time')}
              </Text>
              {Platform.OS === 'ios' ? (
                <Box align="center">
                  <DateTimePicker
                    value={dateAt(reminderTime)}
                    mode="time"
                    display="spinner"
                    onChange={handleTimeChange}
                    accessibilityLabel={t('reminder.timeLabel')}
                  />
                </Box>
              ) : (
                <Button
                  variant="neutral"
                  icon={Clock}
                  label={reminderTime}
                  onPress={handleOpenAndroidPicker}
                  accessibilityLabel={t('reminder.timeChange', { time: reminderTime })}
                />
              )}
            </Box>
          </>
        )}

        <Box gap={2}>
          <Button
            variant="primary"
            full
            label={isReminderOn ? t('reminder.remindMe') : t('common.save')}
            loading={isSaving}
            onPress={() => void handleSave()}
          />
          {isFirstTime && <Button variant="ghost" full label={t('reminder.notNow')} onPress={onClose} />}
        </Box>
      </Box>
    </Sheet>
  );
};
