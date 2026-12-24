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
import { loadCards, saveCards, loadCollections, saveCollections } from '@/lib/storage';
import type { Flashcard, User } from '@/lib/types';
import {
  appwriteUser,
  deleteRemoteCard,
  isAppwriteConfigured,
  loadRemoteCards,
  loadRemoteCollections,
  logout,
  saveRemoteCard,
  saveReview,
} from '@/lib/appwrite';
import { AuthScreen } from './AuthScreen';
import { CollectionBar, CollectionSelect, translationLanguages } from './Collections';

type View = 'study' | 'cards' | 'settings';
type FormState = { id?: string; collectionId: string; text: string; translation: string; bookTitle: string; image: string };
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
  const [view, setView] = useState<View>('cards');
  const [form, setForm] = useState<FormState>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [settings, setSettings] = useState({
    displayName: user.name,
    language: 'en',
    theme: 'Light',
    kidsMode: false,
  });
  const [studied, setStudied] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (status !== 'loading') return;
    let active = true;
    const request = isAppwriteConfigured
      ? Promise.all([loadRemoteCards(), loadRemoteCollections()])
      : Promise.resolve([loadCards(), loadCollections()] as const);
    request
      .then(([items, groups]) => {
        if (!active) return;
        setCards(items);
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
    if (!isAppwriteConfigured && status === 'ready') saveCards(cards);
  }, [cards, status]);

  useEffect(() => {
    if (!isAppwriteConfigured && status === 'ready') saveCollections(collections);
  }, [collections, status]);

  useEffect(() => {
    if (!isAppwriteConfigured || status !== 'ready') return;
    let active = true;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      void Promise.all([loadRemoteCards(), loadRemoteCollections()])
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
  }, [status]);

  if (status !== 'ready') {
    return (
      <main className="content">
        <div className="empty-state">
          <h2 role="status">{status === 'loading' ? 'Loading your flashcards…' : 'Could not load your flashcards.'}</h2>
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
    setSelected(id);
    setStudied([]);
    setShowTranslation(false);
  };
  const visible = cardsInCollection(cards, selected);
  const dueCards = visible.filter((card) => !studied.includes(card.id) && (!card.dueAt || card.dueAt <= Date.now()));
  const current = dueCards[0];
  const openNew = () => {
    setForm({ ...emptyForm, collectionId: selected });
    setShowForm(true);
  };
  const openEdit = (card: Flashcard) => {
    setForm({
      id: card.id,
      collectionId: collectionIdOf(card),
      text: card.text,
      translation: card.translation,
      bookTitle: card.bookTitle ?? '',
      image: card.image ?? '',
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
      createdAt: previous?.createdAt ?? Date.now(),
    };
    setSaving(true);
    try {
      const saved = await saveRemoteCard(card, previous, settings.language);
      setCards((items) => (previous ? items.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...items]));
      if (form.collectionId !== selected) choose(form.collectionId);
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
      await deleteRemoteCard(id);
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
  const generateImage = () => {
    const prompt = encodeURIComponent(`${form.text}, warm editorial flat illustration, no text`);
    setForm((state) => ({
      ...state,
      image: `https://image.pollinations.ai/prompt/${prompt}?width=900&height=700&nologo=true`,
    }));
  };

  return (
    <div className="app-shell">
      <aside className={showMobileNav ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <img className="brand-logo" src="/booksbury-icon.png" alt="" />
          <span>booksbury</span>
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
            badge={cards.length}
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
          <button className="icon-btn mobile-only" onClick={() => setShowMobileNav(true)}>
            <Menu />
          </button>
          <div>
            <p className="eyebrow">
              {view === 'study' ? 'YOUR DAILY PRACTICE' : view === 'cards' ? 'YOUR LIBRARY' : 'YOUR ACCOUNT'}
            </p>
            <h1>{view === 'study' ? 'Ready to learn?' : view === 'cards' ? 'My flashcards' : 'Settings'}</h1>
          </div>
          <div className="top-actions">
            <button className="secondary-btn" onClick={openNew}>
              <Plus size={17} /> New card
            </button>
            <div className="avatar">{user.name[0].toUpperCase()}</div>
          </div>
        </header>
        {view !== 'settings' && (
          <CollectionBar
            uid={user.uid}
            cards={cards}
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
              setCards((items) => [...added, ...items]);
              choose(id);
              setView('cards');
            }}
          />
        )}
        {view === 'study' && (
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
        {view === 'cards' && (
          <CardsView cards={visible} openEdit={openEdit} removeCard={removeCard} openNew={openNew}
            study={() => { choose(selected); setView('study'); }} />
        )}
        {view === 'settings' && <SettingsView user={user} settings={settings} setSettings={setSettings} />}
      </main>
      {showForm && (
        <CardModal
          choices={choices}
          saving={saving}
          form={form}
          setForm={setForm}
          onClose={() => setShowForm(false)}
          onSave={saveForm}
          onGenerate={generateImage}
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
                      <span className="card-term">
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
  openNew,
  study,
}: {
  cards: Flashcard[];
  openEdit: (card: Flashcard) => void;
  removeCard: (id: string) => void;
  openNew: () => void;
  study: () => void;
}) {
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
      {cards.length ? (
        <div className="card-grid">
          {cards.map((card) => (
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
                    <button className="small-icon" onClick={() => openEdit(card)}>
                      <Pencil size={15} />
                    </button>
                    <button className="small-icon danger" onClick={() => removeCard(card.id)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <h3>{card.text}</h3>
                <p>{card.translation || 'No translation yet'}</p>
                <small>
                  <Clock3 size={13} />{' '}
                  {card.intervalDays ? `Next review in ${card.intervalDays} days` : 'Ready to study'}
                </small>
              </div>
            </article>
          ))}
        </div>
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
}: {
  user: User;
  settings: { displayName: string; language: string; theme: string; kidsMode: boolean };
  setSettings: React.Dispatch<
    React.SetStateAction<{ displayName: string; language: string; theme: string; kidsMode: boolean }>
  >;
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
      <section className="settings-card">
        <div className="section-heading">
          <div className="settings-symbol yellow">
            <Sparkles size={20} />
          </div>
          <div>
            <h2>AI images</h2>
            <p className="muted">Generate an illustration for any flashcard from its meaning.</p>
          </div>
        </div>
        <p className="settings-note">
          Images are generated with the same visual prompt style as the mobile app. You can connect your preferred AI
          provider in the mobile app settings.
        </p>
      </section>
    </div>
  );
}

function CardModal({
  choices,
  saving,
  form,
  setForm,
  onClose,
  onSave,
  onGenerate,
}: {
  choices: CardCollection[];
  saving: boolean;
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  onClose: () => void;
  onSave: () => void;
  onGenerate: () => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={saving ? undefined : onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="eyebrow">FLASHCARD</p>
            <h2>{form.id ? 'Edit card' : 'New card'}</h2>
          </div>
          <button className="icon-btn" disabled={saving} onClick={onClose}>
            <X />
          </button>
        </div>
        <CollectionSelect choices={choices} selected={form.collectionId} choose={(collectionId) => setForm((s) => ({ ...s, collectionId }))} />
        <label>
          Word or phrase
          <textarea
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
            <button className="secondary-btn" onClick={onGenerate}>
              <Sparkles size={16} /> Generate with AI
            </button>
          </div>
        </div>
        <div className="modal-footer">
          <button className="secondary-btn" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button className="primary-btn" disabled={saving || !form.text.trim()} onClick={onSave}>
            <Check size={17} /> {saving ? 'Saving…' : 'Save card'}
          </button>
        </div>
      </div>
    </div>
  );
}
