/**
 * The name Dunkey calls the learner by. Pure, so it is tested on its own
 * (tests/learnerName.test.mjs).
 */

/** Longest name shown in a greeting. */
const MAX_NAME_LENGTH = 30;

/**
 * The name typed in Profile, or else the first word of the account's name
 * ("Sara Benali" gives "Sara"), or `null` when neither is known.
 */
export const firstNameOf = (typedName: string, accountName: string | null | undefined): string | null => {
  const typed = typedName.trim();
  if (typed) return typed.slice(0, MAX_NAME_LENGTH);
  const account = (accountName ?? '').trim().split(/\s+/)[0] ?? '';
  return account ? account.slice(0, MAX_NAME_LENGTH) : null;
};

/** "Mzyan, Sara!" with a name, "Mzyan!" without. */
export const cheer = (word: string, name: string | null): string => (name ? `${word}, ${name}!` : `${word}!`);

/** "Salam Sara" with a name, "Salam" without. */
export const greet = (word: string, name: string | null): string => (name ? `${word} ${name}` : word);
