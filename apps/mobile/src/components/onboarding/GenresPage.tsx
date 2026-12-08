import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Chip } from '@/components/ui/Chip';
import { genreLabelKey, genresFor } from '@/constants/categories';
import { useSettingsStore } from '@/store/settingsStore';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

const DUNKEY_SIZE = 96;

type GenresPageProps = OnboardingPageProps & {
  pickedGenres: readonly string[];
  onToggleGenre: (key: string) => void;
};

/** The genres page of the onboarding: the shelves on Home follow them. Several chips can be picked. */
export const GenresPage = ({ isActive, index, progress, pickedGenres, onToggleGenre }: GenresPageProps) => {
  const { t } = useTranslation();
  // The genres of the language picked on the language page.
  const language = useSettingsStore((state) => state.language);
  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title={t('onboarding.genresTitle')}
      subtitle={t('onboarding.genresSubtitle')}
      picture={<Dunkey mood={pickedGenres.length > 0 ? 'celebrate' : 'happy'} size={DUNKEY_SIZE} />}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Box row wrap gap={3} justify="center" pb={2}>
          {genresFor(language).map((genre) => (
            <Chip key={genre.key} label={t(genreLabelKey(genre.key))} active={pickedGenres.includes(genre.key)} onPress={() => onToggleGenre(genre.key)} />
          ))}
        </Box>
      </ScrollView>
    </IntroPageLayout>
  );
};
