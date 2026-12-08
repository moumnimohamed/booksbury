import { File } from 'expo-file-system';

import { i18n } from '@/i18n/i18n';
import type { TextBook } from '@/types/textBook';
import { isAppLanguage, type AppLanguage } from '@/utils/appLanguage';
import { EpubError, parseEpub } from '@/utils/epub';
import { parsePlainText, type ParsedTextBook } from '@/utils/plainTextBook';

/** Bigger files are refused: a long novel is under 5 MB as EPUB, under 2 MB as text. */
const MAX_FILE_BYTES = 30 * 1024 * 1024;

export type ImportedText = {
  parsed: ParsedTextBook;
  source: TextBook['source'];
  /** The book's language when the file says it and the app has a voice for it. */
  language: AppLanguage | null;
};

export class TextImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TextImportError';
  }
}

const languageOf = (code: string | null): AppLanguage | null => {
  const base = code?.toLowerCase().split(/[-_]/)[0];
  return isAppLanguage(base) ? base : null;
};

const withoutExtension = (name: string): string => name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();

const epubErrorMessage = (error: unknown): string => {
  if (error instanceof EpubError && error.message === 'protected') return i18n.t('errors.epubProtected');
  return i18n.t('errors.epubUnreadable');
};

const ensureChapters = (imported: ImportedText): ImportedText => {
  if (imported.parsed.chapters.length === 0) throw new TextImportError(i18n.t('errors.textEmpty'));
  return imported;
};

/**
 * Turns a text file or pasted text into a text book ready to be added. The
 * text is read on the phone only: nothing is uploaded.
 */
export const textImportService = {
  /** Lets the user pick a .txt or .epub file. Resolves with `null` when the picker is closed. */
  async pickFile(): Promise<ImportedText | null> {
    // Imported on use: a development build made before the picker was added has no native side for it, and importing it there throws.
    const { getDocumentAsync } = await import('expo-document-picker').catch(() => {
      throw new TextImportError(i18n.t('errors.readAloudNeedsBuild'));
    });
    // Android does not know the EPUB type on every phone, so any file can be picked and the name decides.
    const result = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    if (result.canceled) return null;
    const asset = result.assets[0];
    if (!asset) return null;

    const name = asset.name.toLowerCase();
    const isEpub = name.endsWith('.epub') || asset.mimeType === 'application/epub+zip';
    const isText = name.endsWith('.txt') || asset.mimeType === 'text/plain';
    if (!isEpub && !isText) throw new TextImportError(i18n.t('errors.textFileType'));

    const file = new File(asset.uri);
    try {
      if ((asset.size ?? file.size ?? 0) > MAX_FILE_BYTES) throw new TextImportError(i18n.t('errors.textFileTooBig'));
      if (isEpub) {
        let parsed: ParsedTextBook;
        try {
          parsed = parseEpub(await file.bytes());
        } catch (error) {
          throw new TextImportError(epubErrorMessage(error));
        }
        if (!parsed.title) parsed = { ...parsed, title: withoutExtension(asset.name) };
        return ensureChapters({ parsed, source: 'epub', language: languageOf(parsed.language) });
      }
      const parsed = parsePlainText(await file.text(), withoutExtension(asset.name));
      return ensureChapters({ parsed, source: 'txt', language: null });
    } finally {
      // The picker copied the file into the cache: the chapters are stored separately once added.
      if (file.exists) file.delete();
    }
  },

  fromPastedText(text: string, title: string, author: string): ImportedText {
    return ensureChapters({ parsed: parsePlainText(text, title, author), source: 'paste', language: null });
  },
};
