import { ScrollView } from 'react-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Chip } from '@/components/ui/Chip';
import { GENRES } from '@/constants/categories';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

const DUNKEY_SIZE = 96;

type GenresPageProps = OnboardingPageProps & {
  pickedGenres: readonly string[];
  onToggleGenre: (key: string) => void;
};

/** The genres page of the onboarding: the shelves on Home follow them. Several chips can be picked. */
export const GenresPage = ({ isActive, index, progress, pickedGenres, onToggleGenre }: GenresPageProps) => (
  <IntroPageLayout
    isActive={isActive}
    index={index}
    progress={progress}
    title="Pick your genres"
    subtitle="Your shelves on Home follow them. You can change them later in Profile."
    picture={<Dunkey mood={pickedGenres.length > 0 ? 'cheer' : 'happy'} size={DUNKEY_SIZE} />}>
    <ScrollView showsVerticalScrollIndicator={false}>
      <Box row wrap gap={3} justify="center" pb={2}>
        {GENRES.map((genre) => (
          <Chip key={genre.key} label={genre.label} active={pickedGenres.includes(genre.key)} onPress={() => onToggleGenre(genre.key)} />
        ))}
      </Box>
    </ScrollView>
  </IntroPageLayout>
);
