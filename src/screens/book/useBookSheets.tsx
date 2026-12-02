import { useState, type ReactNode } from 'react';

import { Sheet } from '@/components/ui/Sheet';
import type { Audiobook } from '@/types/audiobook';

import { ChaptersSheet } from './ChaptersSheet';
import { OptionsSheet } from './OptionsSheet';
import { ReaderMenuSheet } from './ReaderMenuSheet';
import { TextSearchSheet } from './TextSearchSheet';

export type BookSheetKind = 'chapters' | 'options' | 'reader' | 'search';

/**
 * One bottom sheet for a book screen. Its content switches between the
 * chapter list, the book options, the reader menu and the text search
 * without closing, so a menu that leads to another never stacks two sheets.
 */
export const useBookSheets = (book: Audiobook | undefined): { open: (kind: BookSheetKind) => void; sheet: ReactNode } => {
  const [sheetKind, setSheetKind] = useState<BookSheetKind | null>(null);
  const handleClose = (): void => setSheetKind(null);

  let content: ReactNode = null;
  if (book && sheetKind === 'chapters') content = <ChaptersSheet book={book} onClose={handleClose} />;
  if (book && sheetKind === 'options') content = <OptionsSheet book={book} onClose={handleClose} onOpen={setSheetKind} />;
  if (book && sheetKind === 'reader') content = <ReaderMenuSheet book={book} onOpen={setSheetKind} />;
  if (book && sheetKind === 'search') content = <TextSearchSheet book={book} onClose={handleClose} />;

  const sheet = (
    // The text settings keep the page visible, so changes can be seen as they are made.
    <Sheet isOpen={sheetKind !== null && book !== undefined} onClose={handleClose} isDimmed={sheetKind !== 'reader'}>
      {content}
    </Sheet>
  );

  return { open: setSheetKind, sheet };
};
