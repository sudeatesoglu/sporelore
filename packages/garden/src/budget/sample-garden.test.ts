import { readGardenData } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { sampleGarden } from './sample-garden.ts';

describe('sampleGarden', () => {
  it('is a garden the page can read, with as much work as asked for', () => {
    const garden = readGardenData(JSON.stringify(sampleGarden(500, 6)));
    expect(garden.islands).toHaveLength(6);
    expect(garden.islands.flatMap(({ events }) => events)).toHaveLength(500);
  });

  it('is the same every time', () => {
    expect(sampleGarden(200)).toEqual(sampleGarden(200));
  });
});
