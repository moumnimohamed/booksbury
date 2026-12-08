# Dunkey design system

Listen to a book, catch the words you love, and turn them into flashcards with Dunkey the donkey. "Dunkey" (Darija for studying) is a working name.

Dunkey is a mobile app that joins audiobooks and spaced-repetition flashcards. While listening, the learner selects a word or phrase in the live transcript and it becomes a flashcard, with the original sentence and a link back to that moment in the book. Each card can get an AI-generated picture. A Moroccan donkey, Dunkey, keeps streaks, XP and levels fun for kids and adults.

How this spec is implemented in code (tokens, components, what is not built yet) is described in the last section, "Implementation in this repo".

## Colour: one hue, hard yellow

Dunkey is minimalist. There is exactly one colour, a hard yellow (`sun-400`, #ffcc00). Everything else is neutral.

| Share | Role | Tokens | Where |
| --- | --- | --- | --- |
| 60% | White and warm greys | `surface-0`, `surface-100`, `surface-200`, `line` | Backgrounds, rows, cards, borders |
| 30% | Ink | `ink`, `ink-muted`, `ink-subtle` | Text, icons, progress bars, dark secondary buttons |
| 10% | Hard yellow | `sun-400` (alias `accent`), `on-sun` | Primary button, play, active tab, active chip, XP, streak, Dunkey's fez |

Think of a black-and-white notebook with one yellow highlighter. The highlighter only marks what matters right now.

Rules
- One yellow element per area, ideally one per screen that you tap. If everything is yellow, nothing is.
- Text on yellow is always `on-sun` (near-black). Yellow is never used for text or icons on white (1.5:1). In light theme, emphasis text is `ink`.
- Progress for listening uses `ink`. Yellow is kept for rewards (XP, streak).
- `success` and `danger` exist only for functional signals (a delete, a real error, a switch). They never decorate. The review buttons are neutral, yellow (Good) and ink (Easy).
- Prefer a 1px `line` border over shadows. No gradients, no chunky bases. The one exception is the drawn covers below.

## Drawn covers

A book without a picture gets a cover drawn by the app: its title in `headline` and its author in `caption`, on a soft diagonal gradient (top-left to bottom-right). The gradients are `coverGradients` in `apps/mobile/src/theme/tokens.ts`: twelve light, warm pairs around the sun yellow (lemon, honey, apricot, peach, coral), with a few cool ends (mint, sky, lilac, sage) so a shelf does not look like one colour. They were made in the spirit of the gradient collections on coolors.co.

- Each book always gets the same gradient, picked from its title (`apps/mobile/src/utils/coverGradient.ts`), so neighbours on a shelf usually differ.
- The colours are fixed in both themes, like the reader pages. The text is `coverText`: the title at 7:1 or better and the author at 4.5:1 or better on every stop (`apps/mobile/tests/coverGradient.test.mjs`).
- Gradients stay on these covers only. Cards, buttons and screens keep flat colours.

## Brand marks

The Chrome logo (`ChromeLogo`, colours in `chromeLogoColors`) keeps its own colours in both themes, like Dunkey's artwork. It only says where the extension runs, so it stays small next to Dunkey's own content and never replaces the yellow "+" button.

## Swipe review and progress

- While a card is dragged, a stamp fades in. Right: "Remember" in `sun400` with `onSun` text, the one yellow element of the screen, because remembering is a reward. Left: "Not yet" in `ink` with `onInk` text. Never `danger`: missing a word is not an error, and Dunkey never shames.
- Under the deck, two round buttons do the same as a swipe: "Not yet" neutral, "Remember" ink.
- Progress charts follow the rule of the rewards. New words known are yellow bars (`sun400`), and the words still to remember are an ink line with a faint ink area under it. Axes and rules are `line`, axis text is `caption` in `inkMuted`.

## Glassmorphism, kept quiet

Glass is only for the layers that float: tab bar, audio player, the selection popover and menus. Build it from `glass-fill` + `blur-glass` + a 1px `glass-stroke` + `shadow-glass`. Over pictures use `glass-fill-strong`. Never put card content on glass.

## Typography

One family, Nunito (rounded, from Google Fonts), falls back to SF Pro Rounded on iOS. Weights 500 to 800. `reading` (18/30) is for the transcript, `card-term` (28/34) for the word on a card, `display` for celebrations.

## Shape and depth

Generous radii: `radius-md` 16 for buttons, `radius-lg` 24 for cards and glass bars, `radius-pill` for chips, XP bar and speed chip. Cards use a 1px `line` border and an almost invisible `shadow-card`. Buttons are flat.

## The mascot dial (kids and adults)

One system, one set of tokens. The app carries an audience, "kids" or "adults":

- Kids: touch targets `touch-kids` (56px), Dunkey at 136px with frequent speech bubbles, playback pauses while selecting text, AI images use a safe-content filter.
- Adults: `touch-min` (48px), Dunkey appears only at session start, streak and level moments, celebrations can be turned off.

## Content voice

The brand idea: learning for lazy people. Listen lying down, tap the words you like, let Dunkey do the rest.

Short, warm, encouraging. Dunkey is lazy and proud of it. He speaks in under six words, dry and funny and may drop a Darija word ("Yalla!", "Mzyan!"). Never shame a broken streak: "I missed you yesterday" not "You lost your streak". Buttons are verbs: Add to flashcards, Generate image, Start review.

## Core flow

1. Listen: glass player over the cover, transcript follows playback.
2. Catch: select text → glass popover → Add to flashcards. Saved words stay underlined in `sun-300`.
3. Picture it: on the card, Generate image (AI, labelled, daily quota).
4. Review: flip the card, rate Again / Hard / Good / Easy, earn XP.
5. Return: streak, level and Dunkey's mood bring the learner back.

## Screens

- Home: a white review card with Dunkey and one yellow play button replaces the dark green banner. Streak and level sit at the top.
- Search: one search field for books, authors and YouTube links, with a clear YouTube entry row.
- Library, books: neutral segmented control, active filter chip in yellow. "No audio yet" becomes a neutral status tag. The + button opens a glass menu (Study flashcards, Add a flashcard, Add a book).
- Library, flashcards: white bordered cards with listen and translate buttons. The image-service limit is shown as a calm queue notice, not red error text.
- New flashcard: bottom sheet with Choose photo (ghost) and Generate (yellow), a live translation and a yellow Save button that shows the XP reward.
- Player: transcript follows the audio. Selecting text opens the Add to flashcards popover.
- Profile: neutral grouped settings, Light / Dark / Auto theme and the Kids mode switch (the mascot dial).

Arabic titles and translations are right-to-left and use Baloo Bhaijaan 2, a rounded Arabic face that pairs with Nunito.

## Iconography

Rounded 24px line icons, 2 to 2.2px stroke, round caps and joins, current text colour. Filled only for play/pause and the streak flame.

## Open decisions

- Final app name and mascot name (working name: Dunkey).
- AI image provider and daily quota. The style is decided: a full-frame flat design vector scene, never a round badge (`apps/mobile/src/utils/coverPrompt.ts`). The AIs and their order are set in Profile > Pictures.
- Icon set to adopt (or commission).

---

# Tokens (source of truth)

## Colours

| Token | Light | Dark | Usage |
| --- | --- | --- | --- |
| `surface-0` | #ffffff | #121110 | 60% neutral. App background. Pure white for a clean, minimal look. |
| `surface-100` | #f5f4f1 | #1c1b19 | Neutral grouped sections, list rows, secondary buttons. |
| `surface-200` | #e9e7e2 | #2a2825 | Progress tracks, pressed rows, skeletons. |
| `line` | #e6e3dc | #34312c | Hairline dividers and card borders. Minimal design leans on lines, not shadows. |
| `line-strong` | #8c8270 | #857b69 | Control borders (inputs, ghost buttons). Meets 3:1 on surface-0. |
| `ink` | #1f1b14 | #f6f1e6 | Primary text and icons on any surface or yellow. |
| `ink-muted` | #5b5345 | #c7bead | Secondary text: authors, chapter names, card hints. |
| `ink-subtle` | #746a59 | #a69d8b | Timestamps, captions. 4.5:1 on surface-0 only. |
| `sun-100` | #fff8d9 | #2b2510 | Faint yellow tint. Use rarely: flashcard source line, saved-word notice. Never a full screen. |
| `sun-200` | #ffec99 | #4a3d0f | Text selection highlight and the mark on a flashcard sentence. |
| `sun-300` | #ffd21f | #ffd21f | XP bar fill and streak flame. |
| `sun-400` | #ffcc00 | #ffcc00 | THE colour. Hard yellow, the only hue in the app. Primary buttons, play, active tab, active chip. Text on it is on-sun. |
| `on-sun` | #2a2000 | #2a2000 | Text and icons on sun-300 and sun-400, in both themes. |
| `sun-text` | #1f1b14 | #ffcc00 | Emphasis text that would be yellow. Ink in light theme (yellow text fails on white), yellow in dark. |
| `accent` | #ffcc00 | #ffcc00 | Alias of sun-400. There is no second brand colour. |
| `accent-strong` | #e6b800 | #e6b800 | Pressed state of yellow buttons. |
| `on-accent` | #1f1b14 | #1f1b14 | Text and icons on yellow. |
| `accent-text` | #1f1b14 | #ffcc00 | Links: ink and underlined in light, yellow in dark. |
| `focus` | #1f1b14 | #ffcc00 | 2px focus ring, offset 2px. |
| `success` | #1d7048 | #5fd39a | Functional only (switch on, saved tick). Small, never decorative. |
| `danger` | #b53d27 | #ff9a85 | Functional only: delete and real errors. Small, never decorative. |
| `glass-fill` | rgba(255, 253, 248, 0.62) | rgba(31, 27, 20, 0.58) | Glassmorphism fill for floating layers: player bar, tab bar, selection popover. Use with blur-glass. |
| `glass-fill-strong` | rgba(255, 253, 248, 0.82) | rgba(31, 27, 20, 0.8) | Glass over busy imagery (AI card images, book covers) so text keeps 4.5:1. |
| `glass-stroke` | rgba(255, 255, 255, 0.75) | rgba(255, 255, 255, 0.12) | 1px inner edge of glass layers. Decorative. |
| `glass-tint-sun` | rgba(255, 204, 0, 0.18) | rgba(255, 204, 0, 0.14) | Faint yellow glass, Dunkey's speech bubble only. |
| `scrim` | rgba(31, 27, 20, 0.4) | rgba(0, 0, 0, 0.6) | Behind bottom sheets and modals. |

## Typography

Font family: Nunito. Arabic text: Baloo Bhaijaan 2, right-to-left.

| Style | Size / line height | Weight | Usage |
| --- | --- | --- | --- |
| `display` | 34px / 40px | 800 | Celebrations, level-up, onboarding hero. |
| `card-term` | 28px / 34px | 800 | The word or phrase on a flashcard front. |
| `title` | 22px / 28px | 700 | Screen titles. |
| `headline` | 18px / 24px | 700 | Book titles, section heads, card back headings. |
| `reading` | 18px / 30px | 500 | Audiobook transcript that follows playback. |
| `body` | 16px / 24px | 500 | Definitions, settings, general copy. |
| `label` | 14px / 20px | 700 | Buttons, chips, tab labels. |
| `caption` | 12px / 16px | 700 | Timestamps, metadata, XP captions. |

## Spacing

| Token | Value | Usage |
| --- | --- | --- |
| `space-1` | 4px | Icon to label gap. |
| `space-2` | 8px | Chip padding, tight stacks. |
| `space-3` | 12px | Inside buttons and list rows. |
| `space-4` | 16px | Screen side margin, card padding. |
| `space-5` | 24px | Between sections, flashcard inner padding. |
| `space-6` | 32px | Large separations, celebration spacing. |
| `space-7` | 48px | Hero and empty-state breathing room. |

## Radius

| Token | Value | Usage |
| --- | --- | --- |
| `radius-sm` | 10px | Small tags, inputs. |
| `radius-md` | 16px | Buttons, list cards, book covers. |
| `radius-lg` | 24px | Flashcards, glass bars, sheets. |
| `radius-xl` | 32px | Celebration cards, mascot bubble, tab bar. |
| `radius-pill` | 999px | Chips, speed chip, XP bar, streak chip, tab pill. |

## Shadows

| Token | Value | Usage |
| --- | --- | --- |
| `shadow-card` | light: 0 1px 2px rgba(20, 18, 14, 0.06) · dark: 0 1px 2px rgba(0, 0, 0, 0.4) | Barely there lift for cards. Borders do the real work. |
| `shadow-glass` | light: 0 8px 24px rgba(20, 18, 14, 0.10) · dark: 0 8px 24px rgba(0, 0, 0, 0.5) | Floating glass layers: tab bar, player, menus. |

## Blur (glass)

| Token | Value | Usage |
| --- | --- | --- |
| `blur-glass` | 20px | Player bar, tab bar, popovers. |
| `blur-glass-strong` | 32px | Glass over AI images and book covers. |

## Sizes

| Token | Value | Usage |
| --- | --- | --- |
| `touch-min` | 48px | Minimum tappable height, adult profiles. |
| `touch-kids` | 56px | Minimum tappable height, kids profiles. |
| `play-size` | 64px | Play / pause button diameter. |

---

# Components

## AddToFlashcards

The selection bar that turns audiobook transcript text into a flashcard, the bridge between listening and studying.

- The transcript follows playback (`reading` style, past text in `ink-muted`, current sentence in `ink`). Long-press or drag selects a word or phrase.
- Main action: Add to flashcards (yellow `sun-400`).
- On save, the selection becomes a `sun-300` underline so learners see what they already collected, and a glass toast confirms it.
- The card stores the term, the book, and the timestamp so the user can jump back to that moment.
- Playback does not pause on select for adults. For kids profiles, pause playback while selecting.

## AudioPlayer

The glass player that floats over the transcript.

- Surface: glass (`glass-fill`, `blur-glass`, `glass-stroke`, `shadow-glass`), `radius-lg`.
- Play/pause is the only yellow fill on the screen (`play-size` 64px).
- Scrubber: `surface-200` track, `ink` fill and thumb. Times in `caption` style.
- Speed chip cycles the playback rates.
- The cards chip shows how many flashcards were made from this book.

## Button

Four flat button styles: yellow for the one main action, ink for a strong secondary, ghost for opt-outs, glass for controls floating over content.

- `primary` (hard yellow, the 10%): one per screen. Start review, Play, Generate image.
- `ink` (ink fill, inverse text): Continue, Next card. Flat, no shadow.
- `ghost`: Skip, Cancel. Border is `line-strong` (3:1).
- `glass`: only over imagery or the player.
- Height follows the mascot dial: `touch-min` (48px) for adults, `touch-kids` (56px) for kids.
- Text on yellow is always `on-sun`. Never more than one yellow button in view.

## Flashcard

A two-sided card built from a phrase the learner selected in an audiobook, with an optional AI-generated picture.

- Front (`surface-0`): source line (book · timestamp, `sun-text`), the term in `card-term`. Tapping the source line jumps back into the audiobook at that moment.
- Image slot: empty state is a dashed `line-strong` area with Generate image. Once generated, the image fills the slot with a glass "AI" badge.
- Back: the translation.
- Rating row: Again and Hard (neutral `surface-100` with a `line` border), Good (yellow `sun-400`), Easy (`ink`). Each shows its next interval, so colour is never the only signal.
- Always label AI images as AI.
- Generation is async: show a skeleton in `surface-200` and keep the card usable.

## Gamification

Streak chip, XP bar, level badge and the +XP chip.

- Streak: white chip with a `line` border, `ink` number and a yellow flame. Broken streak switches to `surface-100` and an outline flame. Pair with Dunkey's sleepy mood.
- XP bar: `surface-200` track, `sun-300` fill, 14px tall, `radius-pill`. Numbers in `sun-text`.
- Level badge: flat `sun-400` tile with an `ink` LEVEL tag.
- +XP chip floats up after rating a card or finishing a chapter.
- XP: 10 per reviewed card, 5 per card created, 25 per finished chapter. Levels get donkey-themed titles (Foal, Trotter, Scholar donkey, Caravan leader).
- Keep celebrations short (under 1.5 s).

## Mascot

Dunkey, a Moroccan donkey, who reacts to the learner's progress. He is a black and white line drawing with round eyes and a tuft of hair. Each mood has its own 24-frame sprite sheet in `apps/mobile/assets/mascot/moods/` (6 x 4 cells of 600 px: 12 head turns with eyes open, then the same 12 with eyes closed), drawn by `apps/mobile/scripts/generate-donkey.mjs` (`npm run donkey`). `DonkeyMascot` turns his head with the phone's tilt, blinks, and bounces when the mood changes. `Dunkey` wraps it with the screen-reader label and the mascot dial size. The app icon, the splash image and the Chrome extension icons are drawn from the front frame of the neutral sheet by `apps/mobile/scripts/mascot-raster.mjs` (`npm run icons` in each app). The moods below choose when he shows and what he says, and are told to screen readers.

Personality: the laziest learner in Morocco. Dunkey hates effort, so he found the easy way: lie back, listen to a book, tap a word, done.

Moods (one per moment, never decorative)
- Neutral (default, smile): Home when the learner studied today, while listening, empty states, the answer side of a card.
- Thinking (eyes up, question mark): a card's question is showing and the answer is hidden.
- Happy (big smile, sparkles): for 1.5 s after a card is marked remembered. Also onboarding and sign-in.
- Oops (wide eyes, sweat drop): for 1.5 s after a card is marked "not yet". Surprised, not angry.
- Celebrate (closed happy eyes, confetti): session complete, at 280 px, with a line for a 7, 30 or 100-day streak. Also level up and a finished deck.
- Sleepy (half-closed eyes, zzz): Home when the learner studied yesterday but not yet today.
- Sad (drooping ears, frown): Home when the learner missed yesterday.
- Grumpy (angry eyes, ears out): Home after 3 or more days without studying. A playful sulk, never an insult: his line asks where the learner has been.

Home picks the mood with `getDonkeyMood(lastStudyDate, now)` in `apps/mobile/src/utils/donkeyMood.ts`: grumpy, then sad, then sleepy, then neutral, the first match wins.

Mascot dial: Kids see Dunkey at 136px with speech bubbles on most screens. Adults see Dunkey at 96px, only on session start, streak and level moments, plus a 56px Dunkey under the flashcard deck that reacts to each card. Speech bubble: `glass-tint-sun` with `radius-xl`. Max about 6 words.

The drawing is black and white and the same in both themes: his face is filled white, so he stays readable on a dark surface. Dunkey is an original character. Do not reference, imitate or trace existing cartoon donkeys.

## TabBar

A floating glass bottom bar with four destinations: Home, Search, Library, Profile.

- Glass with `radius-xl`, inset `space-4` from the screen edges and above the home indicator.
- Active tab: solid `sun-400` pill with `on-sun` icon and label, the one yellow thing in the bar. Inactive: `ink-muted`. Icon plus label always, never icon only.

---

# Screens (target designs)

- Home: top row with streak chip (white, 1px border, yellow flame), level chip (neutral) and a yellow round + button. Title "Salam <name>, what will you listen to today?". A white bordered card with Dunkey, "3 cards are waiting · 2 min · +30 XP" and a yellow play button. Genre chips (active = yellow, others = outlined). "Continue listening" carousel with cover, title, ink progress bar, time left.
- Search: rounded neutral search field "Books, authors or a YouTube link". A row "Paste a YouTube link, we turn it into a book with a transcript". Genre chips. Two-column grid of covers with title and author.
- Library (Books): segmented control Books / Flashcards (neutral, active segment white). Filter chips All, Saved, In progress, Finished. Bordered rows: cover, title (Arabic right-to-left), author and length, a neutral status tag or an ink progress bar, and a neutral round sparkle button. Yellow floating + button opens a glass menu: Study flashcards, Add a flashcard, Add a book.
- Library (Flashcards): "3 due today" yellow chip and a yellow Study button. Two-column grid of white bordered cards: AI image with "AI" badge and a glass ⋯ button, the quote, optional translation, round listen and translate buttons. When the image service limit is hit, show a calm notice "Next free image in 4 min. We'll add it for you." with a clock icon, never red text.
- New flashcard: close button, title "New flashcard", dashed image slot "No picture yet", two buttons Choose photo (outlined) and Generate (yellow), "Word or sentence" text field, translation row, full-width yellow "Save card · +5 XP".
- Player: collapse and ⋯ buttons, "Chapter 3 of 8", cover with title and author. Live transcript (18/30 reading style), past text muted, current sentence ink. Selected text gets the Add to flashcards bar (yellow). Saved words underlined in yellow. Glass player at the bottom: ink scrubber, times, speed chip, skip back, yellow play/pause, skip forward, "12 cards" chip.
- Profile: card with Dunkey, name, level and yellow XP bar. Grouped neutral settings: Appearance (Theme Light / Dark / Auto, Kids mode switch), Listening (Speed, Skip back, Skip forward), Books & cards (Favourite genres, Translate cards to, Speech-to-text).

---

# Implementation in this repo

There is no UI library and no Tailwind. Everything is React Native `StyleSheet` styles reading the tokens above.

| Spec | Code |
| --- | --- |
| Colour, spacing, radius, type, shadow, size tokens | `apps/mobile/src/theme/tokens.ts` (camelCase names: `surface-0` is `surface0`, `ink-muted` is `inkMuted`) |
| Current theme (light or dark) | `useTheme()` in `apps/mobile/src/hooks/useTheme.ts` |
| Mascot dial (kids or adults) | `useAudience()` in `apps/mobile/src/hooks/useAudience.ts`, switched by Kids mode in Profile |
| Base components | `apps/mobile/src/components/ui/` (`Box`, `Text`, `Tap`, `Button`, `IconButton`, `Icon`, `Chip`, `Tag`, `Card`, `Glass`, `ProgressBar`, `SegmentedControl`, `TextField`, `Sheet`, `Menu`, `Screen`, `ScreenHeader`, `Spinner`, `Divider`, `Switch`, `ToastHost`) |
| Mascot | `apps/mobile/src/components/mascot/Dunkey.tsx`, `DonkeyMascot.tsx`, `SpeechBubble.tsx`, moods in `apps/mobile/src/utils/donkeyMood.ts` |
| Gamification | `apps/mobile/src/components/rewards/`, logic in `apps/mobile/src/utils/rewards.ts` and `apps/mobile/src/store/rewardStore.ts` |
| Review scheduling (Again / Hard / Good / Easy) | `apps/mobile/src/utils/srs.ts`, `apps/mobile/src/store/flashcardStore.ts` |
| Icons | `lucide-react-native`, one import per icon, drawn through `Icon` with a 2.2 stroke |

Differences from the spec, on purpose:

- iOS 26 and later keep Apple's native Liquid Glass tab bar and headers (`usesLiquidGlass`). The Dunkey glass tab bar with the yellow pill is used on Android and older iOS.
- Android has no live blur: glass layers use the stronger fill there.
- Toasts are drawn by the sonner-native package as white bordered cards at the top, not as glass. `info` is a calm notice, `error` is the only one in the danger colour.
- "Define" and the daily image quota are not built: they need services that are still open decisions.
- The selection bar sits above the player instead of floating over the selected words, because the native text selection does not report its position.
- The reader keeps its text settings (size, spacing, margins, font, page colour). Pages are Auto (follows the app theme), White, Beige, Dark (#121110) and Black (#000000, so an OLED screen turns its pixels off), the same in both themes (`readerPages` in tokens.ts). The red filter (`redFilter`, #e0261c) is for reading at night: it switches the page to Black and multiplies a red layer over the player and the read-aloud page, so the text turns red on black, like the phone's own colour filter. It is the only red in the app and never appears outside the reader.
