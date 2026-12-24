'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_COLLECTION_ID, cardsInCollection, collectionChoices, collectionIdOf, type CardCollection } from '@booksbury/shared';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import {
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  ImagePlus,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { loadCards, saveCards, loadCollections, saveCollections, loadPreferences, savePreferences } from '@/lib/storage';
import { loadImageSettings, orderedProviders, saveImageSettings, type ImageProviderInfo, type ImageSettings } from '@/lib/imageSettings';
import { ImageProvidersFailed, tryImageProviders } from '@/lib/imageFallback';
import type { Flashcard, User } from '@/lib/types';
import {
  appwriteUser,
  imageAuthToken,
  deleteRemoteCard,
  deleteRemoteCollection,
  isAppwriteConfigured,
  loadRemoteCards,
  loadRemoteCollections,
  logout,
  saveRemoteCard,
  saveReview,
} from '@/lib/appwrite';
import { AuthScreen } from './AuthScreen';
import { CollectionBar, CollectionSelect, translationLanguages } from './Collections';
import { ImageAiSettings } from './ImageAiSettings';

type View = 'study' | 'cards' | 'settings';
type FormState = { id?: string; collectionId: string; text: string; translation: string; bookTitle: string; image: string; imageProvider?: string | null };
const emptyForm: FormState = { collectionId: DEFAULT_COLLECTION_ID, text: '', translation: '', bookTitle: '', image: '' };

export function FlashcardsApp() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(isAppwriteConfigured);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    if (!isAppwriteConfigured) return;
    let active = true;
    appwriteUser()
      .then((account) => {
        if (active) setUser(account);
      })
      .catch(() => {
        if (active)
          setSessionError(
            'Could not check your session. Check your connection and the Appwrite web platform for this hostname.',
          );
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!user) {
    return <AuthScreen checking={checking} sessionError={sessionError} onSignedIn={setUser} />;
  }

  async function signOut() {
    try {
      await logout();
      setSessionError('');
      setUser(null);
    } catch {
      window.alert('Could not sign out. Check your connection and try again.');
    }
  }

  return <Library user={user} signOut={signOut} />;
}

function Library({ user, signOut }: { user: User; signOut: () => Promise<void> }) {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [collections, setCollections] = useState<CardCollection[]>([]);
  const [selected, setSelected] = useState(DEFAULT_COLLECTION_ID);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [cardsStatus, setCardsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [deckRevision, setDeckRevision] = useState(0);
  const [counts, setCounts] = useState<Map<string, number>>(() => new Map());
  const [view, setView] = useState<View>('cards');
  const [form, setForm] = useState<FormState>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [settings, setSettings] = useState(() => loadPreferences(user.uid, user.name));
  const [systemDark, setSystemDark] = useState(false);
  const [studied, setStudied] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatingCards, setGeneratingCards] = useState<string[]>([]);
  const [imageNotice, setImageNotice] = useState('');
  const [providers, setProviders] = useState<ImageProviderInfo[]>([]);
  const [providerError, setProviderError] = useState('');
  const [imageSettings, setImageSettings] = useState<ImageSettings>(() => loadImageSettings(user.uid));

  useEffect(() => { saveImageSettings(user.uid, imageSettings); }, [user.uid, imageSettings]);
  useEffect(() => { savePreferences(user.uid, settings); }, [user.uid, settings]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    void fetch('/api/image').then(async (response) => {
      if (!response.ok) throw new Error('Could not load image AIs.');
      setProviders(await response.json() as ImageProviderInfo[]);
    }).catch(() => setProviderError('Could not load image AIs. Refresh to retry.'));
  }, []);

  useEffect(() => {
    if (status !== 'loading') return;
    let active = true;
    const request = isAppwriteConfigured
      ? loadRemoteCollections()
      : Promise.resolve(loadCollections());
    request
      .then((groups) => {
        if (!active) return;
        setCollections(groups);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [status]);

  useEffect(() => {
    if (status !== 'ready') return;
    let active = true;
    setCardsStatus('loading');
    const request = isAppwriteConfigured
      ? loadRemoteCards(selected)
      : Promise.resolve(cardsInCollection(loadCards(), selected));
    request.then((items) => {
      if (!active) return;
      setCards(items);
      setCardsStatus('ready');
    }).catch(() => { if (active) setCardsStatus('error'); });
    return () => { active = false; };
  }, [selected, status, deckRevision]);

  useEffect(() => {
    if (cardsStatus !== 'ready') return;
    setCounts((previous) => new Map(previous).set(selected, cards.length));
    if (!isAppwriteConfigured) saveCards([...loadCards().filter((card) => collectionIdOf(card) !== selected), ...cards]);
  }, [cards, cardsStatus, selected]);

  useEffect(() => {
    if (!isAppwriteConfigured && status === 'ready') saveCollections(collections);
  }, [collections, status]);

  useEffect(() => {
    if (!isAppwriteConfigured || status !== 'ready') return;
    let active = true;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      void Promise.all([loadRemoteCards(selected), loadRemoteCollections()])
        .then(([remoteCards, remoteCollections]) => {
          if (!active) return;
          setCards(remoteCards);
          setCollections(remoteCollections);
        })
        .catch(() => {
          // Keep the visible library when the network is temporarily unavailable.
        });
    };
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [status, selected]);

  useEffect(() => {
    if (!showMobileNav) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setShowMobileNav(false); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [showMobileNav]);

  useEffect(() => {
    if (status !== 'ready' || selected === DEFAULT_COLLECTION_ID || collections.some((item) => item.id === selected)) return;
    setCardsStatus('loading');
    setCards([]);
    setSelected(DEFAULT_COLLECTION_ID);
  }, [collections, selected, status]);

  if (status !== 'ready') {
    return (
      <main className="content">
        <div className="empty-state">
          <h2 role="status">{status === 'loading' ? 'Loading your collections…' : 'Could not load your collections.'}</h2>
          {status === 'error' && (
            <button className="primary-btn" onClick={() => setStatus('loading')}>
              Try again
            </button>
          )}
          <button className="secondary-btn" onClick={signOut}>
            Sign out
          </button>
        </div>
      </main>
    );
  }

  const choices = collectionChoices(collections, 'Default');
  const choose = (id: string) => {
    if (id !== selected) {
      setCardsStatus('loading');
      setCards([]);
      setCounts((previous) => { const next = new Map(previous); next.delete(id); return next; });
    }
    setSelected(id);
    setStudied([]);
    setShowTranslation(false);
    setImageNotice('');
  };
  const visible = cards;
  const dueCards = visible.filter((card) => !studied.includes(card.id) && (!card.dueAt || card.dueAt <= Date.now()));
  const current = dueCards[0];
  const openNew = () => {
    setForm({ ...emptyForm, collectionId: selected });
    setImageNotice('');
    setShowForm(true);
  };
  const openEdit = (card: Flashcard) => {
    setImageNotice('');
    setForm({
      id: card.id,
      collectionId: collectionIdOf(card),
      text: card.text,
      translation: card.translation,
      bookTitle: card.bookTitle ?? '',
      image: card.image ?? '',
      imageProvider: card.imageProvider,
    });
    setShowForm(true);
  };
  const saveForm = async () => {
    if (saving || !form.text.trim()) return;
    const previous = cards.find((card) => card.id === form.id);
    const card = {
      ...previous,
      id: form.id || crypto.randomUUID(),
      collectionId: form.collectionId === DEFAULT_COLLECTION_ID ? null : form.collectionId,
      text: form.text.trim(),
      translation: form.translation.trim(),
      bookTitle: form.bookTitle.trim(),
      image: form.image.trim() || undefined,
      imageProvider: form.imageProvider,
      createdAt: previous?.createdAt ?? Date.now(),
    };
    setSaving(true);
    try {
      const saved = await saveRemoteCard(card, previous, settings.language, user.uid);
      if (!isAppwriteConfigured) saveCards([saved, ...loadCards().filter((item) => item.id !== saved.id)]);
      if (form.collectionId === selected) {
        setCards((items) => (previous ? items.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...items]));
      } else {
        setCounts((current) => new Map(current).set(selected, Math.max(0, cards.length - (previous ? 1 : 0))));
        choose(form.collectionId);
      }
      setView('cards');
      setShowForm(false);
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Could not save this card.');
    } finally {
      setSaving(false);
    }
  };
  const removeCard = async (id: string) => {
    if (!window.confirm('Delete this flashcard from your library?')) return;
    try {
      await deleteRemoteCard(id, cards.find((card) => card.id === id)?.imageFileId);
      setCards((items) => items.filter((card) => card.id !== id));
    } catch {
      window.alert('Could not delete this card. Please try again.');
    }
  };
  const review = (remembered: boolean) => {
    if (!current) return;
    const interval = remembered ? Math.max(3, (current.intervalDays ?? 0) * 2) : 0;
    const reviewed = {
      ...current,
      reviewedAt: Date.now(),
      intervalDays: interval,
      dueAt: Date.now() + interval * 86400000,
    };
    setCards((items) => items.map((card) => (card.id === current.id ? reviewed : card)));
    void saveReview(reviewed).catch(() => window.alert('This review could not be saved to your account.'));
    setShowTranslation(false);
    setStudied((ids) => [...ids, current.id]);
  };
  const generateForText = async (text: string) => {
    const available = providers.length ? providers : await fetch('/api/image').then(async (response) => {
      if (!response.ok) throw new Error('Could not load image AIs.');
      const found = await response.json() as ImageProviderInfo[];
      setProviders(found);
      return found;
    });
    const ordered = orderedProviders(available, imageSettings.order);
    const eligible = ordered.filter((provider) => (!settings.kidsMode || provider.hasSafeFilter)
      && (provider.group === 'free' || !!imageSettings.keys[provider.id]));
    if (!eligible.length) throw new Error('No image AI is available. Connect a provider or turn off Kids mode.');
    let jwt = await imageAuthToken();
    try {
      const { result, failures } = await tryImageProviders(eligible, async (provider) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 240_000);
        try {
          const send = () => fetch('/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Booksbury-JWT': jwt },
            signal: controller.signal,
            body: JSON.stringify({ text, isSafe: settings.kidsMode,
              ordered: [{ id: provider.id, key: imageSettings.keys[provider.id] }] }),
          });
          let response = await send();
          if (response.status === 401) { jwt = await imageAuthToken(); response = await send(); }
          const result = await response.json() as { image?: string; provider?: string; error?: string };
          if (!response.ok || !result.image) throw new Error(result.error || 'No image returned.');
          return result;
        } finally { clearTimeout(timeout); }
      }, (provider, index, total) => setImageNotice(`Trying ${index} of ${total}: ${provider.name}…`));
      setImageNotice(`Painted by ${result.provider}.${failures.length ? ` Earlier AIs failed: ${failures.slice(0, 3).map((failure) => `${failure.provider}: ${failure.message}`).join(' · ')}${failures.length > 3 ? ` and ${failures.length - 3} more` : ''}` : ''}`);
      return result;
    } catch (cause) {
      if (cause instanceof ImageProvidersFailed) throw new Error(`${cause.message} ${cause.failures.slice(0, 3).map((failure) => `${failure.provider}: ${failure.message}`).join(' · ')}${cause.failures.length > 3 ? ` and ${cause.failures.length - 3} more` : ''}`);
      throw cause;
    }
  };
  const generateImage = async () => {
    if (!form.text.trim() || generating) return;
    setGenerating(true);
    setImageNotice('');
    try {
      const result = await generateForText(form.text.trim());
      setForm((state) => ({ ...state, image: result.image!, imageProvider: result.provider }));
    } catch (cause) { setImageNotice(cause instanceof Error ? cause.message : 'Could not generate an image.'); }
    finally { setGenerating(false); }
  };
  const generateCardImage = async (card: Flashcard) => {
    if (generatingCards.includes(card.id)) return;
    setGeneratingCards((ids) => [...ids, card.id]);
    setImageNotice('');
    try {
      const result = await generateForText(card.text);
      const saved = await saveRemoteCard({ ...card, image: result.image, imageProvider: result.provider }, card, settings.language, user.uid);
      setCards((items) => items.map((item) => item.id === card.id ? saved : item));
    } catch (cause) { setImageNotice(cause instanceof Error ? cause.message : 'Could not save the generated image.'); }
    finally { setGeneratingCards((ids) => ids.filter((id) => id !== card.id)); }
  };

  return (
    <div className="app-shell" data-theme={settings.theme === 'Dark' || (settings.theme === 'System' && systemDark) ? 'dark' : 'light'}>
      {showMobileNav && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setShowMobileNav(false)} />}
      <aside className={showMobileNav ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <img className="brand-logo" src="/booksbury-icon.png" alt="" />
          <span>booksbury</span>
          <button className="icon-btn mobile-only nav-close" aria-label="Close menu" onClick={() => setShowMobileNav(false)}><X size={20} /></button>
        </div>
        <div className="profile-mini">
          <div className="avatar">{user.name[0].toUpperCase()}</div>
          <div>
            <strong>{settings.displayName || user.name}</strong>
            <small>{user.email}</small>
          </div>
        </div>
        <nav>
          <NavButton
            active={view === 'study'}
            icon={<Zap size={18} />}
            label="Study deck"
            onClick={() => {
              setView('study');
              setShowMobileNav(false);
            }}
          />
          <NavButton
            active={view === 'cards'}
            icon={<BookOpen size={18} />}
            label="My flashcards"
            onClick={() => {
              setView('cards');
              setShowMobileNav(false);
            }}
            badge={cardsStatus === 'ready' ? cards.length : undefined}
          />
          <NavButton
            active={view === 'settings'}
            icon={<Settings size={18} />}
            label="Settings"
            onClick={() => {
              setView('settings');
              setShowMobileNav(false);
            }}
          />
        </nav>
        <div className="sidebar-bottom">
          <button className="logout" onClick={signOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <button className="icon-btn mobile-only" aria-label="Open menu" onClick={() => setShowMobileNav(true)}>
            <Menu />
          </button>
          <div>
            <p className="eyebrow">
              {view === 'study' ? 'YOUR DAILY PRACTICE' : view === 'cards' ? 'YOUR LIBRARY' : 'YOUR ACCOUNT'}
            </p>
            <h1>{view === 'study' ? 'Ready to learn?' : view === 'cards' ? 'My flashcards' : 'Settings'}</h1>
          </div>
          <div className="top-actions">
            <button className="secondary-btn" aria-label="New card" disabled={cardsStatus !== 'ready'} onClick={openNew}>
              <Plus size={17} /> New card
            </button>
            <div className="avatar">{user.name[0].toUpperCase()}</div>
          </div>
        </header>
        {view !== 'settings' && (
          <CollectionBar
            uid={user.uid}
            cards={cards}
            counts={counts}
            cardsLoading={cardsStatus !== 'ready'}
            choices={choices}
            selected={selected}
            choose={choose}
            language={settings.language}
            onCreate={(collection) => {
              setCollections((items) => [...items, collection]);
              choose(collection.id);
              setView('cards');
            }}
            onImport={(id, added) => {
              if (!isAppwriteConfigured) saveCards([...added, ...loadCards()]);
              if (id === selected) setCards((items) => [...added, ...items]);
              else choose(id);
              setStudied([]);
              setShowTranslation(false);
              setView('cards');
            }}
            onDelete={async (id, progress) => {
              try {
                await deleteRemoteCollection(id, progress);
                if (!isAppwriteConfigured) saveCards(loadCards().filter((item) => collectionIdOf(item) !== id));
                setCounts((previous) => { const next = new Map(previous); next.delete(id); return next; });
                setCollections((items) => items.filter((item) => item.id !== id));
                choose(DEFAULT_COLLECTION_ID);
              } catch (error) {
                if (isAppwriteConfigured) {
                  const [remoteCards, remoteCollections] = await Promise.all([loadRemoteCards(id), loadRemoteCollections()]);
                  setCards(remoteCards);
                  setCardsStatus('ready');
                  setCollections(remoteCollections);
                }
                throw error;
              }
            }}
          />
        )}
        {view !== 'settings' && cardsStatus !== 'ready' && <div className="content">
          <div className="empty-state">
            <h2 role="status">{cardsStatus === 'loading' ? 'Loading this collection…' : 'Could not load this collection.'}</h2>
            {cardsStatus === 'error' && <button className="primary-btn" onClick={() => setDeckRevision((revision) => revision + 1)}>Try again</button>}
          </div>
        </div>}
        {view === 'study' && cardsStatus === 'ready' && (
          <StudyView
            current={current}
            due={dueCards.length + studied.length}
            total={visible.length}
            index={studied.length}
            showTranslation={showTranslation}
            setShowTranslation={setShowTranslation}
            review={review}
            reset={() => {
              setStudied([]);
              setShowTranslation(false);
            }}
          />
        )}
        {view === 'cards' && cardsStatus === 'ready' && (
          <CardsView cards={visible} openEdit={openEdit} removeCard={removeCard} openNew={openNew}
            generateImage={generateCardImage} generatingCards={generatingCards} imageNotice={imageNotice}
            study={() => { choose(selected); setView('study'); }} />
        )}
        {view === 'settings' && <SettingsView user={user} settings={settings} setSettings={setSettings}
          providers={providers} providerError={providerError} imageSettings={imageSettings} setImageSettings={setImageSettings} />}
      </main>
      {showForm && (
        <CardModal
          choices={choices}
          saving={saving}
          generating={generating}
          imageNotice={imageNotice}
          form={form}
          setForm={setForm}
          onClose={() => setShowForm(false)}
          onSave={saveForm}
          onGenerate={() => void generateImage()}
        />
      )}
    </div>
  );
}

function NavButton({
  active,
  icon,
  label,
  onClick,
  badge,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  badge?: number;
}) {
  return (
    <button className={active ? 'nav-btn active' : 'nav-btn'} onClick={onClick}>
      {icon}
      <span>{label}</span>
      {badge !== undefined && <b>{badge}</b>}
    </button>
  );
}

function SwipeCard({
  children,
  review,
  flip,
}: {
  children: React.ReactNode;
  review: (remembered: boolean) => void;
  flip: () => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-12, 12]);
  return (
    <motion.button
      type="button"
      className="swipe-card"
      style={{ x, rotate, touchAction: 'pan-y' }}
      drag="x"
      dragSnapToOrigin
      dragMomentum={false}
      onTap={flip}
      onDragEnd={(_, { offset, velocity }) => {
        if (Math.abs(offset.x) >= 90 || (Math.abs(offset.x) > 20 && Math.abs(velocity.x) > 600)) {
          review(offset.x > 0);
        }
      }}
    >
      {children}
    </motion.button>
  );
}

function StudyView({
  current,
  due,
  total,
  index,
  showTranslation,
  setShowTranslation,
  review,
  reset,
}: {
  current?: Flashcard;
  due: number;
  total: number;
  index: number;
  showTranslation: boolean;
  setShowTranslation: (value: boolean) => void;
  review: (value: boolean) => void;
  reset: () => void;
}) {
  return (
    <div className="content">
      <div className="welcome-row">
        <div>
          <h2>Your study deck</h2>
          <p className="muted">Swipe right when you remember. Left when you need more practice.</p>
        </div>
        <div className="deck-progress">
          <strong>
            {Math.min(index, due)} <span>/ {due}</span>
          </strong>
          <small>cards due today</small>
        </div>
      </div>
      <div className="study-layout">
        <div className="deck-area">
          {current ? (
            <>
              <div className="swipe-hint">
                <span>← Not yet</span>
                <span>Remembered →</span>
              </div>
              <div className="card-stack">
                <div className="card-shadow second" />
                <SwipeCard key={current.id} review={review} flip={() => setShowTranslation(!showTranslation)}>
                  <span className="study-card">
                    {current.image && <img draggable={false} src={current.image} alt="" />}
                    {current.image && <span className="image-shade" />}
                    <span className="card-content">
                      <span className="card-label">{showTranslation ? 'MEANING' : 'WORD / PHRASE'}</span>
                      <span className="card-term" dir="auto">
                        {showTranslation ? current.translation || 'No translation yet' : current.text}
                      </span>
                      {current.bookTitle && (
                        <small>
                          <BookOpen size={13} /> {current.bookTitle}
                        </small>
                      )}
                      <span className="flip-hint">Click to {showTranslation ? 'see the word' : 'reveal meaning'}</span>
                    </span>
                  </span>
                </SwipeCard>
              </div>
              <div className="study-buttons">
                <button aria-label="Not yet" className="round-btn no" onClick={() => review(false)}>
                  <X />
                </button>
                <button aria-label="Remembered" className="round-btn yes" onClick={() => review(true)}>
                  <Check />
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">🎉</div>
              <h2>All caught up!</h2>
              <p>You have reviewed every card due today.</p>
              <button className="secondary-btn" onClick={reset}>
                Study again
              </button>
            </div>
          )}
        </div>
        <aside className="study-side">
          <div className="stat-card">
            <div className="stat-icon purple">
              <Zap size={20} />
            </div>
            <div>
              <strong>{total}</strong>
              <span>Total cards</span>
            </div>
            <ChevronRight size={17} />
          </div>
          <div className="stat-card">
            <div className="stat-icon green">
              <Check size={20} />
            </div>
            <div>
              <strong>{Math.max(0, total - due)}</strong>
              <span>In your memory</span>
            </div>
            <ChevronRight size={17} />
          </div>
          <div className="tip-card">
            <span className="tip-spark">✦</span>
            <strong>Small steps, big recall.</strong>
            <p>Reviewing a little today is more effective than cramming tomorrow.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function CardsView({
  cards,
  openEdit,
  removeCard,
  generateImage,
  generatingCards,
  imageNotice,
  openNew,
  study,
}: {
  cards: Flashcard[];
  openEdit: (card: Flashcard) => void;
  removeCard: (id: string) => void;
  generateImage: (card: Flashcard) => void;
  generatingCards: string[];
  imageNotice: string;
  openNew: () => void;
  study: () => void;
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const matching = cards.filter((card) => `${card.text} ${card.translation} ${card.bookTitle ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()));
  const pageSize = 24;
  const pages = Math.max(1, Math.ceil(matching.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const shown = matching.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  return (
    <div className="content">
      <div className="toolbar">
        <button className="secondary-btn" disabled={!cards.length} onClick={study}>
          <Zap size={17} /> Study collection
        </button>
        <button className="primary-btn" onClick={openNew}>
          <Plus size={17} /> Add flashcard
        </button>
      </div>
      {cards.length > 0 && <div className="card-search-row">
        <label className="card-search">Search this collection
          <input type="search" value={query} placeholder="Find a word or translation" onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
        </label>
        <span>{matching.length} {matching.length === 1 ? 'card' : 'cards'}</span>
      </div>}
      {imageNotice && <p className="image-notice" role="status">{imageNotice}</p>}
      {cards.length ? (
        matching.length ? <>
        <div className="card-grid">
          {shown.map((card) => (
            <article className="library-card" key={card.id}>
              {card.image ? (
                <img src={card.image} alt="" />
              ) : (
                <div className="image-placeholder">
                  <Sparkles size={21} />
                  <span>Add an illustration</span>
                </div>
              )}
              <div className="library-body">
                <div className="card-actions">
                  <span className="mini-tag">{card.bookTitle || 'Personal'}</span>
                  <div>
                    <button className="small-icon" aria-label={`Generate image for ${card.text}`} title="Generate image with AI"
                      disabled={generatingCards.includes(card.id)} onClick={() => generateImage(card)}>
                      <Sparkles size={15} />
                    </button>
                    <button className="small-icon" aria-label={`Edit ${card.text}`} onClick={() => openEdit(card)}>
                      <Pencil size={15} />
                    </button>
                    <button className="small-icon danger" aria-label={`Delete ${card.text}`} onClick={() => removeCard(card.id)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <h3 dir="auto">{card.text}</h3>
                {generatingCards.includes(card.id) && <small role="status">Trying image AIs in order…</small>}
                <p dir="auto">{card.translation || 'No translation yet'}</p>
                <small>
                  <Clock3 size={13} />{' '}
                  {card.intervalDays ? `Next review in ${card.intervalDays} days` : 'Ready to study'}
                </small>
              </div>
            </article>
          ))}
        </div>
        {pages > 1 && <div className="card-pagination">
          <button className="secondary-btn" type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <span>Page {currentPage + 1} of {pages}</span>
          <button className="secondary-btn" type="button" disabled={currentPage >= pages - 1} onClick={() => setPage(currentPage + 1)}>Next</button>
        </div>}
        </> : <div className="empty-state"><h2>No matching cards</h2><p>Try another word or translation.</p></div>
      ) : (
        <div className="empty-state">
          <div className="empty-icon">📚</div>
          <h2>This collection is empty</h2>
          <p>Add a card or import a CSV file to get started.</p>
          <button className="primary-btn" onClick={openNew}>
            <Plus size={17} /> Create a card
          </button>
        </div>
      )}
    </div>
  );
}

function SettingsView({
  user,
  settings,
  setSettings,
  providers,
  providerError,
  imageSettings,
  setImageSettings,
}: {
  user: User;
  settings: { displayName: string; language: string; theme: string; kidsMode: boolean };
  setSettings: React.Dispatch<
    React.SetStateAction<{ displayName: string; language: string; theme: string; kidsMode: boolean }>
  >;
  providers: ImageProviderInfo[];
  providerError: string;
  imageSettings: ImageSettings;
  setImageSettings: (next: ImageSettings) => void;
}) {
  return (
    <div className="content settings-page">
      <section className="settings-card">
        <div className="section-heading">
          <div className="avatar big">{(settings.displayName || user.name)[0].toUpperCase()}</div>
          <div>
            <h2>Profile</h2>
            <p className="muted">Your account details</p>
          </div>
        </div>
        <label>
          Display name
          <input
            value={settings.displayName}
            onChange={(e) => setSettings((s) => ({ ...s, displayName: e.target.value }))}
          />
        </label>
        <label>
          Email address
          <input value={user.email} readOnly />
        </label>
      </section>
      <section className="settings-card">
        <div className="section-heading">
          <div className="settings-symbol">
            <Settings size={20} />
          </div>
          <div>
            <h2>Preferences</h2>
            <p className="muted">Make Booksbury feel like yours</p>
          </div>
        </div>
        <div className="setting-row">
          <div>
            <strong>Translation language</strong>
            <small>Used for new flashcards and CSV imports</small>
          </div>
          <select value={settings.language} onChange={(e) => setSettings((s) => ({ ...s, language: e.target.value }))}>
            {Object.entries(translationLanguages).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </div>
        <div className="setting-row">
          <div>
            <strong>Theme</strong>
            <small>Choose how the app looks</small>
          </div>
          <select value={settings.theme} onChange={(e) => setSettings((s) => ({ ...s, theme: e.target.value }))}>
            <option>Light</option>
            <option>Dark</option>
            <option>System</option>
          </select>
        </div>
        <div className="setting-row">
          <div>
            <strong>Kids mode</strong>
            <small>Make images safer and the interface simpler</small>
          </div>
          <button
            className={settings.kidsMode ? 'toggle on' : 'toggle'}
            onClick={() => setSettings((s) => ({ ...s, kidsMode: !s.kidsMode }))}
          >
            <span />
          </button>
        </div>
      </section>
      <ImageAiSettings providers={providers} settings={imageSettings} onChange={setImageSettings}
        loading={!providers.length && !providerError} error={providerError} />
    </div>
  );
}

function CardModal({
  choices,
  saving,
  generating,
  imageNotice,
  form,
  setForm,
  onClose,
  onSave,
  onGenerate,
}: {
  choices: CardCollection[];
  saving: boolean;
  generating: boolean;
  imageNotice: string;
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  onClose: () => void;
  onSave: () => void;
  onGenerate: () => void;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving && !generating) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.body.style.overflow = previous; document.removeEventListener('keydown', onKeyDown); };
  }, [onClose, saving, generating]);
  return (
    <div className="modal-backdrop" onMouseDown={saving || generating ? undefined : onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="card-modal-title" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="eyebrow">FLASHCARD</p>
            <h2 id="card-modal-title">{form.id ? 'Edit card' : 'New card'}</h2>
          </div>
          <button className="icon-btn" aria-label="Close card editor" disabled={saving || generating} onClick={onClose}>
            <X />
          </button>
        </div>
        <CollectionSelect choices={choices} selected={form.collectionId} choose={(collectionId) => setForm((s) => ({ ...s, collectionId }))} />
        <label>
          Word or phrase
          <textarea
            autoFocus
            value={form.text}
            onChange={(e) => setForm((s) => ({ ...s, text: e.target.value }))}
            placeholder="What do you want to remember?"
            rows={3}
          />
        </label>
        <label>
          Meaning / translation
          <textarea
            value={form.translation}
            onChange={(e) => setForm((s) => ({ ...s, translation: e.target.value }))}
            placeholder="Write the meaning or translation..."
            rows={3}
          />
        </label>
        <label>
          Source{' '}
          <input
            value={form.bookTitle}
            onChange={(e) => setForm((s) => ({ ...s, bookTitle: e.target.value }))}
            placeholder="Book or personal"
          />
        </label>
        <div className="image-input">
          <div>
            {form.image ? (
              <img src={form.image} alt="Preview" />
            ) : (
              <div className="image-placeholder">
                <ImagePlus size={22} />
                <span>No image yet</span>
              </div>
            )}
          </div>
          <div>
            <strong>Make it memorable</strong>
            <p className="muted">Add a photo or let AI create an illustration.</p>
            <button className="secondary-btn" type="button" disabled={saving || generating || !form.text.trim()} onClick={onGenerate}>
              <Sparkles size={16} /> {generating ? 'Trying image AIs…' : 'Generate with AI'}
            </button>
            {form.image && <button className="text-btn" type="button" disabled={saving || generating}
              onClick={() => setForm((state) => ({ ...state, image: '', imageProvider: null }))}>Remove image</button>}
          </div>
        </div>
        {imageNotice && <p className="image-notice" role="status">{imageNotice}</p>}
        <div className="modal-footer">
          <button className="secondary-btn" disabled={saving || generating} onClick={onClose}>
            Cancel
          </button>
          <button className="primary-btn" disabled={saving || generating || !form.text.trim()} onClick={onSave}>
            <Check size={17} /> {saving ? 'Saving…' : 'Save card'}
          </button>
        </div>
      </div>
    </div>
  );
}
