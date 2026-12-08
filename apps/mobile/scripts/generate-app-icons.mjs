// Draws the app icon (Dunkey on white), the Android adaptive icon foreground
// and the splash image (Dunkey alone, shown on the brand yellow), from the
// front-facing frame of the sprite sheet the app animates
// (assets/mascot/moods/donkey-neutral.png). Run with `npm run icons` after changing
// the sheet.
import { renderDunkey, writePng, frontDunkey } from './mascot-raster.mjs';

const SIZE = 1024;
const WHITE = [255, 255, 255];
const art = frontDunkey();

writePng('assets/images/icon.png', renderDunkey({ size: SIZE, artHeight: 640, background: WHITE, art }));
// Android crops the adaptive icon to a circle or a rounded square of about two
// thirds of its side, so Dunkey is smaller there. The white comes from
// `android.adaptiveIcon.backgroundColor` in app.json.
writePng('assets/images/adaptive-icon.png', renderDunkey({ size: SIZE, artHeight: 520, background: null, art }));
// Splash screen: Dunkey alone, on the yellow `backgroundColor` of the splash plugin in app.json.
writePng('assets/images/splash-icon.png', renderDunkey({ size: SIZE, artHeight: 900, background: null, art }));

console.log('Wrote assets/images/icon.png, adaptive-icon.png and splash-icon.png');
