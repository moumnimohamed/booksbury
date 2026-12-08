import assert from 'node:assert/strict';
import { test } from 'node:test';

import { strToU8, zipSync } from 'fflate';

import { EpubError, htmlToText, parseEpub, resolvePath } from '../src/utils/epub.ts';

const page = (heading, body) => `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title><style>p{}</style></head><body><h1>${heading}</h1>${body}</body></html>`;

const longParagraph = '<p>It was a bright cold day in April, and the clocks were striking thirteen.</p>';

const epubOf = (entries) => zipSync(Object.fromEntries(Object.entries(entries).map(([path, text]) => [path, strToU8(text)])));

const CONTAINER = '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';

const OPF = `<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>Le Petit Livre</dc:title>
    <dc:creator id="a">Jeanne Martin</dc:creator>
    <dc:language>fr-FR</dc:language>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="cover" href="text/cover.xhtml" media-type="application/xhtml+xml"/>
    <item id="c1" href="text/chapter%201.xhtml" media-type="application/xhtml+xml"/>
    <item id="c2" href="text/c2.xhtml" media-type="application/xhtml+xml"/>
    <item id="notes" href="text/notes.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="cover"/>
    <itemref idref="c1"/>
    <itemref idref="c2"/>
    <itemref idref="notes" linear="no"/>
  </spine>
</package>`;

const NAV = '<html><body><nav epub:type="toc"><ol><li><a href="text/chapter%201.xhtml#start">Premier chapitre</a></li></ol></nav></body></html>';

test('parseEpub reads the metadata and one chapter per page of the reading order', () => {
  const bytes = epubOf({
    'META-INF/container.xml': CONTAINER,
    'OEBPS/content.opf': OPF,
    'OEBPS/nav.xhtml': NAV,
    'OEBPS/text/cover.xhtml': page('', '<img src="cover.jpg"/>'),
    'OEBPS/text/chapter 1.xhtml': page('Ignored heading', longParagraph),
    'OEBPS/text/c2.xhtml': page('Deux &amp; trois', `${longParagraph}<p>Fin&nbsp;!</p>`),
    'OEBPS/text/notes.xhtml': page('Notes', longParagraph),
  });

  const book = parseEpub(bytes);

  assert.equal(book.title, 'Le Petit Livre');
  assert.equal(book.author, 'Jeanne Martin');
  assert.equal(book.language, 'fr-FR');
  assert.deepEqual(
    book.chapters.map((chapter) => chapter.title),
    ['Premier chapitre', 'Deux & trois'],
  );
  assert.match(book.chapters[1].text, /Fin !$/);
});

test('parseEpub takes the titles from toc.ncx in EPUB 2 books', () => {
  const opf = OPF.replace('properties="nav"', '').replace('<spine>', '<spine toc="ncx">').replace('</manifest>', '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/></manifest>');
  const ncx = '<ncx><navMap><navPoint id="n1"><navLabel><text>Chapter One</text></navLabel><content src="text/c2.xhtml"/></navPoint></navMap></ncx>';

  const book = parseEpub(
    epubOf({
      'META-INF/container.xml': CONTAINER,
      'OEBPS/content.opf': opf,
      'OEBPS/toc.ncx': ncx,
      'OEBPS/text/chapter 1.xhtml': page('Heading', longParagraph),
      'OEBPS/text/c2.xhtml': page('Other', longParagraph),
    }),
  );

  assert.deepEqual(
    book.chapters.map((chapter) => chapter.title),
    ['Heading', 'Chapter One'],
  );
});

test('parseEpub refuses a file that is not a zip', () => {
  assert.throws(() => parseEpub(strToU8('plain text')), EpubError);
});

test('htmlToText keeps paragraphs and line breaks and drops markup', () => {
  const text = htmlToText('<body><p>One <em>two</em></p><p>Three<br/>four &#8212; &#x41;</p><script>x()</script></body>');

  assert.equal(text, 'One two\n\nThree\nfour — A');
});

test('resolvePath follows relative folders and decodes the address', () => {
  assert.equal(resolvePath('OEBPS/content.opf', '../Images/a%20b.png'), 'Images/a b.png');
  assert.equal(resolvePath('OEBPS/text/nav.xhtml', 'c1.xhtml#x'), 'OEBPS/text/c1.xhtml');
});
