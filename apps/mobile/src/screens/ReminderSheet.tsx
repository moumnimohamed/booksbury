import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Clock from 'lucide-react-native/icons/clock';
import { useState } from 'react';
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
import { formatTime, parseTime, WEEKDAYS } from '@/utils/reminder';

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
        toast.error('Notifications are off', { description: 'Allow Dunkey to send notifications in the phone settings, then try again.' });
        return;
      }
    }
    setReminder({ isEnabled: isReminderOn, weekday: reminderWeekday, time: reminderTime, isPromptShown: true });
    if (isReminderOn) {
      const day = WEEKDAYS.find((item) => item.weekday === reminderWeekday)?.long ?? '';
      toast.success('Reminder set', { description: `Every ${day} at ${reminderTime}, when words wait for you.` });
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
              {isFirstTime ? 'A weekly nudge?' : 'Weekly reminder'}
            </Text>
            <Text color="inkMuted">Once a week, Dunkey tells you how many words wait for a review. Nothing to review, no message.</Text>
          </Box>
        </Box>

        {!isFirstTime && (
          <Box row align="center" gap={3}>
            <Text flex>Remind me</Text>
            <Switch value={isReminderOn} onValueChange={setIsReminderOn} accessibilityLabel="Weekly reminder" />
          </Box>
        )}

        {isReminderOn && (
          <>
            <Box gap={2}>
              <Text variant="label" color="inkMuted">
                Day
              </Text>
              <Box row wrap gap={2}>
                {WEEKDAYS.map((day) => (
                  <Chip key={day.weekday} label={day.short} accessibilityLabel={day.long} active={day.weekday === reminderWeekday} onPress={() => setReminderWeekday(day.weekday)} />
                ))}
              </Box>
            </Box>
            <Box gap={2}>
              <Text variant="label" color="inkMuted">
                Time
              </Text>
              {Platform.OS === 'ios' ? (
                <Box align="center">
                  <DateTimePicker value={dateAt(reminderTime)} mode="time" display="spinner" onChange={handleTimeChange} accessibilityLabel="Reminder time" />
                </Box>
              ) : (
                <Button variant="neutral" icon={Clock} label={reminderTime} onPress={handleOpenAndroidPicker} accessibilityLabel={`Reminder time, ${reminderTime}. Change`} />
              )}
            </Box>
          </>
        )}

        <Box gap={2}>
          <Button variant="primary" full label={isReminderOn ? 'Remind me' : 'Save'} loading={isSaving} onPress={() => void handleSave()} />
          {isFirstTime && <Button variant="ghost" full label="Not now" onPress={onClose} />}
        </Box>
      </Box>
    </Sheet>
  );
};
