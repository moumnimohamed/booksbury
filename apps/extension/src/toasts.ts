import type { AddResult, Toast } from './messages';
import { MAX_CARD_TEXT } from '@booksbury/shared';

const SNIPPET_LENGTH = 70;

export const snippet = (text: string, length = SNIPPET_LENGTH): string => (text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text);

/** The in-page toast for the outcome of an add, shared by the right-click menu and the floating button. */
export const toastForResult = (result: AddResult): Toast => {
  if (result.ok) return { tone: 'success', title: 'Added to Dunkey', detail: `“${snippet(result.text)}”` };
  switch (result.reason) {
    case 'signed-out':
      return { tone: 'info', title: 'Sign in to Dunkey first', detail: 'Your card waits for you.' };
    case 'too-long':
      return { tone: 'info', title: 'Too long for a card', detail: `Keep it under ${MAX_CARD_TEXT.toLocaleString('en')} characters.` };
    case 'empty':
      return { tone: 'info', title: 'Select some text first' };
    case 'error':
      return { tone: 'error', title: 'Could not add the card', detail: result.message };
  }
};
