/**
 * `true` while the covers of the suggested books are being painted by hand:
 * each suggestion card on Home and Search shows a paint button, and each new
 * cover replaces the shared one in Appwrite for every learner. Set it to
 * `false` once the covers are done, and run `npm run appwrite:setup` with
 * ALLOW_SUGGESTION_COVER_EDITS set to `false`, so nobody can change them.
 */
export const CAN_EDIT_SUGGESTION_COVERS = true;
