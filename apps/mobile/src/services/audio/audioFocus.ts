/** Things in the app that make sound: the book player, the read-aloud voice, a flashcard read aloud. */
export type AudioOwner = 'book' | 'readAloud' | 'speech';

const pausers = new Map<AudioOwner, () => void>();

/**
 * Makes sure only one thing talks at a time. Each audio service registers how
 * to pause itself, and claims the focus before it starts: the others pause.
 * Services never import each other for this, which would make import cycles.
 */
export const audioFocus = {
  register(owner: AudioOwner, pause: () => void): void {
    pausers.set(owner, pause);
  },

  claim(owner: AudioOwner): void {
    pausers.forEach((pause, other) => {
      if (other !== owner) pause();
    });
  },
};
