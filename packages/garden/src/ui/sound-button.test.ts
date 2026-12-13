// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { createSoundButton } from './sound-button.ts';

describe('createSoundButton', () => {
  it('starts silent and says whether the music is on', () => {
    let on = false;
    const button = createSoundButton(document, () => {
      on = !on;
      return on;
    });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    button.click();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    button.click();
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });
});
