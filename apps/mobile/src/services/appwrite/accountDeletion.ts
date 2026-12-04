import { appwriteFunctions, isAppwriteConfigured } from './appwrite';
import { deleteAllCards } from './flashcardSync';

/** The Appwrite Function that deletes the learner's other data and the account itself. */
const DELETE_ACCOUNT_FUNCTION_ID = 'delete-account';

export class AccountDeletionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountDeletionError';
  }
}

/**
 * Deletes the signed-in learner's account and everything in it, for good:
 * first their flashcards and pictures (with their own session, the only one
 * that can find exactly their cards), then the `delete-account` function
 * removes their progress, history, stats and settings and the account. The
 * phone is cleared by the caller afterwards, once this has worked.
 */
export const deleteAccount = async (): Promise<void> => {
  if (!isAppwriteConfigured) throw new AccountDeletionError('Accounts are not set up in this build.');
  try {
    await deleteAllCards();
  } catch (error) {
    throw new AccountDeletionError(`Your cards could not be deleted. ${error instanceof Error ? error.message : ''}`.trim());
  }
  const execution = await appwriteFunctions.createExecution({ functionId: DELETE_ACCOUNT_FUNCTION_ID, async: false });
  if (execution.status !== 'completed' || execution.responseStatusCode !== 200) {
    throw new AccountDeletionError('Your account could not be deleted. Check your connection and try again.');
  }
};
