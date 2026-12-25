'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_COLLECTION_ID, cardsInCollection, collectionChoices, collectionIdOf, type CardCollection, type RemoteDailyStats } from '@booksbury/shared';
import { buildDeck, statusOf, type CardProgress } from '../../../mobile/src/utils/learning';
import { dayKey } from '../../../mobile/src/utils/rewards';
import { addDays } from '../../../mobile/src/utils/statsSeries';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import {
  BookOpen,
  Check,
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
import { flushLearning, forgetProgress, loadLearning, mergeProgress, recordSwipe } from '@/lib/webLearning';
import { ImageProvidersFailed, tryImageProviders, type ImageFailure } from '@/lib/imageFallback';
import { browserImageTools } from '@/lib/browserImageTools';
import type { Flashcard, User } from '@/lib/types';
import {
  appwriteUser,
  appwriteConnectionHelp,
  imageAuthToken,
  deleteRemoteCard,
  deleteRemoteCollection,
  isAppwriteConfigured,
  loadRemoteCards,
  loadRemoteCollections,
  loadRemoteDailyStats,
  loadRemoteProgress,
  loadRemoteWeeklyCards,
  logout,
  saveRemoteCard,
} from '@/lib/appwrite';
import { AuthScreen } from './AuthScreen';
import { StartupScreen } from './StartupScreen';
import { CollectionBar, CollectionSelect, translationLanguages } from './Collections';
import { ImageAiSettings } from './ImageAiSettings';
import { WeekChart } from './WeekChart';
import { ReminderSettings } from './ReminderSettings';
import { StudyPicker } from './StudyPicker';
import { disableWebPush } from '@/lib/webPush';

type View = 'study' | 'choose-study' | 'cards' | 'settings';
type FormState = { id?: string; collectionId: string; text: string; translation: string; bookTitle: string; image: string; imageProvider?: string | null };
type CardImageStatus = { phase: 'trying' | 'saving' | 'done' | 'error'; provider?: string; attempt?: number; total?: number; message?: string; failures: ImageFailure[] };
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
      .catch((cause) => {
        if (!active) return;
        setSessionError(cause instanceof TypeError
          ? appwriteConnectionHelp()
          : cause instanceof Error
            ? cause.message
            : 'Could not check your session. Please try again.');
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (checking) return <StartupScreen message="Checking your account…" />;
  if (!user) return <AuthScreen sessionError={sessionError} onSignedIn={setUser} />;

  async function signOut() {
    try {
      await disableWebPush().catch(() => undefined);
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
  const [studySelection, setStudySelection] = useState<string | null>(null);
  const [studyReturnView, setStudyReturnView] = useState<'cards' | 'choose-study'>('cards');
  const [form, setForm] = useState<FormState>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [settings, setSettings] = useState(() => loadPreferences(user.uid, user.name));
  const [systemDark, setSystemDark] = useState(false);
  const [studied, setStudied] = useState<string[]>([]);
  const [progress, setProgress] = useState<Record<string, CardProgress>>(() => loadLearning(user.uid).progress);
  const [progressStatus, setProgressStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [progressRevision, setProgressRevision] = useState(0);
  const [initialDataLoaded, setInitialDataLoaded] = useState(false);
  const [dailyStats, setDailyStats] = useState<RemoteDailyStats[]>([]);
  const [statsError, setStatsError] = useState('');
  const [sessionDeck, setSessionDeck] = useState<string[]>([]);
  const [sessionCards, setSessionCards] = useState<Flashcard[]>([]);
  const [sessionMode, setSessionMode] = useState<'all' | 'weekly'>('all');
  const [sessionId, setSessionId] = useState('');
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatingCards, setGeneratingCards] = useState<string[]>([]);
  const [cardImageStatus, setCardImageStatus] = useState<Record<string, CardImageStatus>>({});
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
    if (status === 'ready' && cardsStatus !== 'loading' && progressStatus !== 'loading') setInitialDataLoaded(true);
  }, [status, cardsStatus, progressStatus]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const remote = await loadRemoteProgress(user.uid);
        if (active) { setProgress(isAppwriteConfigured ? mergeProgress(user.uid, remote) : loadLearning(user.uid).progress); setProgressStatus('ready'); }
        if (isAppwriteConfigured) void flushLearning(user.uid);
      } catch { if (active) setProgressStatus('error'); }
    };
    void refresh();
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { active = false; document.removeEventListener('visibilitychange', onVisible); };
  }, [user.uid, progressRevision]);

  useEffect(() => {
    if (progressStatus !== 'ready') return;
    let active = true;
    const refresh = () => {
      if (!isAppwriteConfigured) return;
      void loadRemoteDailyStats(user.uid, addDays(dayKey(Date.now()), -30)).then((rows) => {
        if (active) { setDailyStats(rows); setStatsError(''); }
      }).catch(() => { if (active) setStatsError('Could not load your progress chart.'); });
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => { active = false; document.removeEventListener('visibilitychange', refresh); };
  }, [user.uid, progressStatus, view]);

  useEffect(() => {
    if (status !== 'ready' || progressStatus !== 'ready') return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('study') !== 'weekly') return;
    url.searchParams.delete('study');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    let active = true;
    void (isAppwriteConfigured ? loadRemoteWeeklyCards() : Promise.resolve(loadCards())).then((allCards) => {
      if (!active) return;
      setSessionCards(allCards);
      setSessionDeck(buildDeck(allCards, progress, 'weekly'));
      setSessionMode('weekly');
      setStudyReturnView('cards');
      setSessionId(`s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);
      setStudied([]);
      setView('study');
    }).catch(() => { if (active) window.alert('Could not open the weekly review. Check your connection and try again.'); });
    return () => { active = false; };
  }, [status, progressStatus, user.uid]);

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

  useEffect(() => {
    if (studySelection && studySelection !== DEFAULT_COLLECTION_ID && status === 'ready'
      && !collections.some((item) => item.id === studySelection)) setStudySelection(null);
  }, [studySelection, collections, status]);

  if (status !== 'ready') {
    if (status === 'loading') return <StartupScreen />;
    return (
      <main className="content">
        <div className="empty-state">
          <h2 role="status">Could not load your collections.</h2>
          <button className="primary-btn" onClick={() => setStatus('loading')}>
            Try again
          </button>
          <button className="secondary-btn" onClick={signOut}>
            Sign out
          </button>
        </div>
      </main>
    );
  }

  if (!initialDataLoaded) return <StartupScreen />;

  const choices = collectionChoices(collections, 'Default');
  const choose = (id: string) => {
    if (id !== selected) {
      setCardsStatus('loading');
      setCards([]);
      setCounts((previous) => { const next = new Map(previous); next.delete(id); return next; });
    }
    setSelected(id);
    setStudied([]);
    setSessionDeck([]);
    setSessionCards([]);
    setShowTranslation(false);
    setImageNotice('');
  };
  const visible = cards;
  const current = sessionCards.find((card) => card.id === sessionDeck[studied.length]);
  const startStudy = (returnView: 'cards' | 'choose-study') => {
    if (cardsStatus !== 'ready' || progressStatus !== 'ready') return;
    setStudyReturnView(returnView);
    setSessionDeck(buildDeck(visible, progress, 'all'));
    setSessionCards(visible);
    setSessionMode('all');
    setSessionId(`s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);
    setStudied([]);
    setShowTranslation(false);
    setView('study');
  };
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
      forgetProgress(user.uid, id);
      setProgress((items) => { const next = { ...items }; delete next[id]; return next; });
      if (isAppwriteConfigured) void flushLearning(user.uid);
      setCards((items) => items.filter((card) => card.id !== id));
    } catch {
      window.alert('Could not delete this card. Please try again.');
    }
  };
  const review = (remembered: boolean) => {
    if (!current) return;
    const change = recordSwipe(user.uid, current.id, remembered ? 'right' : 'left', sessionId);
    if (!change) return;
    setProgress((items) => ({ ...items, [current.id]: change.progress }));
    if (isAppwriteConfigured) void flushLearning(user.uid);
    setShowTranslation(false);
    setStudied((ids) => [...ids, current.id]);
  };
  const generateForText = async (text: string, onProgress?: {
    attempt: (provider: ImageProviderInfo, index: number, total: number) => void;
    failure: (failure: ImageFailure) => void;
  }) => {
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
      }, (provider, index, total) => {
        if (onProgress) onProgress.attempt(provider, index, total);
        else setImageNotice(`Trying ${index} of ${total}: ${provider.name}…`);
      }, onProgress?.failure);
      if (!onProgress) setImageNotice(`Painted by ${result.provider}.${failures.length ? ` Earlier AIs failed: ${failures.slice(0, 3).map((failure) => `${failure.provider}: ${failure.message}`).join(' · ')}${failures.length > 3 ? ` and ${failures.length - 3} more` : ''}` : ''}`);
      return { ...result, failures };
    } catch (cause) {
      if (cause instanceof ImageProvidersFailed && !onProgress) throw new Error(`${cause.message} ${cause.failures.slice(0, 3).map((failure) => `${failure.provider}: ${failure.message}`).join(' · ')}${cause.failures.length > 3 ? ` and ${cause.failures.length - 3} more` : ''}`);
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
  const uploadImage = (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageNotice('Choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImageNotice('The image must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const image = reader.result;
      if (typeof image !== 'string') { setImageNotice('Could not read this image.'); return; }
      setForm((state) => ({ ...state, image, imageProvider: null }));
      setImageNotice('Image ready. Save the card to upload it.');
    };
    reader.onerror = () => setImageNotice('Could not read this image.');
    reader.readAsDataURL(file);
  };
  const generateCardImage = async (card: Flashcard) => {
    if (generatingCards.includes(card.id)) return;
    setGeneratingCards((ids) => [...ids, card.id]);
    setCardImageStatus((items) => ({ ...items, [card.id]: { phase: 'trying', failures: [] } }));
    try {
      const result = await generateForText(card.text, {
        attempt: (provider, attempt, total) => setCardImageStatus((items) => ({ ...items,
          [card.id]: { ...items[card.id]!, phase: 'trying', provider: provider.name, attempt, total },
        })),
        failure: (failure) => setCardImageStatus((items) => ({ ...items,
          [card.id]: { ...items[card.id]!, failures: [...(items[card.id]?.failures ?? []), failure] },
        })),
      });
      setCardImageStatus((items) => ({ ...items,
        [card.id]: { phase: 'saving', provider: result.provider, failures: result.failures },
      }));
      const saved = await saveRemoteCard({ ...card, image: result.image, imageProvider: result.provider }, card, settings.language, user.uid);
      setCards((items) => items.map((item) => item.id === card.id ? saved : item));
      setCardImageStatus((items) => ({ ...items, [card.id]: { phase: 'done', provider: result.provider, failures: result.failures } }));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not save the generated image.';
      setCardImageStatus((items) => ({ ...items,
        [card.id]: { ...items[card.id]!, phase: 'error', message },
      }));
    }
    finally { setGeneratingCards((ids) => ids.filter((id) => id !== card.id)); }
  };

  return (
    <div className={view === 'study' ? 'app-shell study-mode' : 'app-shell'} data-theme={settings.theme === 'Dark' || (settings.theme === 'System' && systemDark) ? 'dark' : 'light'}>
      {view !== 'study' && showMobileNav && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setShowMobileNav(false)} />}
      {view !== 'study' && <aside className={showMobileNav ? 'sidebar open' : 'sidebar'}>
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
            active={view === 'choose-study'}
            icon={<Zap size={18} />}
            label="Study deck"
            onClick={() => { setStudySelection(null); setView('choose-study'); setShowMobileNav(false); }}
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
      </aside>}
      <main className="main">
        {view !== 'study' && <header className="topbar">
          <button className="icon-btn mobile-only" aria-label="Open menu" onClick={() => setShowMobileNav(true)}>
            <Menu />
          </button>
          <div>
            <p className="eyebrow">
              {view === 'cards' ? 'YOUR LIBRARY' : view === 'choose-study' ? 'STUDY' : 'YOUR ACCOUNT'}
            </p>
            <h1>{view === 'cards' ? 'My flashcards' : view === 'choose-study' ? 'Study deck' : 'Settings'}</h1>
          </div>
          <div className="top-actions">
            {view === 'cards' && <button className="secondary-btn" aria-label="New card" disabled={cardsStatus !== 'ready'} onClick={openNew}>
              <Plus size={17} /> New card
            </button>}
            <div className="avatar">{user.name[0].toUpperCase()}</div>
          </div>
        </header>}
        {view === 'cards' && (
          <WeekChart rows={dailyStats} progress={progress} language={settings.language} error={statsError} />
        )}
        {view === 'cards' && progressStatus === 'error' && <div className="learning-error" role="alert">
          Could not load your study progress. <button className="secondary-btn" onClick={() => { setProgressStatus('loading'); setProgressRevision((value) => value + 1); }}>Try again</button>
        </div>}
        {view === 'cards' && (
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
            onImport={(id, added, failed) => {
              if (!isAppwriteConfigured) saveCards([...added, ...loadCards()]);
              if (id === selected) {
                setCards((items) => [...added, ...items]);
                if (failed && isAppwriteConfigured) { setCardsStatus('loading'); setDeckRevision((revision) => revision + 1); }
              } else choose(id);
              setStudied([]);
              setShowTranslation(false);
              setView('cards');
            }}
            onDelete={async (id, progress) => {
              try {
                await deleteRemoteCollection(id, progress);
                for (const card of cards) forgetProgress(user.uid, card.id);
                setProgress((items) => { const next = { ...items }; for (const card of cards) delete next[card.id]; return next; });
                if (isAppwriteConfigured) void flushLearning(user.uid);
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
        {view === 'cards' && cardsStatus !== 'ready' && <div className="content">
          <div className="empty-state">
            <h2 role="status">{cardsStatus === 'loading' ? 'Loading this collection…' : 'Could not load this collection.'}</h2>
            {cardsStatus === 'error' && <button className="primary-btn" onClick={() => setDeckRevision((revision) => revision + 1)}>Try again</button>}
          </div>
        </div>}
        {view === 'choose-study' && <StudyPicker choices={choices} selectedId={studySelection} cards={cards}
          cardsStatus={cardsStatus} progress={progress} progressStatus={progressStatus}
          onSelect={(id) => { setStudySelection(id); choose(id); }}
          onStart={() => startStudy('choose-study')}
          onRetryCards={() => setDeckRevision((revision) => revision + 1)}
          onRetryProgress={() => { setProgressStatus('loading'); setProgressRevision((revision) => revision + 1); }} />}
        {view === 'study' && sessionMode !== 'weekly' && cardsStatus !== 'ready' && <div className="study-screen">
          <div className="study-header">
            <span />
            <button className="study-close" type="button" aria-label="Close study session" title="Close study session" onClick={() => setView(studyReturnView)}><X size={22} /></button>
          </div>
          <div className="study-stage">
            <div className="empty-state">
              <h2 role="status">{cardsStatus === 'loading' ? 'Loading this collection…' : 'Could not load this collection.'}</h2>
              {cardsStatus === 'error' && <button className="primary-btn" onClick={() => setDeckRevision((revision) => revision + 1)}>Try again</button>}
            </div>
          </div>
        </div>}
        {view === 'study' && (sessionMode === 'weekly' || cardsStatus === 'ready') && (
          <StudyView
            current={current}
            due={sessionDeck.length}
            index={studied.length}
            showTranslation={showTranslation}
            setShowTranslation={setShowTranslation}
            review={review}
            close={() => { setView(studyReturnView); setStudied([]); setShowTranslation(false); }}
            reset={() => {
              if (sessionMode === 'weekly') {
                setSessionDeck(buildDeck(sessionCards, progress, 'weekly'));
                setSessionId(`s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);
                setStudied([]);
                setShowTranslation(false);
              } else startStudy(studyReturnView);
            }}
          />
        )}
        {view === 'cards' && cardsStatus === 'ready' && (
          <CardsView cards={visible} progress={progress} openEdit={openEdit} removeCard={removeCard} openNew={openNew}
            generateImage={generateCardImage} generatingCards={generatingCards} cardImageStatus={cardImageStatus}
            study={() => startStudy('cards')} />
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
          onUpload={uploadImage}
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
      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') flip(); }}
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
  index,
  showTranslation,
  setShowTranslation,
  review,
  close,
  reset,
}: {
  current?: Flashcard;
  due: number;
  index: number;
  showTranslation: boolean;
  setShowTranslation: (value: boolean) => void;
  review: (value: boolean) => void;
  close: () => void;
  reset: () => void;
}) {
  return (
    <div className="study-screen">
      <div className="study-header">
        <span className="study-progress" aria-label={`${Math.min(index, due)} of ${due} cards reviewed`}>
          {Math.min(index, due)} / {due}
        </span>
        <button className="study-close" type="button" aria-label="Close study session" title="Close study session" onClick={close}>
          <X size={22} />
        </button>
      </div>
      <div className="study-stage">
        <div className="study-deck">
          {current ? (
            <>
              <div className="card-stack">
                <div className="card-shadow third" />
                <div className="card-shadow second" />
                <SwipeCard key={current.id} review={review} flip={() => setShowTranslation(!showTranslation)}>
                  <span className={current.image ? 'study-card with-image' : 'study-card'}>
                    {current.image && <span className="study-image">
                      <img className="study-image-backdrop" draggable={false} src={current.image} alt="" aria-hidden="true" />
                      <img className="study-image-full" draggable={false} src={current.image} alt="" />
                    </span>}
                    <span className="card-content">
                      <span className="card-label">{showTranslation ? 'MEANING' : 'WORD / PHRASE'}</span>
                      <span className="card-term" dir="auto">
                        {showTranslation ? current.translation || 'No translation yet' : current.text}
                      </span>
                      <span className="flip-hint">Tap to {showTranslation ? 'see the word' : 'reveal meaning'}</span>
                    </span>
                  </span>
                </SwipeCard>
              </div>
              <div className="study-buttons">
                <button aria-label="Not yet" className="study-action no" onClick={() => review(false)}>
                  <X size={22} /> <span>Not yet</span>
                </button>
                <button aria-label="Remembered" className="study-action yes" onClick={() => review(true)}>
                  <Check size={22} /> <span>Remembered</span>
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">🎉</div>
              <h2>All caught up!</h2>
              <button className="secondary-btn" onClick={reset}>
                Study again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CardsView({
  cards,
  progress,
  openEdit,
  removeCard,
  generateImage,
  generatingCards,
  cardImageStatus,
  openNew,
  study,
}: {
  cards: Flashcard[];
  progress: Record<string, CardProgress>;
  openEdit: (card: Flashcard) => void;
  removeCard: (id: string) => void;
  generateImage: (card: Flashcard) => void;
  generatingCards: string[];
  cardImageStatus: Record<string, CardImageStatus>;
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
      {cards.length ? (
        matching.length ? <>
        <div className="card-grid">
          {shown.map((card) => {
            const imageStatus = cardImageStatus[card.id];
            return (
            <article className="library-card" key={card.id}>
              <div className="library-image">
                {card.image ? (
                  <img src={card.image} alt="" />
                ) : (
                  <div className="image-placeholder">
                    <Sparkles size={21} />
                    <span>Add an illustration</span>
                  </div>
                )}
                {card.imageProvider && <span className="card-provider-badge"><Sparkles size={12} /> {card.imageProvider}</span>}
                {imageStatus && (imageStatus.phase !== 'done' || imageStatus.failures.length > 0) && (
                  <div className={`card-ai-feedback ${imageStatus.phase}`} role={imageStatus.phase === 'error' ? 'alert' : 'status'}>
                    <strong>{imageStatus.phase === 'trying'
                      ? `Trying ${imageStatus.provider ?? 'image AI'}${imageStatus.attempt ? ` · ${imageStatus.attempt}/${imageStatus.total}` : ''}`
                      : imageStatus.phase === 'saving' ? `Saving image from ${imageStatus.provider}…`
                        : imageStatus.phase === 'done' ? `Made with ${imageStatus.provider}` : 'Image generation failed'}</strong>
                    {imageStatus.phase === 'error' && <small>{imageStatus.message}</small>}
                    {imageStatus.failures.length > 0 && <details>
                      <summary>{imageStatus.failures.length} {imageStatus.failures.length === 1 ? 'AI failed' : 'AIs failed'} · details</summary>
                      <ul>{imageStatus.failures.map((failure, index) => <li key={`${failure.provider}-${index}`}><b>{failure.provider}:</b> {failure.message}</li>)}</ul>
                    </details>}
                  </div>
                )}
              </div>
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
                <div className="library-copy" tabIndex={0} aria-label={`Text and translation for ${card.text}`}>
                  <h3 dir="auto">{card.text}</h3>
                  <p dir="auto">{card.translation || 'No translation yet'}</p>
                </div>
                <small>
                  <Clock3 size={13} />{' '}
                  {statusOf(progress[card.id]) === 'known' ? 'Known' : statusOf(progress[card.id]) === 'to_review' ? 'Weekly review'
                    : progress[card.id] ? `${progress[card.id].correctStreak} / 3 sessions remembered` : 'Ready to study'}
                </small>
              </div>
            </article>
          ); })}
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
      <ReminderSettings uid={user.uid} language={settings.language} />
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
  onUpload,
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
  onUpload: (file: File) => void;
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
            <label className="image-upload-button">
              Upload image
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving || generating}
                onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onUpload(file); }} />
            </label>
            {form.image && <button className="text-btn" type="button" disabled={saving || generating}
              onClick={() => setForm((state) => ({ ...state, image: '', imageProvider: null }))}>Remove image</button>}
          </div>
        </div>
        <details className="browser-image-tools card-browser-tools">
          <summary>Use a generator website</summary>
          <p className="muted">If the connected AIs fail, make an image on one of these sites, download it, and upload it above. Website quotas do not work through the app&apos;s automatic fallback.</p>
          <div className="browser-image-tools-links">
            {browserImageTools.map((tool) => <a key={tool.name} href={tool.url} target="_blank" rel="noreferrer">{tool.name}</a>)}
          </div>
        </details>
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
