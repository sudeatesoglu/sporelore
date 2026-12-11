import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { createFireflies } from './fireflies.ts';
import { createGlow } from './glow.ts';
import type { Mushroom } from './mushrooms/grow.ts';

const ISLANDS = [
  { x: 0, y: 0.3, z: 0, radius: 10 },
  { x: 40, y: -0.5, z: 5, radius: 3 },
];

describe('createFireflies', () => {
  it('lets them fly above the islands, more of them above large ones', () => {
    const corners = createFireflies(ISLANDS).points.geometry.getAttribute('position');
    let [onLarge, onSmall] = [0, 0];
    for (let i = 0; i < corners.count; i++) {
      const [x, y, z] = [corners.getX(i), corners.getY(i), corners.getZ(i)];
      const island = ISLANDS.find((one) => Math.hypot(x - one.x, z - one.z) <= one.radius);
      expect(island).toBeDefined();
      expect(y).toBeGreaterThan((island?.y ?? 0) + 0.5);
      if (island === ISLANDS[0]) onLarge++;
      else onSmall++;
    }
    expect(onLarge).toBeGreaterThan(onSmall * 2);
  });

  it('flies only above islands that have grown', () => {
    const fireflies = createFireflies(ISLANDS);
    fireflies.grow((island) => (island === 0 ? 1 : 0));
    const shown = [...fireflies.points.geometry.getAttribute('aShown').array];
    const corners = fireflies.points.geometry.getAttribute('position');
    for (const [i, value] of shown.entries()) {
      const onFirst = Math.hypot(corners.getX(i), corners.getZ(i)) <= 10;
      expect(value).toBe(onFirst ? 1 : 0);
    }
  });

  it('shows them only at night', () => {
    const fireflies = createFireflies(ISLANDS);
    expect(fireflies.points.visible).toBe(false);
    fireflies.blend(0.5);
    expect(fireflies.points.visible).toBe(true);
  });
});

describe('createGlow', () => {
  const mushroom = (look: Mushroom['look']): Mushroom => ({
    eventId: look,
    look,
    x: 0,
    y: 0,
    z: 0,
    colour: new Color(),
  });

  it('lights the ground only below things that glow', () => {
    const { mesh } = createGlow([
      mushroom('glowing-bonnet'),
      mushroom('fly-agaric'),
      mushroom('turkey-tail'),
    ]);
    expect(mesh?.count).toBe(2);
  });

  it('adds nothing when nothing glows', () => {
    expect(createGlow([mushroom('fly-agaric')]).mesh).toBeUndefined();
  });
});
