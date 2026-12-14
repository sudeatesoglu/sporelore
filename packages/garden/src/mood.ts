export type Mood = 'day' | 'night';

/** Where the choice is kept in the browser. */
export const MOOD_KEY = 'sporelore mood';

export type MoodWatch = {
  readonly mood: Mood;
  /** Changes the mood and remembers the choice for the next visit. */
  toggle(): void;
  dispose(): void;
};

/**
 * The mood of the garden. A visitor's own choice wins and is remembered.
 * Without one, it follows the light or dark setting of their device, also
 * when that changes while the page is open.
 */
export function watchMood(view: Window, onChange: (mood: Mood) => void): MoodWatch {
  const dark = view.matchMedia('(prefers-color-scheme: dark)');
  const fromDevice = (): Mood => (dark.matches ? 'night' : 'day');
  let mood = readChoice(view) ?? fromDevice();

  const follow = () => {
    if (readChoice(view) !== undefined) return;
    const next = fromDevice();
    if (next === mood) return;
    mood = next;
    onChange(mood);
  };
  dark.addEventListener('change', follow);

  return {
    get mood() {
      return mood;
    },
    toggle() {
      mood = mood === 'day' ? 'night' : 'day';
      try {
        view.localStorage.setItem(MOOD_KEY, mood);
      } catch {
        // Storage can be switched off. The choice then lasts for this visit.
      }
      onChange(mood);
    },
    dispose() {
      dark.removeEventListener('change', follow);
    },
  };
}

function readChoice(view: Window): Mood | undefined {
  try {
    const kept = view.localStorage.getItem(MOOD_KEY);
    return kept === 'day' || kept === 'night' ? kept : undefined;
  } catch {
    return undefined;
  }
}
