import { BottomSheetScrollView, useBottomSheetInternal } from '@gorhom/bottom-sheet';
import { ScrollView, type ScrollViewProps } from 'react-native';

/**
 * A scroll view for content that may sit in a `Sheet`. Inside a sheet it
 * shares its gestures with it: the list scrolls, and once at the top a swipe
 * down closes the sheet. A plain React Native scroll view would take every
 * touch on Android and the sheet could not be swiped. Outside a sheet it is
 * a plain scroll view, so the same content also works in a screen.
 */
export const SheetScrollView = ({ children, ...rest }: ScrollViewProps) => {
  const isInSheet = useBottomSheetInternal(true) !== null;
  if (isInSheet) return <BottomSheetScrollView {...rest}>{children}</BottomSheetScrollView>;
  return <ScrollView {...rest}>{children}</ScrollView>;
};
