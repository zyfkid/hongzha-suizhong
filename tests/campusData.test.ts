import { describe, expect, it } from 'vitest';
import { CAMPUS_BOUNDS, CAMPUS_LANDMARKS, PLAYER_SPAWN } from '../src/world/campusData';

describe('Suichuan Middle School campus data integrity', () => {
  it('defines 16 distinct landmarks with unique IDs and positive HP/rewards', () => {
    expect(CAMPUS_LANDMARKS.length).toBe(16);
    const ids = new Set(CAMPUS_LANDMARKS.map((l) => l.id));
    expect(ids.size).toBe(CAMPUS_LANDMARKS.length);

    for (const lm of CAMPUS_LANDMARKS) {
      expect(lm.name.length).toBeGreaterThan(0);
      expect(lm.maxHp).toBeGreaterThanOrEqual(2);
      expect(lm.rewardCoins).toBeGreaterThanOrEqual(100);
      expect(lm.rubbleColors.length).toBeGreaterThanOrEqual(2);
      expect(lm.collapseQuote.length).toBeGreaterThan(5);
    }
  });

  it('keeps all landmarks, spawn point, and teleport viewpoints inside campus bounds', () => {
    expect(PLAYER_SPAWN.x).toBeGreaterThan(CAMPUS_BOUNDS.minX);
    expect(PLAYER_SPAWN.x).toBeLessThan(CAMPUS_BOUNDS.maxX);
    expect(PLAYER_SPAWN.z).toBeGreaterThan(CAMPUS_BOUNDS.minZ);
    expect(PLAYER_SPAWN.z).toBeLessThan(CAMPUS_BOUNDS.maxZ);

    for (const lm of CAMPUS_LANDMARKS) {
      expect(lm.x).toBeGreaterThanOrEqual(CAMPUS_BOUNDS.minX);
      expect(lm.x).toBeLessThanOrEqual(CAMPUS_BOUNDS.maxX);
      expect(lm.z).toBeGreaterThanOrEqual(CAMPUS_BOUNDS.minZ);
      expect(lm.z).toBeLessThanOrEqual(CAMPUS_BOUNDS.maxZ);

      const [tx, , tz] = lm.teleportPos;
      expect(tx).toBeGreaterThan(CAMPUS_BOUNDS.minX);
      expect(tx).toBeLessThan(CAMPUS_BOUNDS.maxX);
      expect(tz).toBeGreaterThan(CAMPUS_BOUNDS.minZ);
      expect(tz).toBeLessThan(CAMPUS_BOUNDS.maxZ);
    }
  });

  it('has zero overlapping solid building footprints', () => {
    const rects = CAMPUS_LANDMARKS.map((lm) => {
      const rotated = Math.abs(Math.sin(lm.rotY)) > 0.7;
      const hw = (rotated ? lm.depth : lm.width) * 0.5;
      const hd = (rotated ? lm.width : lm.depth) * 0.5;
      return {
        id: lm.id,
        minX: lm.x - hw,
        maxX: lm.x + hw,
        minZ: lm.z - hd,
        maxZ: lm.z + hd,
      };
    });

    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const overlapX = a.minX < b.maxX && a.maxX > b.minX;
        const overlapZ = a.minZ < b.maxZ && a.maxZ > b.minZ;
        expect(overlapX && overlapZ, `Overlap between ${a.id} and ${b.id}`).toBe(false);
      }
    }
  });
});
