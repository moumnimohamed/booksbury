import { create } from 'zustand';

/** The signed-in learner, as the app shows it. */
export type SignedInUser = {
  uid: string;
  name: string | null;
  email: string | null;
  photoUrl: string | null;
};

type AuthState = {
  user: SignedInUser | null;
  /** `false` until the saved session has been read at launch. */
  isAuthReady: boolean;
  /** The sign-in sheet is open, asked for by an action that needs an account. */
  isSignInSheetOpen: boolean;
  /** Why the sheet was opened, shown in it: "Sign in to play books". */
  signInReason: string | null;
  /** What the learner was doing when the sheet opened: done right after signing in. */
  pendingAction: (() => void) | null;
};

type AuthActions = {
  setUser: (user: SignedInUser | null) => void;
  openSignInSheet: (reason: string | null, pendingAction?: () => void) => void;
  closeSignInSheet: () => void;
};

/**
 * Who is signed in (with Google, through Appwrite). Filled by
 * authService.ts, which also keeps the last user for offline launches.
 */
export const useAuthStore = create<AuthState & AuthActions>()((set) => ({
  user: null,
  isAuthReady: false,
  isSignInSheetOpen: false,
  signInReason: null,
  pendingAction: null,
  setUser: (user) => set({ user, isAuthReady: true }),
  openSignInSheet: (signInReason, pendingAction) => set({ isSignInSheetOpen: true, signInReason, pendingAction: pendingAction ?? null }),
  closeSignInSheet: () => set({ isSignInSheetOpen: false, signInReason: null, pendingAction: null }),
}));

/**
 * Runs `action` when someone is signed in. Otherwise opens the sign-in sheet
 * with `reason`, and runs `action` once the learner has signed in. Playing
 * audio, adding a card and selecting text need an account; browsing does not.
 */
export const requireAccount = (reason: string, action: () => void): void => {
  const { user, openSignInSheet } = useAuthStore.getState();
  if (user) {
    action();
    return;
  }
  openSignInSheet(reason, action);
};
