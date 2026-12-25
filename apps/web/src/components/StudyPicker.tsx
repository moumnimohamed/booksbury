import { Check, Folder, Zap } from 'lucide-react';
import type { CardCollection } from '@booksbury/shared';
import { learningCounts, type CardProgress } from '../../../mobile/src/utils/learning';
import type { Flashcard } from '@/lib/types';

type LoadStatus = 'loading' | 'ready' | 'error';

type Props = {
  choices: CardCollection[];
  selectedId: string | null;
  cards: Flashcard[];
  cardsStatus: LoadStatus;
  progress: Record<string, CardProgress>;
  progressStatus: LoadStatus;
  onSelect: (id: string) => void;
  onStart: () => void;
  onRetryCards: () => void;
  onRetryProgress: () => void;
};

export function StudyPicker({ choices, selectedId, cards, cardsStatus, progress, progressStatus,
  onSelect, onStart, onRetryCards, onRetryProgress }: Props) {
  const choice = choices.find((item) => item.id === selectedId);
  const ready = !!choice && cardsStatus === 'ready' && progressStatus === 'ready';
  const counts = ready ? learningCounts(cards, progress) : null;
  const still = counts ? counts.total - counts.known : 0;
  const knownPercent = counts?.total ? Math.round(counts.known / counts.total * 100) : 0;

  return <div className="content study-picker">
    <div className="study-picker-intro">
      <h2>Choose a collection</h2>
      <p className="muted">Select the words you want to study. Your progress appears before you start.</p>
    </div>
    <div className="study-picker-choices" aria-label="Collections to study">
      {choices.map((item) => <button key={item.id} type="button" aria-pressed={selectedId === item.id}
        onClick={() => onSelect(item.id)}>
        <Folder size={21} aria-hidden="true" />
        <span>{item.name}</span>
        {selectedId === item.id && <Check size={19} aria-hidden="true" />}
      </button>)}
    </div>
    {choice && <section className="study-picker-results" aria-labelledby="study-picker-results-title">
      <h3 id="study-picker-results-title">{choice.name}</h3>
      {cardsStatus === 'loading' && <p role="status">Loading this collection…</p>}
      {cardsStatus === 'error' && <p role="alert">Could not load this collection. <button className="secondary-btn" onClick={onRetryCards}>Try again</button></p>}
      {progressStatus === 'loading' && <p role="status">Loading your study progress…</p>}
      {progressStatus === 'error' && <p role="alert">Could not load your study progress. <button className="secondary-btn" onClick={onRetryProgress}>Try again</button></p>}
      {counts && <>
        <div className="study-picker-stats">
          <div><strong>{counts.known}</strong><span>Known</span></div>
          <div><strong>{still}</strong><span>Still to learn</span></div>
          <div><strong>{counts.total}</strong><span>Total cards</span></div>
        </div>
        <div className="study-picker-meter" role="progressbar" aria-label="Words known" aria-valuemin={0}
          aria-valuemax={counts.total || 1} aria-valuenow={counts.known}>
          <span style={{ width: `${knownPercent}%` }} />
        </div>
        <p className="study-picker-breakdown">{counts.toReview} for weekly review · {counts.learning} learning · {counts.new} new</p>
        <button className="primary-btn" type="button" disabled={still === 0} onClick={onStart}>
          <Zap size={18} aria-hidden="true" /> {still > 0 ? `Study ${still} cards` : counts.total === 0 ? 'No cards in this collection' : 'All cards known'}
        </button>
      </>}
    </section>}
  </div>;
}
