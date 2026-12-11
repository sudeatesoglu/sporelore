import type { Mood } from './mood.ts';
import { PANEL } from './ui-colours.ts';

/**
 * The button that turns day into night and back. It says what it will do, so
 * a screen reader reads "Night, button" by day.
 */
export function createMoodButton(
  page: Document,
  toggle: () => void,
): {
  readonly button: HTMLButtonElement;
  show(mood: Mood): void;
} {
  const button = page.createElement('button');
  button.type = 'button';
  Object.assign(button.style, {
    position: 'absolute',
    top: '16px',
    right: '16px',
    minHeight: '44px',
    padding: '0 18px',
    border: '0',
    borderRadius: '22px',
    font: '600 1rem/1 system-ui, sans-serif',
    cursor: 'pointer',
  });
  button.addEventListener('click', toggle);
  return {
    button,
    show(mood) {
      button.textContent = mood === 'day' ? 'Night' : 'Day';
      button.style.color = PANEL[mood].text;
      button.style.background = PANEL[mood].background;
      // The outline that shows keyboard focus has to stand out from the panel.
      button.style.outlineColor = PANEL[mood].text;
    },
  };
}
