import { MAX_COLLECTION_NAME, cleanCollectionName, collectionChoices, collectionCounts, nameTaken } from '@booksbury/shared';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Folder from 'lucide-react-native/icons/folder';
import FolderPlus from 'lucide-react-native/icons/folder-plus';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Sheet } from '@/components/ui/Sheet';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { requireAccount } from '@/store/authStore';
import { useFlashcardStore } from '@/store/flashcardStore';

type Props = { value: string; onChange: (id: string) => void; allowCreate?: boolean };

export function CollectionPicker({ value, onChange, allowCreate }: Props) {
  const { t } = useTranslation();
  const collections = useFlashcardStore((state) => state.collections);
  const cards = useFlashcardStore((state) => state.cards);
  const addCollection = useFlashcardStore((state) => state.addCollection);
  const [mode, setMode] = useState<'list' | 'create' | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const choices = collectionChoices(collections, t('flashcards.defaultCollection'));
  const counts = collectionCounts(cards);
  const selected = choices.find((item) => item.id === value);
  const clean = cleanCollectionName(name);
  const taken = nameTaken(choices, clean);

  const startCreate = () => requireAccount(t('library.signInToAddFlashcards'), () => {
    setName('');
    setError('');
    setMode('create');
  });

  const create = async () => {
    if (saving || !clean || taken) return;
    setSaving(true);
    try {
      await addCollection(clean);
      setMode(null);
    } catch (cause) {
      setError((cause as { code?: number })?.code === 404 ? t('flashcards.collectionSetup') : t('flashcards.collectionFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box gap={1}>
      <Text variant="label" color="inkMuted">{t('flashcards.collection')}</Text>
      <Box row gap={2} align="center">
        <Tap flex row align="center" gap={2} bg="surface100" radius="md" p={3} onPress={() => setMode('list')}>
          <Icon as={Folder} size={20} />
          <Text flex variant="headline" numberOfLines={1}>{selected?.name ?? t('flashcards.collection')}</Text>
          <Text variant="label" color="inkMuted">{counts.get(value) ?? 0}</Text>
          <Icon as={ChevronDown} size={18} />
        </Tap>
        {allowCreate && <IconButton variant="neutral" icon={FolderPlus} onPress={startCreate} accessibilityLabel={t('flashcards.newCollection')} />}
      </Box>
      <Sheet isOpen={!!mode} onClose={() => setMode(null)}>
        <SheetScrollView keyboardShouldPersistTaps="handled">
          <Box px={4} pb={5} gap={3}>
            <Text variant="title">{t(mode === 'create' ? 'flashcards.newCollection' : 'flashcards.collections')}</Text>
            {mode === 'create' ? (
              <>
                <TextField autoFocus label={t('flashcards.collectionName')} value={name} maxLength={MAX_COLLECTION_NAME}
                  onChangeText={setName} errorText={taken ? t('flashcards.collectionTaken') : error || null} />
                <Button variant="primary" label={t('common.save')} disabled={!clean || taken} loading={saving} onPress={() => void create()} />
              </>
            ) : (
              <>
                {allowCreate && <Button label={t('flashcards.newCollection')} icon={FolderPlus} onPress={startCreate} />}
                {choices.map((item) => (
                  <Tap key={item.id} row align="center" gap={2} py={3} onPress={() => { onChange(item.id); setMode(null); }}
                    accessibilityState={{ selected: item.id === value }}>
                    <Icon as={Folder} size={20} />
                    <Text flex>{item.name}</Text>
                    <Text color="inkMuted">{counts.get(item.id) ?? 0}</Text>
                    {item.id === value && <Icon as={Check} size={20} />}
                  </Tap>
                ))}
              </>
            )}
          </Box>
        </SheetScrollView>
      </Sheet>
    </Box>
  );
}
