import { strFromU8, unzipSync } from 'fflate';

import { normalizeText, type ParsedChapter, type ParsedTextBook } from './plainTextBook.ts';

export class EpubError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EpubError';
  }
}

/** A spine page shorter than this (a cover image, a blank page) is not a chapter. */
const MIN_CHAPTER_CHARS = 40;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  laquo: '«',
  raquo: '»',
  shy: '',
  copy: '©',
};

export const decodeEntities = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const value = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(value) && value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : '';
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
  });

/** Plain text of an XHTML page: one paragraph per block element, no markup. */
export const htmlToText = (html: string): string => {
  const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  const text = body
    .replace(/<(script|style|head|svg)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|section|article|tr|dd|dt|pre|figcaption)>/gi, '\n\n')
    .replace(/<(p|div|h[1-6]|li|blockquote|section|article|tr|dd|dt|pre)\b[^>]*>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  return normalizeText(decodeEntities(text));
};

/** Value of an attribute in an opening tag. */
const attribute = (tag: string, name: string): string | null => {
  const match = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return match ? (match[2] ?? match[3] ?? '') : null;
};

/** Opening tags named `name`, with or without a namespace prefix (`item`, `opf:item`). */
const tags = (xml: string, name: string): string[] => xml.match(new RegExp(`<(?:[\\w-]+:)?${name}\\b[^>]*>`, 'gi')) ?? [];

/** Text inside the first `name` element (`dc:title`, `title`). */
const elementText = (xml: string, name: string): string | null => {
  const match = new RegExp(`<(?:[\\w-]+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'i').exec(xml);
  if (!match) return null;
  const text = decodeEntities(match[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  return text || null;
};

/** Resolves `href` against the folder of `base` ("OEBPS/content.opf" + "text/ch1.xhtml"). */
export const resolvePath = (base: string, href: string): string => {
  const clean = safeDecode(href.split('#')[0]);
  if (clean.startsWith('/')) return clean.slice(1);
  const parts = base.split('/').slice(0, -1);
  for (const part of clean.split('/')) {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/');
};

const safeDecode = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/** Chapter titles from the EPUB 3 navigation page: file path -> first title pointing to it. */
const navTitles = (nav: string, navPath: string): Map<string, string> => {
  const titles = new Map<string, string>();
  const toc = /<nav\b[^>]*toc[^>]*>([\s\S]*?)<\/nav>/i.exec(nav)?.[1] ?? nav;
  for (const match of toc.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = attribute(` ${match[1]}`, 'href');
    const title = decodeEntities(match[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    if (!href || !title) continue;
    const path = resolvePath(navPath, href);
    if (!titles.has(path)) titles.set(path, title);
  }
  return titles;
};

/** Chapter titles from the EPUB 2 table of contents (toc.ncx). */
const ncxTitles = (ncx: string, ncxPath: string): Map<string, string> => {
  const titles = new Map<string, string>();
  for (const match of ncx.matchAll(/<navPoint\b[\s\S]*?<text>([\s\S]*?)<\/text>[\s\S]*?<content\b([^>]*)>/gi)) {
    const title = decodeEntities(match[1]).replace(/\s+/g, ' ').trim();
    const src = attribute(` ${match[2]}`, 'src');
    if (!src || !title) continue;
    const path = resolvePath(ncxPath, src);
    if (!titles.has(path)) titles.set(path, title);
  }
  return titles;
};

type ManifestItem = { href: string; mediaType: string; properties: string };

/**
 * Reads an EPUB file: title, author, language and one chapter per page of the
 * reading order. Pictures and styles are ignored. DRM-protected books cannot
 * be read (their pages are encrypted) and give no chapters.
 */
export const parseEpub = (bytes: Uint8Array): ParsedTextBook => {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new EpubError('not-a-zip');
  }
  const read = (path: string): string | null => (files[path] ? strFromU8(files[path]) : null);

  const container = read('META-INF/container.xml');
  const opfPath = container ? attribute(tags(container, 'rootfile')[0] ?? '', 'full-path') : null;
  const opf = opfPath ? read(opfPath) : null;
  if (!opfPath || !opf) throw new EpubError('no-package');
  if (files['META-INF/encryption.xml'] && /EncryptedData/i.test(read('META-INF/encryption.xml') ?? '')) {
    // Font obfuscation also uses encryption.xml, so only refuse when content pages are listed.
    if (/\.x?html/i.test(read('META-INF/encryption.xml') ?? '')) throw new EpubError('protected');
  }

  const manifest = new Map<string, ManifestItem>();
  for (const tag of tags(opf, 'item')) {
    const id = attribute(tag, 'id');
    const href = attribute(tag, 'href');
    if (id && href) {
      manifest.set(id, { href: resolvePath(opfPath, href), mediaType: attribute(tag, 'media-type') ?? '', properties: attribute(tag, 'properties') ?? '' });
    }
  }

  const navItem = [...manifest.values()].find((item) => item.properties.split(/\s+/).includes('nav'));
  const spineTag = tags(opf, 'spine')[0] ?? '';
  const ncxItem = manifest.get(attribute(spineTag, 'toc') ?? '') ?? [...manifest.values()].find((item) => item.mediaType === 'application/x-dtbncx+xml');
  const navPage = navItem ? read(navItem.href) : null;
  const ncxPage = ncxItem ? read(ncxItem.href) : null;
  let titles = navPage && navItem ? navTitles(navPage, navItem.href) : new Map<string, string>();
  if (titles.size === 0 && ncxPage && ncxItem) titles = ncxTitles(ncxPage, ncxItem.href);

  const chapters: ParsedChapter[] = [];
  for (const itemref of tags(opf, 'itemref')) {
    if (attribute(itemref, 'linear') === 'no') continue;
    const item = manifest.get(attribute(itemref, 'idref') ?? '');
    if (!item || item === navItem || !/html/i.test(item.mediaType)) continue;
    const page = read(item.href);
    if (!page) continue;
    const text = htmlToText(page);
    if (text.length < MIN_CHAPTER_CHARS) continue;
    const heading = elementText(page, 'h1') ?? elementText(page, 'h2') ?? elementText(page, 'h3');
    chapters.push({ title: titles.get(item.href) ?? heading, text });
  }

  return {
    title: elementText(opf, 'title') ?? '',
    author: elementText(opf, 'creator') ?? '',
    language: elementText(opf, 'language'),
    chapters,
  };
};
