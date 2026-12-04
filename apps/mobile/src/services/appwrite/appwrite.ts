import { Account, Client, Functions, Storage, TablesDB } from 'react-native-appwrite';

/**
 * The Appwrite project of Dunkey, read once from `.env.local` (see
 * `.env.example`). They identify the project, they are not secrets: what
 * protects the data is the signed-in session plus the row and file
 * permissions (only the owner can read a card).
 */
export const APPWRITE_ENDPOINT = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT ?? '';
export const APPWRITE_PROJECT_ID = process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID ?? '';

/** The bundle id and package name registered as platforms in the Appwrite console. */
const APP_PLATFORM = 'com.booksbury.app';

export const isAppwriteConfigured = APPWRITE_ENDPOINT !== '' && APPWRITE_PROJECT_ID !== '';

export const appwriteClient = new Client();
if (isAppwriteConfigured) {
  appwriteClient.setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT_ID).setPlatform(APP_PLATFORM);
}

export const appwriteAccount = new Account(appwriteClient);
export const appwriteTables = new TablesDB(appwriteClient);
export const appwriteStorage = new Storage(appwriteClient);
export const appwriteFunctions = new Functions(appwriteClient);
