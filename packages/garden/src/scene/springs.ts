/** How strongly a value is pulled to its goal, and how much it is held back. */
const PULL = 190;
const HOLD = 17;
/** Steps longer than this are cut, so a slow picture does not throw it off. */
const LONGEST = 1 / 30;

/**
 * Values that move to their goals like something on a spring: quickly, a
 * little past the goal, and back. This is how mushrooms and ground pop up.
 */
export class Springs {
  readonly values: Float32Array;
  private readonly speeds: Float32Array;

  constructor(count: number, start = 1) {
    this.values = new Float32Array(count).fill(start);
    this.speeds = new Float32Array(count);
  }

  /**
   * Moves every value a step of `seconds` towards `goalOf` it. With `calm`
   * they jump there at once. Says whether any is still moving.
   */
  step(goalOf: (index: number) => number, seconds: number, calm: boolean): boolean {
    const dt = Math.min(LONGEST, Math.max(0, seconds));
    let moving = false;
    for (const [i, value] of this.values.entries()) {
      const goal = goalOf(i);
      // Both arrays are made together, with the same length.
      const speed = this.speeds[i] as number;
      if (calm || (Math.abs(goal - value) < 1e-3 && Math.abs(speed) < 1e-2)) {
        this.values[i] = goal;
        this.speeds[i] = 0;
        continue;
      }
      const next = speed + ((goal - value) * PULL - speed * HOLD) * dt;
      this.speeds[i] = next;
      this.values[i] = Math.max(0, value + next * dt);
      moving = true;
    }
    return moving;
  }
}
