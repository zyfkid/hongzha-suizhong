import * as THREE from 'three';
import type { MissionSpec, WeatherMode } from '../types';
import { CAMPUS_MISSIONS, CAMPUS_STARS } from '../world/campusData';
import { makeSoftParticleTexture } from '../engine/textures';

interface StarNode {
  id: string;
  label: string;
  pos: THREE.Vector3;
  mesh: THREE.Group;
  collected: boolean;
}

interface HostileRobot {
  group: THREE.Group;
  pos: THREE.Vector3;
  hp: number;
  alive: boolean;
  seed: number;
}

export interface MissionStatusView {
  active: boolean;
  missionId: string | null;
  title: string;
  detail: string;
  timerText: string | null;
  waypoint: THREE.Vector3 | null;
  distanceMeters: number | null;
}

/**
 * 15枚校园金星章收集、5大特色任务（光圈试驾/限时环校/食堂送餐/躲避巡逻/保卫天文台机器人波次）及四季雪花/樱花粒子系统
 */
export class MissionsAndAtmosphereSystem {
  private readonly scene: THREE.Scene;
  public readonly stars: StarNode[] = [];

  // Active mission state
  public activeMission: MissionSpec | null = null;
  private checkpointIdx = 0;
  private timerLeft = 0;
  private defenseWave = 0;
  private observatoryEnergy = 100;
  private readonly robots: HostileRobot[] = [];

  // 3D Checkpoint Ring + Sky Beacon + Guide Chevron
  private readonly ringGroup = new THREE.Group();
  private readonly ringTorus: THREE.Mesh;
  private readonly ringBeacon: THREE.Mesh;
  public customWaypoint: THREE.Vector3 | null = null;
  private readonly customMarker = new THREE.Group();

  // Seasonal Snow / Sakura Falling Particles
  private readonly weatherPoints: THREE.Points;
  private readonly weatherGeo: THREE.BufferGeometry;
  private readonly weatherMat: THREE.PointsMaterial;
  private weatherMode: WeatherMode = 'day';
  private readonly particleCount = 460;

  constructor(scene: THREE.Scene, initiallyCollectedIds: string[]) {
    this.scene = scene;
    const collectedSet = new Set(initiallyCollectedIds);
    this.buildStars(collectedSet);

    // Build golden checkpoint ring + glowing beacon beam
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.5,
    });
    this.ringTorus = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.22, 12, 32), ringMat);
    this.ringTorus.position.y = 3.6;
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ringBeacon = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.8, 32, 16, 1, true), beamMat);
    this.ringBeacon.position.y = 16;
    this.ringGroup.add(this.ringTorus, this.ringBeacon);
    this.ringGroup.visible = false;
    this.scene.add(this.ringGroup);

    // Custom waypoint marker (when clicking on the interactive 2D map)
    const cBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.8, 28, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, depthWrite: false }),
    );
    cBeam.position.y = 14;
    const cDiamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9 }),
    );
    cDiamond.position.y = 3.2;
    this.customMarker.add(cBeam, cDiamond);
    this.customMarker.visible = false;
    this.scene.add(this.customMarker);

    // Seasonal Snowflakes / Sakura Petals Particle Cloud
    const positions = new Float32Array(this.particleCount * 3);
    for (let i = 0; i < this.particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 180;
      positions[i * 3 + 1] = Math.random() * 44;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.weatherMat = new THREE.PointsMaterial({
      map: makeSoftParticleTexture(),
      color: 0xffffff,
      size: 0.65,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(this.weatherGeo, this.weatherMat);
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);
  }

  private buildStars(collectedSet: Set<string>): void {
    const matGold = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      metalness: 0.65,
      roughness: 0.22,
    });
    const matGlow = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });

    for (const s of CAMPUS_STARS) {
      const g = new THREE.Group();
      const oct = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), matGold);
      oct.scale.set(1, 1.32, 0.52);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.06, 8, 20), matGold);
      const aura = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), matGlow);
      g.add(oct, ring, aura);
      g.position.set(s.x, s.y, s.z);
      const collected = collectedSet.has(s.id);
      g.visible = !collected;
      this.scene.add(g);
      this.stars.push({
        id: s.id,
        label: s.label,
        pos: new THREE.Vector3(s.x, s.y, s.z),
        mesh: g,
        collected,
      });
    }
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weatherMode = mode;
    if (mode === 'snow') {
      this.weatherPoints.visible = true;
      this.weatherMat.color.setHex(0xffffff);
      this.weatherMat.size = 0.62;
    } else if (mode === 'sakura') {
      this.weatherPoints.visible = true;
      this.weatherMat.color.setHex(0xffb7d5);
      this.weatherMat.size = 0.72;
    } else {
      this.weatherPoints.visible = false;
    }
  }

  public setCustomWaypoint(x: number, z: number): void {
    this.customWaypoint = new THREE.Vector3(x, 0, z);
    this.customMarker.position.set(x, 0, z);
    this.customMarker.visible = true;
  }

  public clearCustomWaypoint(): void {
    this.customWaypoint = null;
    this.customMarker.visible = false;
  }

  public startMission(missionId: string): MissionSpec | null {
    const spec = CAMPUS_MISSIONS.find((m) => m.id === missionId) ?? null;
    if (!spec) return null;
    this.cancelMission();
    this.activeMission = spec;
    this.checkpointIdx = 0;
    this.timerLeft = spec.timeLimit ?? 0;
    this.defenseWave = 0;
    this.observatoryEnergy = 100;

    if (spec.checkpoints && spec.checkpoints.length > 0) {
      this.placeCheckpointRing(spec.checkpoints[0]);
    } else if (spec.type === 'defend') {
      this.spawnDefenseWave(1);
    }
    return spec;
  }

  public cancelMission(): void {
    this.activeMission = null;
    this.ringGroup.visible = false;
    this.clearRobots();
  }

  private placeCheckpointRing(cp: { x: number; z: number }): void {
    this.ringGroup.position.set(cp.x, 0, cp.z);
    this.ringGroup.visible = true;
  }

  private clearRobots(): void {
    for (const r of this.robots) {
      this.scene.remove(r.group);
    }
    this.robots.length = 0;
  }

  private spawnDefenseWave(wave: number): void {
    this.clearRobots();
    this.defenseWave = wave;
    const count = 3 + wave;
    const matBody = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0xdc2626,
      emissiveIntensity: 0.65,
      metalness: 0.55,
      roughness: 0.3,
    });
    const matEye = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), matBody);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.1, 8, 18), matEye);
      ring.rotation.x = Math.PI / 2;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), matEye);
      eye.position.z = 0.82;
      g.add(sphere, ring, eye);

      const angle = (i / count) * Math.PI * 1.3 - Math.PI * 0.65;
      const px = -24 + Math.cos(angle) * 26;
      const pz = -4 + Math.sin(angle) * 26;
      g.position.set(px, 3.6 + (i % 2) * 1.4, pz);
      this.scene.add(g);

      this.robots.push({
        group: g,
        pos: g.position.clone(),
        hp: 1,
        alive: true,
        seed: i * 1.7 + wave,
      });
    }
  }

  /**
   * J 键 EMP 脉冲或火箭爆炸时清除范围内暴走机器人
   */
  public damageRobotsNear(center: THREE.Vector3, radius: number): number {
    let killed = 0;
    for (const r of this.robots) {
      if (!r.alive) continue;
      if (r.pos.distanceTo(center) <= radius) {
        r.alive = false;
        r.group.visible = false;
        killed++;
      }
    }
    return killed;
  }

  public getAliveRobotPositions(): THREE.Vector3[] {
    return this.robots.filter((r) => r.alive).map((r) => r.pos);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    callbacks: {
      onStarCollected: (starId: string, label: string, count: number) => void;
      onCheckpointReached: (label: string, idx: number, total: number) => void;
      onMissionCompleted: (mission: MissionSpec) => void;
      onMissionFailed: (mission: MissionSpec, reason: string) => void;
      onWaveSpawned: (wave: number) => void;
    },
  ): MissionStatusView {
    const t = performance.now() * 0.001;

    // 1. Update Golden Star Collectibles
    let collectedCount = 0;
    for (const s of this.stars) {
      if (s.collected) {
        collectedCount++;
        continue;
      }
      s.mesh.rotation.y = t * 2.2;
      s.mesh.position.y = s.pos.y + Math.sin(t * 3.1 + s.pos.x) * 0.22;
      if (Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z) < 2.8) {
        s.collected = true;
        s.mesh.visible = false;
        collectedCount++;
        callbacks.onStarCollected(s.id, s.label, collectedCount);
      }
    }

    // 2. Update Custom Map Waypoint
    if (this.customWaypoint) {
      this.customMarker.rotation.y = t * 1.8;
      if (Math.hypot(playerPos.x - this.customWaypoint.x, playerPos.z - this.customWaypoint.z) < 4.5) {
        this.clearCustomWaypoint();
      }
    }

    // 3. Update Seasonal Falling Snow / Sakura Particles around player
    if (this.weatherPoints.visible) {
      const posAttr = this.weatherGeo.attributes.position as THREE.BufferAttribute;
      const fallSpd = this.weatherMode === 'snow' ? 4.4 : 2.6;
      const driftX = this.weatherMode === 'sakura' ? 3.2 : 0.9;
      for (let i = 0; i < this.particleCount; i++) {
        let px = posAttr.getX(i) + (driftX + Math.sin(t + i) * 0.8) * dt;
        let py = posAttr.getY(i) - fallSpd * dt;
        let pz = posAttr.getZ(i) + Math.cos(t * 0.7 + i) * 0.7 * dt;
        if (py < 0.2) {
          py = 36 + Math.random() * 10;
          px = playerPos.x + (Math.random() - 0.5) * 140;
          pz = playerPos.z + (Math.random() - 0.5) * 140;
        }
        posAttr.setXYZ(i, px, py, pz);
      }
      posAttr.needsUpdate = true;
    }

    // 4. Update Active Mission
    if (!this.activeMission) {
      const distCustom = this.customWaypoint
        ? Math.round(Math.hypot(playerPos.x - this.customWaypoint.x, playerPos.z - this.customWaypoint.z))
        : null;
      return {
        active: false,
        missionId: null,
        title: '自由探索',
        detail: this.customWaypoint ? '前往自定标点' : '点击地图选择任务',
        timerText: null,
        waypoint: this.customWaypoint,
        distanceMeters: distCustom,
      };
    }

    const m = this.activeMission;
    if (this.ringGroup.visible) {
      this.ringTorus.rotation.y = t * 1.4;
      this.ringTorus.position.y = 3.4 + Math.sin(t * 3.0) * 0.3;
    }

    if (m.timeLimit && m.type !== 'evade') {
      this.timerLeft -= dt;
      if (this.timerLeft <= 0) {
        const failed = m;
        this.cancelMission();
        callbacks.onMissionFailed(failed, '时间耗尽！');
        return {
          active: false,
          missionId: null,
          title: '自由探索',
          detail: '点击地图选择任务',
          timerText: null,
          waypoint: null,
          distanceMeters: null,
        };
      }
    }

    if (m.checkpoints && m.checkpoints.length > 0) {
      const cp = m.checkpoints[this.checkpointIdx];
      const dist = Math.hypot(playerPos.x - cp.x, playerPos.z - cp.z);
      if (dist < 6.0) {
        this.checkpointIdx++;
        if (this.checkpointIdx >= m.checkpoints.length) {
          const done = m;
          this.cancelMission();
          callbacks.onMissionCompleted(done);
          return {
            active: false,
            missionId: null,
            title: '自由探索',
            detail: '点击地图选择任务',
            timerText: null,
            waypoint: null,
            distanceMeters: null,
          };
        } else {
          const next = m.checkpoints[this.checkpointIdx];
          this.placeCheckpointRing(next);
          callbacks.onCheckpointReached(cp.label ?? `检查点 ${this.checkpointIdx}`, this.checkpointIdx, m.checkpoints.length);
        }
      }
      const cur = m.checkpoints[this.checkpointIdx];
      return {
        active: true,
        missionId: m.id,
        title: m.title,
        detail: `穿过光圈 (${this.checkpointIdx}/${m.checkpoints.length}) · ${cur.label ?? ''}`,
        timerText: m.timeLimit ? `${Math.ceil(this.timerLeft)}s` : null,
        waypoint: new THREE.Vector3(cur.x, 3, cur.z),
        distanceMeters: Math.round(Math.hypot(playerPos.x - cur.x, playerPos.z - cur.z)),
      };
    }

    if (m.type === 'evade') {
      this.timerLeft -= dt;
      if (this.timerLeft <= 0) {
        const done = m;
        this.cancelMission();
        callbacks.onMissionCompleted(done);
        return {
          active: false,
          missionId: null,
          title: '自由探索',
          detail: '点击地图选择任务',
          timerText: null,
          waypoint: null,
          distanceMeters: null,
        };
      }
      return {
        active: true,
        missionId: m.id,
        title: m.title,
        detail: `躲避巡逻机追捕 · J 脉冲反制`,
        timerText: `${Math.ceil(this.timerLeft)}s`,
        waypoint: null,
        distanceMeters: null,
      };
    }

    if (m.type === 'defend') {
      const target = new THREE.Vector3(10, 4.5, -4); // Front of 第一教学楼
      let aliveCount = 0;
      for (const r of this.robots) {
        if (!r.alive) continue;
        aliveCount++;
        const toTarget = target.clone().sub(r.pos);
        const dist = toTarget.length();
        if (dist > 4.5) {
          toTarget.normalize();
          r.pos.addScaledVector(toTarget, 3.6 * dt);
        } else {
          // Attacking observatory!
          this.observatoryEnergy = Math.max(0, this.observatoryEnergy - 3.2 * dt);
        }
        r.group.position.set(r.pos.x, r.pos.y + Math.sin(t * 4 + r.seed) * 0.35, r.pos.z);
        r.group.lookAt(target);
      }

      if (this.observatoryEnergy <= 0) {
        const failed = m;
        this.cancelMission();
        callbacks.onMissionFailed(failed, '天文台能量耗尽！');
        return {
          active: false,
          missionId: null,
          title: '自由探索',
          detail: '点击地图选择任务',
          timerText: null,
          waypoint: null,
          distanceMeters: null,
        };
      }

      if (aliveCount === 0) {
        if (this.defenseWave < 3) {
          this.spawnDefenseWave(this.defenseWave + 1);
          callbacks.onWaveSpawned(this.defenseWave);
        } else {
          const done = m;
          this.cancelMission();
          callbacks.onMissionCompleted(done);
          return {
            active: false,
            missionId: null,
            title: '自由探索',
            detail: '点击地图选择任务',
            timerText: null,
            waypoint: null,
            distanceMeters: null,
          };
        }
      }

      const nearestRobot = this.robots.find((r) => r.alive);
      return {
        active: true,
        missionId: m.id,
        title: `${m.title} · 第 ${this.defenseWave}/3 波`,
        detail: `天文台能量 ${Math.round(this.observatoryEnergy)}% · 剩 ${aliveCount} 台机器人 (J 脉冲/火箭)`,
        timerText: null,
        waypoint: nearestRobot ? nearestRobot.pos : target,
        distanceMeters: nearestRobot
          ? Math.round(Math.hypot(playerPos.x - nearestRobot.pos.x, playerPos.z - nearestRobot.pos.z))
          : null,
      };
    }

    return {
      active: false,
      missionId: null,
      title: '自由探索',
      detail: '点击地图选择任务',
      timerText: null,
      waypoint: null,
      distanceMeters: null,
    };
  }
}
