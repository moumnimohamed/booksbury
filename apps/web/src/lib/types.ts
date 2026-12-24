export type Flashcard = {
  id: string;
  collectionId?: string | null;
  text: string;
  translation: string;
  translations?: Record<string, string>;
  bookTitle?: string;
  image?: string;
  imageFileId?: string | null;
  imageProvider?: string | null;
  createdAt: number;
  reviewedAt?: number;
  dueAt?: number;
  intervalDays?: number;
};

export type User = { uid: string; name: string; email: string };

export const seedCards: Flashcard[] = [
  { id: 'seed-1', text: 'serendipity', translation: 'a fortunate discovery by chance', bookTitle: 'Everyday English', image: 'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=900&q=80', createdAt: Date.now() - 1000 * 60 * 60 * 24 },
  { id: 'seed-2', text: 'The only way out is through.', translation: 'Progress comes from facing the difficult part.', bookTitle: 'Daily reflections', createdAt: Date.now() - 1000 * 60 * 60 * 12 },
  { id: 'seed-3', text: 'contemplation', translation: 'deep reflective thought', bookTitle: 'Words that matter', image: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=900&q=80', createdAt: Date.now() - 1000 * 60 * 60 * 3 },
];
