import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Folder, FolderPlus, Trash2, Upload, X } from 'lucide-react';
import {
  DEFAULT_COLLECTION_ID, MAX_COLLECTION_NAME, cardsInCollection, cleanCollectionName,
  nameTaken, type CardCollection,
} from '@booksbury/shared';
import { CsvError, MAX_COLLECTION_CARDS, MAX_CSV_BYTES, csvTranslationLanguage, parseCardCsv, planImport, type CsvCard } from '@booksbury/shared/csv';
import { createCollection, importRemoteCards, isAppwriteConfigured, loadRemoteCards } from '@/lib/appwrite';
import { loadCards } from '@/lib/storage';
import type { Flashcard } from '@/lib/types';
import styles from './Collections.module.css';

export const translationLanguages = { en: 'English', fr: 'French', ar: 'Arabic', es: 'Spanish' };
type Selection = { choices: CardCollection[]; selected: string; choose: (id: string) => void };
type Props = Selection & {
  uid: string;
  cards: Flashcard[];
  counts: ReadonlyMap<string, number>;
  cardsLoading: boolean;
  language: string;
  onCreate: (item: CardCollection) => void;
  onImport: (id: string, cards: Flashcard[], failed: boolean) => void;
  onDelete: (id: string, progress: (done: number, total: number) => void) => Promise<void>;
};

export function CollectionSelect({ choices, selected, choose }: Selection) {
  return (
    <label>
      Collection
      <select className={styles.select} value={selected} onChange={(event) => choose(event.target.value)}>
        {choices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
  );
}

function Dialog({ title, children, busy, close }: { title: string; children: ReactNode; busy: boolean; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="dialog-title" onCancel={(event) => {
      event.preventDefault();
      if (!busy) close();
    }}>
      <div className="modal-header">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-btn" type="button" aria-label="Close" disabled={busy} onClick={close}><X size={20} /></button>
      </div>
      {children}
    </dialog>
  );
}

function describeCsvError(error: unknown) {
  if (!(error instanceof CsvError)) return 'Could not read this file. Choose a UTF-8 CSV file.';
  switch (error.issue) {
    case 'empty': return 'This CSV has no cards.';
    case 'limit': return 'Choose a file up to 1 MB with at most 250 cards.';
    case 'missing': return `Row ${error.row} is missing the card text.`;
    case 'length': return `Row ${error.row} exceeds 2,000 characters in a field.`;
    case 'format': return `Check row ${error.row}. Use text/translation or front/back columns and quote fields containing commas.`;
  }
}

function ImportDialog({ uid, choices, cards, selected, language, close, finish }: Pick<Props, 'uid' | 'choices' | 'cards' | 'selected' | 'language'> & {
  close: () => void;
  finish: (id: string, added: Flashcard[], error: unknown) => void;
}) {
  const [destination, setDestination] = useState(selected);
  const [translateTo, setTranslateTo] = useState(language);
  const [rows, setRows] = useState<CsvCard[]>([]);
  const [fileName, setFileName] = useState('');
  const [previewPage, setPreviewPage] = useState(0);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [rateLimitWait, setRateLimitWait] = useState<number | null>(null);
  const [destinationCards, setDestinationCards] = useState<Flashcard[]>(cards);
  const [destinationStatus, setDestinationStatus] = useState<'loading' | 'ready' | 'error'>('ready');
  const [destinationRevision, setDestinationRevision] = useState(0);
  const busy = done !== null;
  const { fresh, skipped } = planImport(rows, destinationCards.map((card) => ({
    text: card.text,
    translation: card.translations?.[translateTo] ?? (card.translations ? '' : card.translation),
  })));
  const overCollectionLimit = destinationCards.length + fresh.length > MAX_COLLECTION_CARDS;

  useEffect(() => {
    if (destination === selected) { setDestinationCards(cards); setDestinationStatus('ready'); return; }
    let active = true;
    setDestinationStatus('loading');
    const request = isAppwriteConfigured ? loadRemoteCards(destination) : Promise.resolve(cardsInCollection(loadCards(), destination));
    request.then((items) => {
      if (!active) return;
      setDestinationCards(items);
      setDestinationStatus('ready');
      setPreviewPage(0);
    }).catch(() => { if (active) setDestinationStatus('error'); });
    return () => { active = false; };
  }, [destination, selected, cards, destinationRevision]);

  async function preview(file?: File) {
    setError('');
    setRows([]);
    setFileName('');
    setPreviewPage(0);
    if (!file) return;
    setReading(true);
    try {
      if (!/\.csv$/i.test(file.name)) throw new Error();
      if (file.size > MAX_CSV_BYTES) throw new CsvError('limit');
      const parsed = parseCardCsv(await file.text());
      setRows(parsed);
      setFileName(file.name);
      setTranslateTo(csvTranslationLanguage(parsed, language));
    } catch (cause) {
      setError(describeCsvError(cause));
    } finally {
      setReading(false);
    }
  }

  async function confirm() {
    if (busy || destinationStatus !== 'ready' || !fresh.length) return;
    if (overCollectionLimit) { setError('A collection can hold up to 250 cards. Remove cards or choose another collection.'); return; }
    setDone(0);
    if (isAppwriteConfigured) {
      const cardsToSave: Flashcard[] = fresh.map((row) => ({ ...row,
        collectionId: destination === DEFAULT_COLLECTION_ID ? null : destination,
        id: crypto.randomUUID(), createdAt: Date.now(),
      }));
      try {
        const result = await importRemoteCards(cardsToSave, translateTo,
          (completed) => { setDone(completed); setRateLimitWait(null); },
          (seconds) => setRateLimitWait(seconds || null));
        finish(destination, result.saved.reverse(), result.error);
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not import cards.'); setDone(null); }
      return;
    }
    const saved = fresh.map((row): Flashcard => ({ ...row,
      collectionId: destination === DEFAULT_COLLECTION_ID ? null : destination,
      id: crypto.randomUUID(), createdAt: Date.now(), translations: { [translateTo]: row.translation },
    }));
    finish(destination, saved.reverse(), null);
  }

  return (
    <Dialog title="Import CSV" close={close} busy={busy}>
      <fieldset disabled={busy} className={styles.fields}>
        <CollectionSelect choices={choices} selected={destination} choose={(id) => {
          setDestination(id);
          setDestinationCards(id === selected ? cards : []);
          setDestinationStatus(id === selected ? 'ready' : 'loading');
          setPreviewPage(0);
        }} />
        <label>
          Translation language
          <select className={styles.select} value={translateTo} onChange={(event) => { setTranslateTo(event.target.value); setPreviewPage(0); }}>
            {Object.entries(translationLanguages).map(([code, name]) => <option value={code} key={code}>{name}</option>)}
          </select>
        </label>
        <label className={styles.file}>
          CSV file
          <input type="file" accept=".csv,text/csv" disabled={reading} onChange={(event) => void preview(event.target.files?.[0])} />
        </label>
        <p className="muted">
          Use <b>text/translation</b> or <b>front/back</b> columns. Extra columns are ignored. Up to 250 cards or 1 MB.{' '}
          <a href="/flashcards.csv" download>Download example</a>
        </p>
      </fieldset>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {destinationStatus === 'loading' && <p role="status">Loading cards in the destination collection…</p>}
      {destinationStatus === 'error' && <p role="alert" className={styles.error}>Could not load destination cards. <button type="button" onClick={() => setDestinationRevision((revision) => revision + 1)}>Retry</button></p>}
      {rateLimitWait !== null && <p role="status">Appwrite is busy. Waiting about {rateLimitWait} seconds, then saving will continue.</p>}
      {rows.length > 0 && destinationStatus === 'ready' && (
        <div aria-live="polite">
          <strong>{fileName}: {fresh.length} to save · {skipped} duplicates skipped</strong>
          <p className="muted">{destinationCards.length} / {MAX_COLLECTION_CARDS} cards in this collection.</p>
          {overCollectionLimit && <p className={styles.error} role="alert">A collection can hold up to 250 cards. Remove cards or choose another collection.</p>}
          <p className="muted">Previewing {translationLanguages[translateTo as keyof typeof translationLanguages] ?? translateTo} translations. Nothing is saved until you click Save cards.</p>
          <div className={styles.previewList}>
          {fresh.slice(previewPage * 20, (previewPage + 1) * 20).map((row, index) => (
            <div key={previewPage * 20 + index} className={styles.preview}>
              <span dir="auto">{row.text}</span><span dir="auto">{row.translation}</span>
            </div>
          ))}
          </div>
          {fresh.length > 20 && <div className={styles.previewPages}>
            <button type="button" className="secondary-btn" disabled={previewPage === 0 || busy} onClick={() => setPreviewPage((page) => page - 1)}>Previous</button>
            <span>{previewPage + 1} / {Math.ceil(fresh.length / 20)}</span>
            <button type="button" className="secondary-btn" disabled={(previewPage + 1) * 20 >= fresh.length || busy} onClick={() => setPreviewPage((page) => page + 1)}>Next</button>
          </div>}
        </div>
      )}
      <div className="modal-footer">
        <button type="button" className="secondary-btn" disabled={busy} onClick={close}>Cancel</button>
        <button type="button" className="primary-btn" disabled={busy || reading || destinationStatus !== 'ready' || !fresh.length || overCollectionLimit} onClick={confirm}>
          {busy ? `Saving ${done} / ${fresh.length}` : `Save ${fresh.length} cards`}
        </button>
      </div>
    </Dialog>
  );
}

export function CollectionBar({ uid, cards, counts, cardsLoading, choices, selected, choose, language, onCreate, onImport, onDelete }: Props) {
  const [mode, setMode] = useState<'new' | 'csv' | 'delete' | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState<{ done: number; total: number } | null>(null);
  const clean = cleanCollectionName(name);
  const taken = nameTaken(choices, clean);
  const close = () => setMode(null);

  async function create() {
    if (!clean || busy || taken) return;
    setBusy(true);
    try {
      onCreate(await createCollection(uid, clean));
      close();
    } catch (cause) {
      setError((cause as { code?: number })?.code === 404
        ? 'Collections need a one-time Appwrite update. Ask the project owner to run npm run appwrite:collections.'
        : 'Could not create this collection. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (selected === DEFAULT_COLLECTION_ID || busy || cardsLoading) return;
    const collectionName = choices.find((item) => item.id === selected)?.name ?? 'Collection';
    const cardCount = counts.get(selected) ?? 0;
    setBusy(true);
    setError('');
    try {
      await onDelete(selected, (done, total) => setDeleteProgress({ done, total }));
      setNotice(`Deleted ${collectionName} and ${cardCount} cards.`);
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete this collection. Try again.');
    } finally {
      setBusy(false);
      setDeleteProgress(null);
    }
  }

  return (
    <section className={styles.bar} aria-label="Flashcard collections">
      <div className={styles.actions}>
        <h2>Collections</h2>
        <button className="secondary-btn" onClick={() => { setName(''); setError(''); setNotice(''); setMode('new'); }}>
          <FolderPlus size={17} /> New collection
        </button>
        <button className="secondary-btn" disabled={cardsLoading} onClick={() => { setNotice(''); setMode('csv'); }}>
          <Upload size={17} /> Import CSV
        </button>
      </div>
      <div className={styles.choices}>
        {choices.map((item) => (
          <button key={item.id} aria-pressed={selected === item.id}
            title={`${item.name}${counts.has(item.id) ? ` · ${counts.get(item.id)} cards` : ' · card count loads when opened'}`}
            onClick={() => { setNotice(''); if (selected !== item.id) choose(item.id); }}>
            <Folder size={18} /><span>{item.name}</span><b>{counts.get(item.id) ?? '—'}</b>
          </button>
        ))}
      </div>
      {selected !== DEFAULT_COLLECTION_ID && <button className={styles.deleteCollection} type="button" disabled={cardsLoading}
        onClick={() => { setError(''); setNotice(''); setDeleteProgress(null); setMode('delete'); }}>
        <Trash2 size={16} /> Delete selected collection
      </button>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      {mode === 'new' && (
        <Dialog title="New collection" busy={busy} close={close}>
          <form onSubmit={(event) => { event.preventDefault(); void create(); }}>
            <label>Collection name
              <input className={styles.select} autoFocus required maxLength={MAX_COLLECTION_NAME} value={name}
                placeholder="e.g. French vocabulary" disabled={busy} onChange={(event) => setName(event.target.value)} />
            </label>
            {(taken || error) && <p role="alert" className={styles.error}>{taken ? 'Choose a different name.' : error}</p>}
            <div className="modal-footer">
              <button className="secondary-btn" type="button" disabled={busy} onClick={close}>Cancel</button>
              <button className="primary-btn" type="submit" disabled={!clean || busy || taken}>Create collection</button>
            </div>
          </form>
        </Dialog>
      )}
      {mode === 'csv' && (
        <ImportDialog uid={uid} cards={cards} choices={choices} selected={selected} language={language} close={close}
          finish={(id, added, failure) => {
            onImport(id, added, !!failure);
            setNotice(failure ? (String((failure as { message?: string })?.message ?? failure).includes('250 cards')
              ? `Imported ${added.length}. This collection has reached the 250-card limit.`
              : `Imported ${added.length} before the upload stopped. Check your connection and retry the file. Already saved cards will be skipped.`)
              : `Imported ${added.length} into ${choices.find((item) => item.id === id)?.name}.`);
            close();
          }} />
      )}
      {mode === 'delete' && <Dialog title="Delete collection?" busy={busy} close={close}>
        <p>Delete <strong>{choices.find((item) => item.id === selected)?.name}</strong> and all {counts.get(selected) ?? 0} cards in it? This cannot be undone.</p>
        {deleteProgress && <p role="status">Deleting cards: {deleteProgress.done} / {deleteProgress.total}</p>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <div className="modal-footer">
          <button className="secondary-btn" type="button" disabled={busy} onClick={close}>Cancel</button>
          <button className="primary-btn" type="button" disabled={busy} onClick={() => void remove()}>
            <Trash2 size={16} /> {busy ? 'Deleting…' : 'Delete collection and cards'}
          </button>
        </div>
      </Dialog>}
    </section>
  );
}
