import Plus from 'lucide-react-native/icons/plus';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';

import { ChromeLogo } from '@/components/extension/ChromeLogo';
import { ExtensionSteps } from '@/components/extension/ExtensionSteps';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useSceneProgress } from '@/hooks/useSceneProgress';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

import { DoodleUnderline } from './Doodles';
import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

const styles = StyleSheet.create({
  scene: { alignItems: 'center', gap: space[3] },
  browser: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], paddingVertical: space[2] },
  address: { flex: 1, height: 16, borderRadius: radius.pill },
  sentence: { alignSelf: 'flex-start', margin: space[4], marginBottom: space[5] },
  underline: { position: 'absolute', left: 0, bottom: -8, transformOrigin: 'left center' },
  plus: { position: 'absolute', right: space[3], bottom: space[3], width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  phone: { width: 180, height: 88, borderWidth: 2, borderRadius: radius.lg, alignItems: 'center', paddingTop: space[1] },
  card: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: space[2], padding: space[2], borderRadius: radius.md, borderWidth: 1 },
  cardPhoto: { width: 40, height: 40, borderRadius: radius.sm },
  cardText: { width: 104 },
});

const BROWSER_SHARE = 0.78;
const MAX_BROWSER = 320;
const TAB_ICON = 20;
const BADGE_ICON = 40;
/** Height of the flying card, to centre it on the browser and in the phone. */
const CARD_HEIGHT = 58;
/** The scene, played once: the underline drawn, the yellow button, the card flying into the phone, where it stays. */
const SCENE_MS = 3800;

/** A painted card picture for the caught sentence (scripts/paint-onboarding-demo.mjs). */
const CAT_PICTURE = require('../../../assets/onboarding/cat.webp');
/** The extension's name for the browser, the title word that gets the doodle underline in every language. */
const MARKED_WORD = 'Chrome';

type LayoutBox = { y: number; height: number };

/**
 * How the Chrome extension works, acted out: a sentence on a web page gets
 * the yellow doodle underline of caught words, the yellow Dunkey button pops
 * up, and the sentence flies down into the phone as a flashcard with its
 * picture.
 */
export const ExtensionPage = ({ isActive, index, progress }: OnboardingPageProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // A sentence in the language being learned, like one caught on a real page.
  const sentence = t('onboarding.chromeSampleSentence');
  const { width } = useWindowDimensions();
  const scene = useSceneProgress(isActive, SCENE_MS);
  const [sentenceWidth, setSentenceWidth] = useState(0);
  const [browserBox, setBrowserBox] = useState<LayoutBox | null>(null);
  const [phoneBox, setPhoneBox] = useState<LayoutBox | null>(null);
  const browserWidth = Math.min(MAX_BROWSER, Math.round(width * BROWSER_SHARE));

  const handleSentenceLayout = (event: LayoutChangeEvent): void => setSentenceWidth(Math.round(event.nativeEvent.layout.width));
  const handleBrowserLayout = (event: LayoutChangeEvent): void => setBrowserBox({ y: event.nativeEvent.layout.y, height: event.nativeEvent.layout.height });
  const handlePhoneLayout = (event: LayoutChangeEvent): void => setPhoneBox({ y: event.nativeEvent.layout.y, height: event.nativeEvent.layout.height });

  // From the middle of the browser to the middle of the phone screen.
  const startTop = browserBox ? browserBox.y + browserBox.height / 2 - CARD_HEIGHT / 2 : 0;
  const travel = browserBox && phoneBox ? phoneBox.y + phoneBox.height / 2 + space[2] - CARD_HEIGHT / 2 - startTop : 0;

  // To 0.32: the underline is drawn. 0.32 to 0.73: the button pops and goes. 0.57 to 0.95: the card flies down and stays.
  const underlineStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: interpolate(scene.get(), [0.06, 0.32], [0, 1], Extrapolation.CLAMP) }] }));
  const plusStyle = useAnimatedStyle(() => {
    const shown = interpolate(scene.get(), [0.32, 0.44, 0.63, 0.73], [0, 1, 1, 0], Extrapolation.CLAMP);
    return { opacity: shown, transform: [{ scale: 0.4 + shown * 0.6 }] };
  });
  const cardStyle = useAnimatedStyle(() => {
    const flight = interpolate(scene.get(), [0.57, 0.95], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: interpolate(scene.get(), [0.53, 0.61], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateY: flight * travel }, { scale: 1 - flight * 0.1 }],
    };
  });

  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title={t('onboarding.chromeTitle')}
      markedWord={MARKED_WORD}
      subtitle={t('extension.tagline')}
      picture={
        <View style={styles.scene} accessible accessibilityLabel={t('onboarding.chromeSceneLabel', { sentence })}>
          <ChromeLogo size={BADGE_ICON} />
          <View onLayout={handleBrowserLayout} style={[styles.browser, { width: browserWidth, borderColor: colors.line, backgroundColor: colors.surface0 }]}>
            <View style={[styles.bar, { backgroundColor: colors.surface100 }]}>
              <ChromeLogo size={TAB_ICON} />
              <View style={[styles.address, { backgroundColor: colors.surface200 }]} />
            </View>
            <View style={styles.sentence} onLayout={handleSentenceLayout}>
              <Text variant="headline">{sentence}</Text>
              {sentenceWidth > 0 && (
                <Animated.View style={[styles.underline, underlineStyle]}>
                  <DoodleUnderline width={sentenceWidth} color={colors.sun400} />
                </Animated.View>
              )}
            </View>
            <Animated.View style={[styles.plus, { backgroundColor: colors.sun400 }, plusStyle]}>
              <Icon as={Plus} size={20} color="onSun" />
            </Animated.View>
          </View>
          <View onLayout={handlePhoneLayout} style={[styles.phone, { borderColor: colors.ink }]}>
            <Text variant="caption" color="inkMuted">
              {t('onboarding.chromeYourCards')}
            </Text>
          </View>
          {/* Outside the browser, so nothing clips it on its way down. */}
          {!!browserBox && !!phoneBox && (
            <Animated.View style={[styles.card, { top: startTop, backgroundColor: colors.surface0, borderColor: colors.line }, cardStyle]}>
              <Image source={CAT_PICTURE} style={styles.cardPhoto} resizeMode="cover" accessibilityIgnoresInvertColors />
              <Text variant="caption" numberOfLines={2} style={styles.cardText}>
                {sentence}
              </Text>
            </Animated.View>
          )}
        </View>
      }>
      <ScrollView showsVerticalScrollIndicator={false}>
        <ExtensionSteps />
      </ScrollView>
    </IntroPageLayout>
  );
};
