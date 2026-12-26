import { describe, expect, it } from 'vitest';
import {
  BUS_LOOP_WAYPOINTS,
  CAMPUS_BOUNDS,
  CAMPUS_LANDMARKS,
  CAMPUS_MISSIONS,
  CAMPUS_RAMPS,
  CAMPUS_STARS,
  CAR_PAINTS,
  INDOOR_PORTALS,
  NEON_OPTIONS,
  PAY_N_SPRAY_POS,
  PLAYER_SPAWN,
  RADIO_STATIONS,
  VENDING_SPOTS,
  WEAPON_SPECS,
} from '../src/world/campusData';

function buildingRects() {
  return CAMPUS_LANDMARKS.map((lm) => {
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
}

describe('Suichuan Middle School Mini-GTA v3.0 data integrity', () => {
  it('defines 16 distinct landmarks with unique IDs and positive HP/rewards', () => {
    expect(CAMPUS_LANDMARKS.length).toBe(16);
    expect(new Set(CAMPUS_LANDMARKS.map((l) => l.id)).size).toBe(16);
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
    const rects = buildingRects();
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

  it('defines 15 stars, 4 ramps, 6 paints, 6 neons, 5 weapons, 4 radio stations, and 8 missions', () => {
    expect(CAMPUS_STARS.length).toBe(15);
    expect(new Set(CAMPUS_STARS.map((s) => s.id)).size).toBe(15);
    expect(CAMPUS_RAMPS.length).toBe(4);
    expect(CAR_PAINTS.length).toBe(6);
    expect(CAR_PAINTS[0].price).toBe(0);
    expect(NEON_OPTIONS.length).toBe(6);
    expect(NEON_OPTIONS[0].price).toBe(0);
    expect(WEAPON_SPECS.length).toBe(5);
    expect(RADIO_STATIONS.length).toBe(4);
    expect(CAMPUS_MISSIONS.length).toBe(8);
    expect(new Set(CAMPUS_MISSIONS.map((m) => m.id)).size).toBe(8);

    for (const m of CAMPUS_MISSIONS) {
      expect(m.reward).toBeGreaterThanOrEqual(200);
      expect(m.triggerPos[0]).toBeGreaterThan(CAMPUS_BOUNDS.minX);
      expect(m.triggerPos[0]).toBeLessThan(CAMPUS_BOUNDS.maxX);
      expect(m.triggerPos[1]).toBeGreaterThan(CAMPUS_BOUNDS.minZ);
      expect(m.triggerPos[1]).toBeLessThan(CAMPUS_BOUNDS.maxZ);
    }
  });

  it('keeps Pay n Spray, AI bus loop waypoints, portals, and vending machines clear of building footprints', () => {
    const rects = buildingRects();
    const checkPointClear = (label: string, x: number, z: number) => {
      for (const r of rects) {
        const inside = x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ;
        expect(inside, `${label} (${x}, ${z}) collides with ${r.id}`).toBe(false);
      }
    };

    checkPointClear('PayNSpray', PAY_N_SPRAY_POS.x, PAY_N_SPRAY_POS.z);
    checkPointClear('ClassroomPortal', INDOOR_PORTALS.classroom.x, INDOOR_PORTALS.classroom.z);
    checkPointClear('CanteenPortal', INDOOR_PORTALS.canteen.x, INDOOR_PORTALS.canteen.z);
    BUS_LOOP_WAYPOINTS.forEach(([x, z], idx) => checkPointClear(`BusWP-${idx}`, x, z));
    VENDING_SPOTS.forEach((v, idx) => checkPointClear(`Vending-${idx}`, v.x, v.z));
  });
});
