import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Platform } from 'react-native';

/**
 * `true` on iOS 26 and later. The app then uses the system navigation, drawn
 * in Liquid Glass: the native tab bar (expo-router NativeTabs) with the mini
 * player as its bottom accessory, and native headers with glass buttons
 * (Stack.Toolbar). Elsewhere (Android, older iOS) the app draws its own
 * floating pill tab bar and round header buttons.
 */
export const usesLiquidGlass = Platform.OS === 'ios' && isLiquidGlassAvailable();
