import { createAudioPlaylist, type AudioPlaylist, type AudioPlaylistStatus } from 'expo-audio';
import { toast } from 'sonner-native';

import { speakerIdFor, type EnglishVoiceKey, type ReadAloudRate } from '@/constants/readAloudVoices';
import { i18n } from '@/i18n/i18n';
import { audioFocus } from '@/services/audio/audioFocus';
import { playerService } from '@/services/audio/playerService';
import { textBookFiles } from '@/services/storage/textBookFiles';
import { initialReadAloudState, useReadAloudStore } from '@/store/readAloudStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTextBookStore } from '@/store/textBookStore';
import type { TextBook } from '@/types/textBook';
import { isSpeakable, toReadingText, type ReadingText } from '@/utils/readingText';
import { textChapterTitle } from '@/utils/textBookFormat';

import { ttsEngine } from './ttsEngine';

/**
 * Sentences made ahead of the one being heard. Making a sentence takes about
 * as long as hearing it on a mid-range phone (a guess, not measured), so a
 * few in reserve absorb slow ones.
 */
const SENTENCES_AHEAD = 4;
/** Played clips kept on disk, so "previous" does not have to make them again. */
const KEPT_BEHIND = 1;
const STATUS_INTERVAL_MS = 250;
/**
 * The native playlist reports `playing: false` for a moment after our own
 * play, skip and clear commands. During this time its status is not taken as
 * a pause from the lock screen.
 */
const COMMAND_SETTLE_MS = 800;
/** A clip this close to its end, stopped, has finished. */
const END_MARGIN_SEC = 0.2;

type OpenOptions = { chapterIndex?: number; sentenceIndex?: number; autoplay?: boolean };

type OpenChapter = { bookId: string; chapterIndex: number; reading: ReadingText };

const clampIndex = (value: number, count: number): number => Math.min(Math.max(0, Math.floor(value)), Math.max(0, count - 1));

const errorMessage = (error: unknown): string => (error instanceof Error && error.message ? error.message : i18n.t('errors.readAloudFailed'));

/**
 * Reads a text book aloud with the on-device voice.
 *
 * Each sentence becomes a short WAV clip in the cache, queued in an expo-audio
 * playlist a few sentences ahead of the listener. The playlist moves from clip
 * to clip natively, so reading goes on with the screen locked, and its
 * lock-screen controls skip sentences. When a clip starts, the matching
 * sentence is highlighted and the position is saved. Played clips are
 * deleted, so the cache never holds more than a few seconds of audio.
 *
 * Like the book player it is a module-level singleton that outlives screens.
 */
class ReadAloudService {
  private playlist: AudioPlaylist | null = null;
  private subscriptions: { remove: () => void }[] = [];
  private chapter: OpenChapter | null = null;
  /** Sentence index of each playlist track, and its clip (`null` once deleted). */
  private trackSentences: number[] = [];
  private trackUris: (string | null)[] = [];
  /** Next sentence to make. */
  private nextToMake = 0;
  /** Goes up on every jump: clips made for an older session are thrown away. */
  private session = 0;
  private wantsToPlay = false;
  private isFilling = false;
  /** The last clip ended before the next one was ready. */
  private isStalled = false;
  /** A chapter's text is being read from disk: nothing is made until it is there. */
  private isLoadingChapter = false;
  private lastCommandAt = 0;

  constructor() {
    audioFocus.register('readAloud', () => this.pause());
  }

  /** Opens a text book where reading stopped, or at the given chapter and sentence. */
  async open(bookId: string, options: OpenOptions = {}): Promise<void> {
    const book = this.getBook(bookId);
    if (!book) return;
    await playerService.initialize();

    const state = useReadAloudStore.getState();
    const isJump = options.chapterIndex !== undefined || options.sentenceIndex !== undefined;
    if (state.bookId === bookId && this.chapter) {
      if (isJump) await this.jumpTo(options.chapterIndex ?? state.chapterIndex, options.sentenceIndex ?? 0);
      if (options.autoplay) this.play();
      return;
    }
    if (state.bookId) await this.stop();

    const saved = useTextBookStore.getState().positions[bookId];
    const resume = saved && !saved.isFinished ? saved : undefined;
    const chapterIndex = clampIndex(options.chapterIndex ?? resume?.chapterIndex ?? 0, book.chapters.length);
    const sentenceIndex = options.sentenceIndex ?? (options.chapterIndex === undefined ? (resume?.sentenceIndex ?? 0) : 0);
    useReadAloudStore.setState({ ...initialReadAloudState, bookId, rate: useSettingsStore.getState().readAloudRate, jumpCount: state.jumpCount + 1 });
    // Only opening the book must not mark a finished book as started again.
    await this.loadChapter(chapterIndex, sentenceIndex, { savePosition: false });
    if (options.autoplay) this.play();
  }

  play(): void {
    const { bookId } = useReadAloudStore.getState();
    if (!bookId) return;
    if (!this.chapter) {
      void this.open(bookId, { autoplay: true });
      return;
    }
    audioFocus.claim('readAloud');
    this.wantsToPlay = true;
    this.touch();
    useReadAloudStore.setState({ isPlaying: true, readError: null });

    // Pressing play on a finished book starts it again.
    if (useTextBookStore.getState().positions[bookId]?.isFinished) {
      useReadAloudStore.setState({ isPreparing: true });
      void this.loadChapter(0, 0);
      return;
    }

    const playlist = this.ensurePlaylist();
    const hasClip = this.trackSentences.length > 0 && !this.isStalled;
    if (hasClip) {
      playlist.play();
      this.activateLockScreen();
    } else {
      useReadAloudStore.setState({ isPreparing: true });
    }
    void this.fill(this.session);
  }

  pause(): void {
    this.wantsToPlay = false;
    this.touch();
    this.playlist?.pause();
    useReadAloudStore.setState({ isPlaying: false, isPreparing: false });
  }

  toggle(): void {
    if (this.wantsToPlay) this.pause();
    else this.play();
  }

  /** Starts reading at a sentence of the open chapter (a tapped sentence). */
  async jumpTo(chapterIndex: number, sentenceIndex: number): Promise<void> {
    const chapter = this.chapter;
    if (!chapter) return;
    if (chapterIndex !== chapter.chapterIndex) {
      await this.loadChapter(chapterIndex, sentenceIndex);
      return;
    }
    const track = this.trackSentences.indexOf(sentenceIndex);
    if (track !== -1 && this.trackUris[track] && this.playlist) {
      this.touch();
      this.playlist.skipTo(track);
      if (this.wantsToPlay) this.playlist.play();
      this.bumpJump();
      return;
    }
    this.restartAt(clampIndex(sentenceIndex, chapter.reading.sentences.length));
  }

  nextSentence(): void {
    const { chapterIndex, sentenceIndex, sentenceCount } = useReadAloudStore.getState();
    if (sentenceIndex + 1 < sentenceCount) void this.jumpTo(chapterIndex, sentenceIndex + 1);
    else void this.nextChapter();
  }

  previousSentence(): void {
    const { chapterIndex, sentenceIndex } = useReadAloudStore.getState();
    void this.jumpTo(chapterIndex, Math.max(0, sentenceIndex - 1));
  }

  async playChapter(index: number): Promise<void> {
    const book = this.currentBook();
    if (!book || index < 0 || index >= book.chapters.length) return;
    await this.loadChapter(index, 0);
  }

  async nextChapter(): Promise<void> {
    await this.playChapter(useReadAloudStore.getState().chapterIndex + 1);
  }

  async previousChapter(): Promise<void> {
    await this.playChapter(useReadAloudStore.getState().chapterIndex - 1);
  }

  /** Speed changes apply at once: the player speeds the voice up, the clips stay the same. */
  setRate(rate: ReadAloudRate): void {
    useSettingsStore.getState().setReadAloudRate(rate);
    useReadAloudStore.setState({ rate });
    if (this.playlist) this.playlist.playbackRate = rate;
  }

  /** Another English voice: the sentences already made are made again with it. */
  setEnglishVoice(voice: EnglishVoiceKey): void {
    useSettingsStore.getState().setReadAloudVoice(voice);
    const book = this.currentBook();
    if (book?.language === 'en' && this.chapter) this.restartAt(useReadAloudStore.getState().sentenceIndex);
  }

  /** Stops reading and frees the voice engine memory. */
  async stop(): Promise<void> {
    this.session += 1;
    this.wantsToPlay = false;
    this.isFilling = false;
    this.isStalled = false;
    this.chapter = null;
    this.trackSentences = [];
    this.trackUris = [];
    this.releasePlaylist();
    ttsEngine.clearClips();
    useReadAloudStore.setState({ ...initialReadAloudState, jumpCount: useReadAloudStore.getState().jumpCount });
    await ttsEngine.release();
  }

  /** Call before deleting a text book. */
  async stopIfReading(bookId: string): Promise<void> {
    if (useReadAloudStore.getState().bookId === bookId) await this.stop();
  }

  private async loadChapter(chapterIndex: number, sentenceIndex: number, { savePosition = true } = {}): Promise<void> {
    const { bookId } = useReadAloudStore.getState();
    const book = bookId ? this.getBook(bookId) : undefined;
    if (!bookId || !book) return;
    const session = this.restart();
    const index = clampIndex(chapterIndex, book.chapters.length);
    this.isLoadingChapter = true;
    let text: string;
    try {
      text = await textBookFiles.readChapter(bookId, index);
    } finally {
      if (session === this.session) this.isLoadingChapter = false;
    }
    if (session !== this.session) return;

    const reading = toReadingText(text);
    const start = clampIndex(sentenceIndex, reading.sentences.length);
    this.chapter = { bookId, chapterIndex: index, reading };
    this.nextToMake = start;
    useReadAloudStore.setState((state) => ({
      chapterIndex: index,
      sentenceIndex: start,
      sentenceCount: reading.sentences.length,
      jumpCount: state.jumpCount + 1,
      readError: null,
    }));
    if (savePosition) useTextBookStore.getState().setPosition(bookId, index, start, reading.sentences.length);
    if (this.wantsToPlay) {
      useReadAloudStore.setState({ isPreparing: true });
      this.updateLockScreen();
      void this.fill(session);
    }
  }

  /** Starts over at a sentence of the open chapter, throwing the queued clips away. */
  private restartAt(sentenceIndex: number): void {
    const chapter = this.chapter;
    if (!chapter) return;
    const session = this.restart();
    this.nextToMake = sentenceIndex;
    useReadAloudStore.setState((state) => ({ sentenceIndex, jumpCount: state.jumpCount + 1 }));
    useTextBookStore.getState().setPosition(chapter.bookId, chapter.chapterIndex, sentenceIndex, chapter.reading.sentences.length);
    if (this.wantsToPlay) {
      useReadAloudStore.setState({ isPreparing: true });
      void this.fill(session);
    }
  }

  /** Empties the queue for a new start. Returns the new session. */
  private restart(): number {
    this.session += 1;
    this.isFilling = false;
    this.isStalled = false;
    this.isLoadingChapter = false;
    this.touch();
    this.playlist?.clear();
    this.trackUris.forEach((uri) => {
      if (uri) ttsEngine.discardClip(uri);
    });
    this.trackSentences = [];
    this.trackUris = [];
    return this.session;
  }

  /** Makes sentences until `SENTENCES_AHEAD` are queued after the one playing. */
  private async fill(session: number): Promise<void> {
    if (this.isFilling || this.isLoadingChapter || !this.chapter) return;
    this.isFilling = true;
    try {
      const book = this.currentBook();
      if (!book) return;
      await this.prepareVoice(book, session);
      while (session === this.session && this.chapter) {
        const { reading } = this.chapter;
        const playing = Math.max(0, this.playlist?.currentIndex ?? 0);
        if (this.trackSentences.length - 1 - playing >= SENTENCES_AHEAD) break;
        if (this.nextToMake >= reading.sentences.length) break;

        const index = this.nextToMake;
        this.nextToMake += 1;
        const sentence = reading.sentences[index];
        if (!isSpeakable(sentence.text)) continue;

        const speakerId = speakerIdFor(book.language, useSettingsStore.getState().readAloudVoice);
        const uri = await ttsEngine.synthesize(book.language, speakerId, sentence.text, `${session}_${index}`);
        if (session !== this.session) {
          if (uri) ttsEngine.discardClip(uri);
          return;
        }
        if (uri) this.addTrack(uri, index);
      }
      if (session === this.session && this.isStalled && this.isChapterQueued()) this.finishChapter();
    } catch (error) {
      if (session === this.session) this.fail(error);
    } finally {
      if (session === this.session) this.isFilling = false;
    }
  }

  private async prepareVoice(book: TextBook, session: number): Promise<void> {
    if (await ttsEngine.isVoiceDownloaded(book.language)) {
      await ttsEngine.prepare(book.language);
      return;
    }
    useReadAloudStore.setState({ voiceDownload: { ratio: 0, phase: 'downloading' } });
    try {
      await ttsEngine.prepare(book.language, (progress) => {
        if (session === this.session) useReadAloudStore.setState({ voiceDownload: progress });
      });
    } finally {
      useReadAloudStore.setState({ voiceDownload: null });
    }
  }

  private addTrack(uri: string, sentenceIndex: number): void {
    const playlist = this.ensurePlaylist();
    this.trackSentences.push(sentenceIndex);
    this.trackUris.push(uri);
    playlist.add({ uri });
    if (!this.wantsToPlay) return;

    const isFirst = this.trackSentences.length === 1;
    if (isFirst || this.isStalled) {
      this.isStalled = false;
      this.touch();
      if (!isFirst) playlist.skipTo(this.trackSentences.length - 1);
      playlist.play();
      this.activateLockScreen();
      useReadAloudStore.setState({ isPreparing: false });
    }
  }

  private isChapterQueued(): boolean {
    return !!this.chapter && this.nextToMake >= this.chapter.reading.sentences.length;
  }

  /** The last sentence of the chapter was heard: the next chapter starts, or the book is finished. */
  private finishChapter(): void {
    const chapter = this.chapter;
    const book = this.currentBook();
    if (!chapter || !book) return;
    if (chapter.chapterIndex + 1 < book.chapters.length) {
      void this.loadChapter(chapter.chapterIndex + 1, 0);
      return;
    }
    const lastSentence = Math.max(0, chapter.reading.sentences.length - 1);
    useTextBookStore.getState().setPosition(book.id, chapter.chapterIndex, lastSentence, chapter.reading.sentences.length, true);
    this.pause();
    this.isStalled = false;
  }

  private handleStatus = (status: AudioPlaylistStatus): void => {
    const isLastTrack = status.trackCount > 0 && status.currentIndex >= status.trackCount - 1;
    const hasEnded = isLastTrack && !status.playing && status.duration > 0 && status.currentTime >= status.duration - END_MARGIN_SEC;

    if (hasEnded && this.wantsToPlay) {
      if (this.isStalled) return;
      this.isStalled = true;
      if (this.isChapterQueued() && !this.isFilling) {
        this.finishChapter();
        return;
      }
      useReadAloudStore.setState({ isPreparing: true });
      void this.fill(this.session);
      return;
    }

    // Play and pause from the lock screen, a headset or the system (a call)
    // do not go through play() and pause().
    // While the next clip is being made the playlist is empty or stopped: that is not a pause.
    const isSettled = Date.now() - this.lastCommandAt > COMMAND_SETTLE_MS;
    const isWaitingForClip = this.trackSentences.length === 0 || useReadAloudStore.getState().isPreparing;
    if (isSettled && status.isLoaded && !this.isStalled && !isWaitingForClip && status.playing !== this.wantsToPlay) {
      this.wantsToPlay = status.playing;
      if (status.playing) {
        audioFocus.claim('readAloud');
        void this.fill(this.session);
      }
      useReadAloudStore.setState({ isPlaying: status.playing, isPreparing: false });
    }
  };

  private handleTrackChanged = ({ currentIndex }: { previousIndex: number; currentIndex: number }): void => {
    const chapter = this.chapter;
    const sentenceIndex = this.trackSentences[currentIndex];
    if (!chapter || sentenceIndex === undefined) return;
    useReadAloudStore.setState({ sentenceIndex });
    useTextBookStore.getState().setPosition(chapter.bookId, chapter.chapterIndex, sentenceIndex, chapter.reading.sentences.length);

    const old = currentIndex - 1 - KEPT_BEHIND;
    const oldUri = this.trackUris[old];
    if (old >= 0 && oldUri) {
      ttsEngine.discardClip(oldUri);
      this.trackUris[old] = null;
    }
    void this.fill(this.session);
  };

  private ensurePlaylist(): AudioPlaylist {
    if (this.playlist) return this.playlist;
    const playlist = createAudioPlaylist({ sources: [], updateInterval: STATUS_INTERVAL_MS, loop: 'none' });
    playlist.playbackRate = useReadAloudStore.getState().rate;
    this.subscriptions = [playlist.addListener('playlistStatusUpdate', this.handleStatus), playlist.addListener('trackChanged', this.handleTrackChanged)];
    this.playlist = playlist;
    return playlist;
  }

  private releasePlaylist(): void {
    this.subscriptions.forEach((subscription) => subscription.remove());
    this.subscriptions = [];
    if (this.playlist) {
      try {
        this.playlist.clearLockScreenControls();
        this.playlist.destroy();
      } catch {
        // The native playlist may already be gone.
      }
    }
    this.playlist = null;
  }

  private activateLockScreen(): void {
    const metadata = this.lockScreenMetadata();
    if (!metadata || !this.playlist) return;
    this.playlist.setActiveForLockScreen(true, metadata, { showNextTrack: true, showPreviousTrack: true });
  }

  private updateLockScreen(): void {
    const metadata = this.lockScreenMetadata();
    if (metadata) this.playlist?.updateLockScreenMetadata(metadata);
  }

  private lockScreenMetadata() {
    const book = this.currentBook();
    const chapter = book?.chapters[useReadAloudStore.getState().chapterIndex];
    if (!book || !chapter) return null;
    const hasChapters = book.chapters.length > 1;
    return {
      title: hasChapters ? textChapterTitle(chapter, i18n.t) : book.title,
      artist: book.author || undefined,
      albumTitle: book.title,
    };
  }

  private fail(error: unknown): void {
    const message = errorMessage(error);
    this.wantsToPlay = false;
    this.playlist?.pause();
    useReadAloudStore.setState({ readError: message, isPlaying: false, isPreparing: false, voiceDownload: null });
    toast.error(i18n.t('readAloud.failedTitle'), { description: message });
  }

  private bumpJump(): void {
    useReadAloudStore.setState((state) => ({ jumpCount: state.jumpCount + 1 }));
  }

  private touch(): void {
    this.lastCommandAt = Date.now();
  }

  private currentBook(): TextBook | undefined {
    const { bookId } = useReadAloudStore.getState();
    return bookId ? this.getBook(bookId) : undefined;
  }

  private getBook(bookId: string): TextBook | undefined {
    return useTextBookStore.getState().books[bookId];
  }
}

export const readAloudService = new ReadAloudService();
