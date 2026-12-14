import { randomFrom } from '@sporelore/core';
import { BufferAttribute, type BufferGeometry, SphereGeometry } from 'three';
import { cuts, type Detail } from '../../detail.ts';
import type { Look } from '../look.ts';
import { stem } from '../shapes.ts';
import { STEM } from '../surfaces.ts';

const PITS = 74;

/**
 * A tall head like a honeycomb. Points are spread over a ball, and every corner
 * between two points becomes a ridge. Where one point is clearly the closest,
 * the surface is pressed in. For the surface, `p.x` is the depth of the pit.
 */
function honeycomb(detail: Detail): BufferGeometry {
  const random = randomFrom('morel');
  const pits = Array.from({ length: PITS }, (_, i) => {
    const y = 1 - ((i + 0.5) / PITS) * 2;
    const angle = i * 2.39996 + random() * 0.35;
    const out = Math.sqrt(1 - y * y);
    return { x: out * Math.cos(angle), y, z: out * Math.sin(angle) };
  });

  const head = new SphereGeometry(1, cuts(56, detail, 8), cuts(44, detail, 6));
  const corners = head.getAttribute('position');
  const parts = new Float32Array(corners.count * 3);
  for (let i = 0; i < corners.count; i++) {
    const [x, y, z] = [corners.getX(i), corners.getY(i), corners.getZ(i)];
    let [closest, second] = [Infinity, Infinity];
    for (const pit of pits) {
      const away = Math.hypot(x - pit.x, (y - pit.y) * 0.75, z - pit.z);
      if (away < closest) [closest, second] = [away, closest];
      else if (away < second) second = away;
    }
    const depth = Math.min(1, (second - closest) / 0.2);
    const up = (y + 1) / 2;
    const wide = (0.3 - up * 0.11) * (1 + 0.15 * Math.sin(up * Math.PI)) * (1 - depth * 0.2);
    corners.setXYZ(i, x * wide, 0.42 + up * 0.72, z * wide);
    parts.set([depth, up, 0], i * 3);
  }
  head.setAttribute('aPart', new BufferAttribute(parts, 3));
  head.deleteAttribute('uv');
  head.computeVertexNormals();
  return head;
}

export const morel: Look = {
  colours: ['#b08a52', '#9a7544', '#c09a62'],
  build: (detail) => [
    {
      shape: honeycomb(detail),
      surface: {
        name: 'morel head',
        paint: `
          float n = fbm(p * 9.);
          c = mix(c * (1.05 + .35 * n), c * .16, smoothstep(.2, .8, p.x));
          R = .1;
          H = n * .4;`,
        roughness: 0.85,
      },
    },
    {
      shape: stem({ bottom: 0.16, top: 0.14, height: 0.5, foot: 1.15, curve: 0.01 }, { detail }),
      surface: STEM,
      colour: '#eadfc6',
    },
  ],
};
