import { createAudioPlayer, requestNotificationPermissionsAsync, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { AppState, Platform, type AppStateStatus, type NativeEventSubscription } from 'react-native';

import { i18n } from '@/i18n/i18n';
import { playbackRepository } from '@/services/storage/playbackRepository';
import { useLibraryStore } from '@/store/libraryStore';
import { initialPlayerState, usePlayerStore } from '@/store/playerStore';
import { useProgressStore } from '@/store/progressStore';
import { useRewardStore } from '@/store/rewardStore';
import { useSettingsStore } from '@/store/settingsStore';
import { PLAYBACK_RATES, type Audiobook, type PlaybackRate } from '@/types/audiobook';
import { findChapterIndex } from '@/utils/chapterParser';
import { clamp } from '@/utils/time';

import { audioFocus } from './audioFocus';
import { audioSourceService } from './audioSourceService';

/** How often the position is written to storage while audio is playing. */
const PERSIST_INTERVAL_MS = 5000;
/** How often the native player reports its status. */
const STATUS_INTERVAL_MS = 500;
/** "Previous" restarts the current chapter when further in than this. */
const RESTART_THRESHOLD_SEC = 3;
/** A book this close to its end counts as finished. */
const FINISHED_MARGIN_SEC = 2;

type Subscription = { remove: () => void };

type OpenOptions = {
  positionSec?: number;
  autoplay?: boolean;
};

const isPlaybackRate = (value: number): value is PlaybackRate => (PLAYBACK_RATES as readonly number[]).includes(value);

/**
 * The playback engine.
 *
 * It is a module-level singleton created outside of React, so it keeps running
 * while screens mount and unmount and while the app is in the background. The
 * native side (a foreground media service on Android, the audio background
 * mode on iOS) keeps the audio alive when the app is minimized or the screen
 * is locked.
 *
 * A book is one continuous audio file. Chapters are positions inside it, so
 * moving between chapters is a seek and the next chapter starts on its own.
 */
class PlayerService {
  private player: AudioPlayer | null = null;
  private statusSubscription: Subscription | null = null;
  private appStateSubscription: NativeEventSubscription | null = null;

  private initialized = false;
  private loadHandled = false;
  private pendingSeekSec: number | null = null;
  private pendingPlay = false;
  private wasPlaying = false;
  private lastPersistAt = 0;
  private lockScreenChapter = -1;
  /**
   * Chapter being listened to and the jump count at that time. When the next
   * chapter starts with the same jump count, the chapter was heard to its end
   * (not skipped), and it earns XP.
   */
  private chapterWatch: { bookId: string; chapterIndex: number; seekCount: number } | null = null;
  private lockScreenActive = false;
  private notificationsRequested = false;

  /** Configures the audio session. Safe to call more than once. */
  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      // Required for lock screen controls. Other apps pause while a book plays
      // and the system pauses the book for calls and other interruptions.
      interruptionMode: 'doNotMix',
    });

    this.appStateSubscription = AppState.addEventListener('change', this.handleAppState);
  }

  /** Puts the last listened book back in the player, paused where it stopped. */
  async restoreLastSession(): Promise<void> {
    const session = await playbackRepository.loadSession();
    if (!session || usePlayerStore.getState().bookId) return;

    const book = this.getBook(session.bookId);
    if (!book) {
      await playbackRepository.clearSession();
      return;
    }

    const rate = isPlaybackRate(session.rate) ? session.rate : useSettingsStore.getState().playbackRate;
    usePlayerStore.setState({
      ...initialPlayerState,
      bookId: book.id,
      positionSec: session.positionSec,
      durationSec: book.durationSec,
      chapterIndex: findChapterIndex(book.chapters, session.positionSec),
      rate,
    });
  }

  /** Loads a book. Resumes from its saved progress unless a position is given. */
  async open(bookId: string, options: OpenOptions = {}): Promise<void> {
    await this.initialize();
    const book = this.getBook(bookId);
    if (!book) return;

    const state = usePlayerStore.getState();
    if (this.player && state.bookId === bookId && !state.playbackError) {
      if (options.positionSec !== undefined) await this.seekTo(options.positionSec);
      if (options.autoplay) this.play();
      return;
    }

    await this.persist();
    this.releasePlayer();

    const saved = useProgressStore.getState().progress[bookId];
    const savedPosition = saved && !saved.finished ? saved.positionSec : 0;
    const resumeFrom = state.bookId === bookId ? state.positionSec : savedPosition;
    const startAt = Math.max(0, options.positionSec ?? resumeFrom);
    const rate = state.bookId === bookId ? state.rate : useSettingsStore.getState().playbackRate;

    usePlayerStore.setState({
      ...initialPlayerState,
      bookId,
      positionSec: startAt,
      durationSec: book.durationSec,
      chapterIndex: findChapterIndex(book.chapters, startAt),
      rate,
      isBuffering: true,
      seekCount: state.seekCount + 1,
    });

    const uri = book.audioSource ? audioSourceService.resolveUri(book.audioSource) : null;
    if (!uri) {
      usePlayerStore.setState({
        isBuffering: false,
        playbackError: i18n.t(book.audioSource ? 'errors.audioFileMissing' : 'errors.bookHasNoAudio'),
      });
      return;
    }

    this.loadHandled = false;
    this.pendingSeekSec = startAt > 0 ? startAt : null;
    this.pendingPlay = options.autoplay ?? false;
    this.wasPlaying = false;
    this.lockScreenChapter = -1;

    try {
      const player = createAudioPlayer({ uri }, { updateInterval: STATUS_INTERVAL_MS });
      this.player = player;
      this.statusSubscription = player.addListener('playbackStatusUpdate', this.handleStatus);
    } catch (error) {
      this.fail(error instanceof Error ? error.message : i18n.t('errors.audioNotOpened'));
    }
  }

  play(): void {
    const { bookId, positionSec, durationSec, playbackError: error } = usePlayerStore.getState();
    if (!bookId) return;

    // No native player yet (restored session), or the last attempt failed.
    if (!this.player || error) {
      void this.open(bookId, { autoplay: true });
      return;
    }
    if (!this.loadHandled) {
      this.pendingPlay = true;
      return;
    }
    // Pressing play on a finished book starts it again.
    if (durationSec > 0 && positionSec >= durationSec - FINISHED_MARGIN_SEC) {
      void this.player.seekTo(0);
    }
    audioFocus.claim('book');
    void this.requestNotifications();
    this.applyRate();
    this.player.play();
    this.activateLockScreen();
  }

  pause(): void {
    this.pendingPlay = false;
    this.player?.pause();
  }

  toggle(): void {
    if (usePlayerStore.getState().isPlaying || this.pendingPlay) {
      this.pause();
    } else {
      this.play();
    }
  }

  async seekTo(positionSec: number): Promise<void> {
    const state = usePlayerStore.getState();
    const book = state.bookId ? this.getBook(state.bookId) : undefined;
    if (!book) return;

    const limit = state.durationSec > 0 ? state.durationSec : Number.MAX_SAFE_INTEGER;
    const target = clamp(positionSec, 0, limit);
    usePlayerStore.setState({
      positionSec: target,
      chapterIndex: findChapterIndex(book.chapters, target),
      seekCount: state.seekCount + 1,
    });

    if (this.player && this.loadHandled) {
      try {
        await this.player.seekTo(target);
      } catch {
        // The next status update puts the real position back in the store.
      }
    } else {
      // Applied as soon as the audio is loaded.
      this.pendingSeekSec = target;
    }
    await this.persist();
  }

  seekBy(deltaSec: number): Promise<void> {
    return this.seekTo(usePlayerStore.getState().positionSec + deltaSec);
  }

  skipBack(): Promise<void> {
    return this.seekBy(-useSettingsStore.getState().skipBackSec);
  }

  skipForward(): Promise<void> {
    return this.seekBy(useSettingsStore.getState().skipForwardSec);
  }

  async playChapter(index: number): Promise<void> {
    const { bookId } = usePlayerStore.getState();
    const chapter = bookId ? this.getBook(bookId)?.chapters[index] : undefined;
    if (!chapter) return;
    await this.seekTo(chapter.startSec);
    this.play();
  }

  async nextChapter(): Promise<void> {
    const { bookId, chapterIndex } = usePlayerStore.getState();
    const next = bookId ? this.getBook(bookId)?.chapters[chapterIndex + 1] : undefined;
    if (next) await this.seekTo(next.startSec);
  }

  async previousChapter(): Promise<void> {
    const { bookId, chapterIndex, positionSec } = usePlayerStore.getState();
    const chapters = bookId ? this.getBook(bookId)?.chapters : undefined;
    const current = chapters?.[chapterIndex];
    if (!chapters || !current) return;

    const restart = positionSec - current.startSec > RESTART_THRESHOLD_SEC || chapterIndex === 0;
    await this.seekTo(restart ? current.startSec : chapters[chapterIndex - 1].startSec);
  }

  setRate(rate: PlaybackRate): void {
    usePlayerStore.setState({ rate });
    useSettingsStore.getState().setPlaybackRate(rate);
    this.applyRate();
    void this.persist();
  }

  /** Saves the position, unloads the audio and clears the player. */
  async stop(): Promise<void> {
    this.pause();
    await this.persist();
    this.releasePlayer();
    usePlayerStore.setState(initialPlayerState);
    await playbackRepository.clearSession();
  }

  /** Stops playback if the given book is the one loaded. */
  async stopIfPlaying(bookId: string): Promise<void> {
    if (usePlayerStore.getState().bookId === bookId) await this.stop();
  }

  /** Reloads the loaded book after its audio source has changed. */
  async reloadIfLoaded(bookId: string): Promise<void> {
    const state = usePlayerStore.getState();
    if (state.bookId !== bookId) return;
    const wasPlaying = state.isPlaying;
    this.releasePlayer();
    usePlayerStore.setState({ playbackError: null, isPlaying: false, isLoaded: false });
    await this.open(bookId, { positionSec: state.positionSec, autoplay: wasPlaying });
  }

  /** Writes the current position to storage right away. */
  async persist(): Promise<void> {
    const { bookId, positionSec, durationSec, chapterIndex, rate } = usePlayerStore.getState();
    const book = bookId ? this.getBook(bookId) : undefined;
    if (!book) return;

    const now = Date.now();
    this.lastPersistAt = now;
    const chapterId = book.chapters[chapterIndex]?.id ?? null;
    const finished = durationSec > 0 && positionSec >= durationSec - FINISHED_MARGIN_SEC;

    try {
      await Promise.all([
        useProgressStore.getState().setProgress({
          bookId: book.id,
          chapterId,
          chapterIndex,
          positionSec,
          durationSec,
          finished,
          updatedAt: now,
        }),
        playbackRepository.saveSession({ bookId: book.id, chapterId, positionSec, rate, updatedAt: now }),
      ]);
    } catch {
      // Storage errors must never interrupt playback. The next tick retries.
    }
  }

  private getBook(bookId: string): Audiobook | undefined {
    return useLibraryStore.getState().books[bookId];
  }

  private handleStatus = (status: AudioStatus): void => {
    const state = usePlayerStore.getState();
    const book = state.bookId ? this.getBook(state.bookId) : undefined;
    if (!book || !this.player) return;

    if (status.error) {
      this.fail(status.error);
      return;
    }

    if (status.isLoaded && !this.loadHandled) {
      this.loadHandled = true;
      void this.finishLoading();
    }

    const durationSec = status.duration > 0 ? status.duration : state.durationSec;
    if (status.duration > 0) void useLibraryStore.getState().setDuration(book.id, status.duration);

    // Until the initial seek has been applied the native position is still 0.
    const positionSec = this.pendingSeekSec ?? status.currentTime;
    const chapterIndex = findChapterIndex(book.chapters, positionSec);

    usePlayerStore.setState({
      positionSec,
      durationSec,
      chapterIndex,
      isPlaying: status.playing,
      isBuffering: status.isBuffering,
      isLoaded: status.isLoaded,
    });

    if (chapterIndex !== this.lockScreenChapter && status.playing) {
      this.updateLockScreen(book, chapterIndex);
    }

    this.rewardFinishedChapter(book.id, chapterIndex, status);

    // Playback started by a headset button, the notification or the system
    // (after a call) never goes through play(). Make sure the media session
    // and its foreground service are active, or the OS may stop the audio
    // once the screen is locked.
    if (status.playing && !this.lockScreenActive) this.activateLockScreen();

    const stopped = this.wasPlaying && !status.playing;
    this.wasPlaying = status.playing;

    // Persist when playback pauses, is interrupted or ends, and on a timer
    // while it runs, so a killed app loses a few seconds at most.
    const due = status.playing && Date.now() - this.lastPersistAt >= PERSIST_INTERVAL_MS;
    if (stopped || status.didJustFinish || due) void this.persist();
  };

  private rewardFinishedChapter(bookId: string, chapterIndex: number, status: AudioStatus): void {
    const { seekCount } = usePlayerStore.getState();
    const watch = this.chapterWatch;
    const isSameListen = watch !== null && watch.bookId === bookId && watch.seekCount === seekCount;
    const reachedNext = isSameListen && chapterIndex === watch.chapterIndex + 1;
    const reachedEnd = isSameListen && status.didJustFinish && chapterIndex === watch.chapterIndex;
    if (reachedNext || reachedEnd) useRewardStore.getState().awardChapter(bookId, watch.chapterIndex);
    if (status.playing || !isSameListen) this.chapterWatch = { bookId, chapterIndex, seekCount };
  }

  private async finishLoading(): Promise<void> {
    const player = this.player;
    if (!player) return;

    this.applyRate();
    const target = this.pendingSeekSec;
    if (target !== null) {
      try {
        await player.seekTo(target);
      } catch {
        // Playback simply starts from the beginning.
      }
      this.pendingSeekSec = null;
    }
    if (this.pendingPlay && this.player === player) {
      this.pendingPlay = false;
      this.play();
    }
  }

  private applyRate(): void {
    if (!this.player) return;
    this.player.shouldCorrectPitch = true;
    this.player.setPlaybackRate(usePlayerStore.getState().rate, 'high');
  }

  private activateLockScreen(): void {
    const { bookId, chapterIndex } = usePlayerStore.getState();
    const book = bookId ? this.getBook(bookId) : undefined;
    if (!book || !this.player) return;

    const { skipBackSec, skipForwardSec } = useSettingsStore.getState();
    this.player.setActiveForLockScreen(true, this.lockScreenMetadata(book, chapterIndex), {
      showSeekBackward: true,
      showSeekForward: true,
      seekBackwardIntervalSeconds: skipBackSec,
      seekForwardIntervalSeconds: skipForwardSec,
    });
    this.lockScreenChapter = chapterIndex;
    this.lockScreenActive = true;
  }

  private updateLockScreen(book: Audiobook, chapterIndex: number): void {
    this.lockScreenChapter = chapterIndex;
    this.player?.updateLockScreenMetadata(this.lockScreenMetadata(book, chapterIndex));
  }

  private lockScreenMetadata(book: Audiobook, chapterIndex: number) {
    const chapter = book.chapters[chapterIndex];
    const hasChapters = book.chapters.length > 1 && chapter !== undefined;
    return {
      title: hasChapters ? chapter.title : book.title,
      artist: book.author,
      albumTitle: book.title,
      ...(book.thumbnailUrl ? { artworkUrl: book.thumbnailUrl } : {}),
    };
  }

  /** Android 13 and later need this to show the media notification. */
  private async requestNotifications(): Promise<void> {
    if (this.notificationsRequested || Platform.OS !== 'android') return;
    this.notificationsRequested = true;
    try {
      await requestNotificationPermissionsAsync();
    } catch {
      // Playback works without the notification.
    }
  }

  private fail(message: string): void {
    this.pendingPlay = false;
    usePlayerStore.setState({ playbackError: message, isPlaying: false, isBuffering: false });
    void this.persist();
  }

  private releasePlayer(): void {
    this.statusSubscription?.remove();
    this.statusSubscription = null;
    if (this.player) {
      try {
        this.player.clearLockScreenControls();
        this.player.remove();
      } catch {
        // The native player may already be gone.
      }
    }
    this.player = null;
    this.loadHandled = false;
    this.pendingSeekSec = null;
    this.pendingPlay = false;
    this.wasPlaying = false;
    this.lockScreenChapter = -1;
    this.lockScreenActive = false;
  }

  private handleAppState = (next: AppStateStatus): void => {
    if (next !== 'active') void this.persist();
  };
}

export const playerService = new PlayerService();

audioFocus.register('book', () => playerService.pause());
