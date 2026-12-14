import type { Mood } from '../mood.ts';

/**
 * The button that turns day into night and back. It says what it will do, so
 * a screen reader reads "Night, button" by day.
 */
export function createMoodButton(
  page: Document,
  toggle: () => void,
): { readonly button: HTMLButtonElement; show(mood: Mood): void } {
  const button = page.createElement('button');
  button.type = 'button';
  button.className = 'sl-button';
  button.addEventListener('click', toggle);
  return {
    button,
    show(mood) {
      button.textContent = mood === 'day' ? 'Night' : 'Day';
    },
  };
}
