import { useState, type ReactNode } from 'react';

import { BottomSheet } from '@/components/ui/BottomSheet';
import type { Audiobook } from '@/types/audiobook';

import { ChaptersSheet } from './ChaptersSheet';
import { OptionsSheet } from './OptionsSheet';
import { ReaderMenuSheet } from './ReaderMenuSheet';
import { TextSearchSheet } from './TextSearchSheet';

export type BookSheetKind = 'chapters' | 'options' | 'reader' | 'search';

/**
 * One bottom sheet for a book screen. Its content switches between the
 * chapter list, the book options and the reader menu without closing, so a
 * menu that leads to another never stacks two sheets.
 */
export function useBookSheets(book: Audiobook | undefined): { open: (kind: BookSheetKind) => void; sheet: ReactNode } {
  const [kind, setKind] = useState<BookSheetKind | null>(null);
  const close = (): void => setKind(null);

  let content: ReactNode = null;
  if (book && kind === 'chapters') content = <ChaptersSheet book={book} onClose={close} />;
  if (book && kind === 'options') content = <OptionsSheet book={book} onClose={close} onOpen={setKind} />;
  if (book && kind === 'reader') content = <ReaderMenuSheet book={book} onOpen={setKind} />;
  if (book && kind === 'search') content = <TextSearchSheet book={book} onClose={close} />;

  const sheet = (
    <BottomSheet
      visible={kind !== null && book !== undefined}
      onClose={close}
      // The text settings keep the page visible, so changes can be seen as they are made.
      dim={kind !== 'reader'}
      maxHeight={kind === 'reader' ? 0.6 : 0.85}>
      {content}
    </BottomSheet>
  );

  return { open: setKind, sheet };
}
