/** The message of an error for the user, or `fallback` when it has none. */
export const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message.length > 0 ? error.message : fallback;
