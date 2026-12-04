/** The Chrome extension's web page. Empty until it is published: the Home card then says it is coming soon. */
export const EXTENSION_WEBSITE_URL = '';

/** How the Chrome extension works, told the same way in the onboarding and on Home. */
export const EXTENSION_STEPS = [
  { title: 'Click to save', detail: 'Double-click a word or select a phrase on any website, then tap the yellow button.' },
  { title: 'Practice with flashcards', detail: 'Every word you save waits in your flashcards, ready whenever you want.' },
  { title: 'See it in a picture', detail: 'AI paints a picture for each card, and a flip shows its translation.' },
] as const;
