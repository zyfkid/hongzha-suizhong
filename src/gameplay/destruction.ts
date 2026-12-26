import * as THREE from 'three';
import type { AmmoMode, BuildingRuntime } from '../types';
import { makeBlastCraterTexture, makeSoftParticleTexture } from '../engine/textures';
import type { SoundEngine } from '../engine/audio';

interface RocketEntity {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  isSubmunition: boolean;
  clusterSplit: boolean;
  isFirework: boolean;
  smokeTimer: number;
}

interface LaserBeam {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  maxAge: number;
}

interface CloudParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  startOpacity: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface FlashLight {
  light: THREE.PointLight;
  age: number;
  maxAge: number;
  startIntensity: number;
}

export interface DestructionCallbacks {
  onBuildingHit: (building: BuildingRuntime, hitPos: THREE.Vector3) => void;
  onBuildingCollapsed: (building: BuildingRuntime) => void;
  onExplosion: (pos: THREE.Vector3, radius: number, heavy: boolean) => void;
  onAllRebuilt: () => void;
}

/**
 * 火箭弹飞行、焦黑爆坑贴花、爆炸火球、3D飞溅砖块、烟尘蘑菇云、大楼倒塌与一键重建系统
 */
export class DestructionSystem {
  private readonly scene: THREE.Scene;
  private readonly buildings: BuildingRuntime[];
  private readonly allHitTargets: THREE.Object3D[];
  private readonly sound: SoundEngine;
  private readonly callbacks: DestructionCallbacks;

  private readonly rockets: RocketEntity[] = [];
  private readonly debris: DebrisChunk[] = [];
  private readonly clouds: CloudParticle[] = [];
  private readonly rings: ShockwaveRing[] = [];
  private readonly flashes: FlashLight[] = [];
  private readonly beams: LaserBeam[] = [];

  private readonly raycaster = new THREE.Raycaster();
  private readonly craterTex: THREE.CanvasTexture;
  private readonly particleTex: THREE.CanvasTexture;
  private readonly debrisGeo = new THREE.BoxGeometry(1, 1, 1);
  private readonly craterGeo = new THREE.PlaneGeometry(4.4, 4.4);
  private readonly buildingMap = new Map<string, BuildingRuntime>();

  constructor(
    scene: THREE.Scene,
    buildings: BuildingRuntime[],
    allHitTargets: THREE.Object3D[],
    sound: SoundEngine,
    callbacks: DestructionCallbacks,
  ) {
    this.scene = scene;
    this.buildings = buildings;
    this.allHitTargets = allHitTargets;
    this.sound = sound;
    this.callbacks = callbacks;
    this.craterTex = makeBlastCraterTexture();
    this.particleTex = makeSoftParticleTexture();

    for (const b of buildings) {
      this.buildingMap.set(b.spec.id, b);
    }
  }

  public fireRocket(origin: THREE.Vector3, direction: THREE.Vector3, mode: AmmoMode): void {
    const dir = direction.clone().normalize();
    if (mode === 'railgun') {
      this.fireRailgunBeam(origin, dir);
      return;
    }
    if (mode === 'firework') {
      this.spawnRocketMesh(origin, dir.multiplyScalar(62), false, false, true);
      this.sound.playFireworkLaunch();
      this.spawnCloud(origin, new THREE.Vector3(0, 1.0, 0), 0.6, 2.2, 0.7, 0.45, 0xf472b6);
      return;
    }
    const speed = mode === 'cluster' ? 42 : 56;
    this.spawnRocketMesh(origin, dir.multiplyScalar(speed), false, mode === 'cluster', false);
    this.sound.playLaunch(mode === 'cluster');
    this.spawnCloud(origin, new THREE.Vector3(0, 0.8, 0), 0.7, 2.6, 0.55, 0.65, 0xe8edf2);
  }

  private fireRailgunBeam(origin: THREE.Vector3, dir: THREE.Vector3): void {
    this.sound.playRailgun();
    const activeMeshes = this.allHitTargets.filter((m) => {
      const b = this.buildingMap.get(m.userData.buildingId);
      return b && b.state === 'intact';
    });
    this.raycaster.set(origin, dir);
    this.raycaster.near = 0.5;
    this.raycaster.far = 160;
    const hits = this.raycaster.intersectObjects(activeMeshes, false);

    let endPoint = origin.clone().addScaledVector(dir, 95);
    let hitBuilding: BuildingRuntime | null = null;
    if (hits.length > 0) {
      endPoint = hits[0].point.clone();
      hitBuilding = this.buildingMap.get(hits[0].object.userData.buildingId) ?? null;
    } else if (dir.y < -0.02) {
      const tGround = (0.3 - origin.y) / dir.y;
      if (tGround > 0 && tGround < 140) endPoint = origin.clone().addScaledVector(dir, tGround);
    }

    const seg = endPoint.clone().sub(origin);
    const len = Math.max(0.5, seg.length());
    const beamGeo = new THREE.CylinderGeometry(0.14, 0.14, len, 10);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.copy(origin).add(endPoint).multiplyScalar(0.5);
    beam.lookAt(endPoint);
    this.scene.add(beam);
    this.beams.push({ mesh: beam, age: 0, maxAge: 0.3 });

    // Glowing cyan shockwave & flash at impact!
    this.spawnFlash(endPoint, 0x38bdf8, 42, 0.28);
    this.spawnCloud(endPoint, new THREE.Vector3(0, 1.5, 0), 1.4, 7.2, 0.92, 0.48, 0x7dd3fc);
    this.callbacks.onExplosion(endPoint, 16, false);

    if (hitBuilding && hitBuilding.state === 'intact') {
      hitBuilding.hp = Math.max(0, hitBuilding.hp - 1);
      this.callbacks.onBuildingHit(hitBuilding, endPoint);
      if (hitBuilding.hp <= 0) this.triggerCollapse(hitBuilding);
    }
  }

  private spawnRocketMesh(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    isSubmunition: boolean,
    clusterSplit: boolean,
    isFirework = false,
  ): void {
    const group = new THREE.Group();
    const scale = isSubmunition ? 0.72 : 1.0;

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11 * scale, 0.11 * scale, 0.85 * scale, 10),
      new THREE.MeshStandardMaterial({
        color: isFirework ? 0xec4899 : clusterSplit ? 0xef4444 : 0x3b4d3b,
        roughness: 0.45,
        metalness: 0.4,
      }),
    );
    body.rotation.x = Math.PI / 2;
    group.add(body);

    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.12 * scale, 0.34 * scale, 10),
      new THREE.MeshStandardMaterial({ color: isFirework ? 0xfacc15 : 0xf59e0b, roughness: 0.4 }),
    );
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -0.58 * scale;
    group.add(nose);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.14 * scale, 0.52 * scale, 8),
      new THREE.MeshBasicMaterial({ color: isFirework ? 0x38bdf8 : 0xffb703 }),
    );
    flame.rotation.x = Math.PI / 2;
    flame.position.z = 0.62 * scale;
    group.add(flame);

    group.position.copy(origin);
    group.lookAt(origin.clone().add(velocity));
    this.scene.add(group);

    this.rockets.push({
      mesh: group,
      pos: origin.clone(),
      vel: velocity.clone(),
      age: 0,
      maxAge: 4.5,
      isSubmunition,
      clusterSplit,
      isFirework,
      smokeTimer: 0,
    });
  }

  public spawnEmpWave(center: THREE.Vector3): void {
    const geo = new THREE.SphereGeometry(1, 24, 16);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      wireframe: false,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sphere = new THREE.Mesh(geo, mat);
    sphere.position.copy(center);
    sphere.position.y += 1.2;
    this.scene.add(sphere);
    this.rings.push({ mesh: sphere, age: 0, maxAge: 0.6, maxScale: 36 });

    const ringGeo = new THREE.RingGeometry(0.85, 1.0, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(center.x, 0.25, center.z);
    this.scene.add(ring);
    this.rings.push({ mesh: ring, age: 0, maxAge: 0.55, maxScale: 38 });
  }

  public spawnCelebrationFirework(center: THREE.Vector3): void {
    const colors = [0xff4d4f, 0xffd666, 0x40a9ff, 0x73d13d, 0xff85c0];
    const col = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 18; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 8 + Math.random() * 14;
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd + 4,
        Math.sin(phi) * Math.sin(theta) * spd,
      );
      this.spawnCloud(center, vel, 0.8, 3.2, 0.95, 1.15, col);
    }
    this.spawnFlash(center, col, 35, 0.45);
  }

  public rebuildAll(): number {
    let rebuilt = 0;
    for (const b of this.buildings) {
      const needsRebuild = b.state !== 'intact' || b.hp < b.maxHp || b.craters.length > 0;
      if (!needsRebuild) continue;
      rebuilt++;
      // Remove all charred blast craters
      for (const c of b.craters) {
        b.group.remove(c);
      }
      b.craters.length = 0;

      b.hp = b.maxHp;
      b.rubbleGroup.visible = false;
      b.group.visible = true;
      b.group.rotation.x = 0;
      b.group.rotation.z = 0;
      b.group.rotation.y = b.spec.rotY;

      if (b.state === 'destroyed' || b.state === 'collapsing') {
        b.state = 'rebuilding';
        b.animTime = 0;
        b.group.position.set(b.spec.x, -b.spec.height * 0.9, b.spec.z);
      } else {
        b.state = 'intact';
        b.group.position.set(b.spec.x, 0, b.spec.z);
      }
      b.collider.active = b.spec.category !== 'gate';

      // Golden reconstruction sparkle cloud
      for (let i = 0; i < 8; i++) {
        const p = new THREE.Vector3(
          b.spec.x + (Math.random() - 0.5) * b.spec.width * 0.7,
          1.2 + Math.random() * 4,
          b.spec.z + (Math.random() - 0.5) * b.spec.depth * 0.7,
        );
        this.spawnCloud(p, new THREE.Vector3(0, 4.5 + Math.random() * 3, 0), 1.4, 4.8, 0.75, 0.95, 0xfde68a);
      }
    }

    if (rebuilt > 0) {
      this.sound.playRebuild();
      this.callbacks.onAllRebuilt();
    }
    return rebuilt;
  }

  public getBuildingById(id: string): BuildingRuntime | undefined {
    return this.buildingMap.get(id);
  }

  public update(dt: number): void {
    this.updateRockets(dt);
    this.updateBuildings(dt);
    this.updateDebris(dt);
    this.updateClouds(dt);
    this.updateRings(dt);
    this.updateFlashes(dt);
    this.updateBeams(dt);
  }

  private updateBeams(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      const k = Math.min(1, b.age / b.maxAge);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - k;
      b.mesh.scale.set(1 + k * 1.4, 1 + k * 1.4, 1);
      if (k >= 1) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      }
    }
  }

  private updateRockets(dt: number): void {
    const activeMeshes = this.allHitTargets.filter((m) => {
      const b = this.buildingMap.get(m.userData.buildingId);
      return b && b.state === 'intact';
    });

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      // Slight realistic gravity arc (stronger for submunitions)
      r.vel.y -= (r.isSubmunition ? 16 : 2.6) * dt;

      // Cluster rocket splits mid-air into 4 explosive submunitions!
      if (r.clusterSplit && r.age > 0.34) {
        r.clusterSplit = false;
        for (let k = 0; k < 4; k++) {
          const spread = new THREE.Vector3(
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.2) * 8,
            (Math.random() - 0.5) * 14,
          );
          this.spawnRocketMesh(r.pos, r.vel.clone().multiplyScalar(0.85).add(spread), true, false);
        }
        this.spawnCloud(r.pos, new THREE.Vector3(0, 1.5, 0), 1.0, 3.8, 0.8, 0.45, 0xfbbf24);
      }

      const step = r.vel.clone().multiplyScalar(dt);
      const stepLen = step.length();
      let hitBuilding: BuildingRuntime | null = null;
      let hitPoint: THREE.Vector3 | null = null;
      let hitNormal: THREE.Vector3 | null = null;

      if (stepLen > 0.0001) {
        const dir = step.clone().divideScalar(stepLen);
        this.raycaster.set(r.pos, dir);
        this.raycaster.near = 0;
        this.raycaster.far = stepLen + 0.65;
        const hits = this.raycaster.intersectObjects(activeMeshes, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const bId = hit.object.userData.buildingId as string;
          const b = this.buildingMap.get(bId) ?? null;
          if (b && b.state === 'intact') {
            hitBuilding = b;
            hitPoint = hit.point.clone();
            if (hit.face) {
              hitNormal = hit.face.normal
                .clone()
                .transformDirection(hit.object.matrixWorld)
                .normalize();
            } else {
              hitNormal = dir.clone().negate();
            }
          }
        }
      }

      r.pos.add(step);
      r.mesh.position.copy(r.pos);
      r.mesh.lookAt(r.pos.clone().add(r.vel));

      // Rocket smoke / firework rainbow spark trail
      r.smokeTimer += dt;
      if (r.smokeTimer >= 0.024) {
        r.smokeTimer = 0;
        const trailCol = r.isFirework
          ? [0xf43f5e, 0xfacc15, 0x38bdf8, 0x4ade80, 0xc084fc][Math.floor(Math.random() * 5)]
          : 0xe2e8f0;
        this.spawnCloud(
          r.pos,
          new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.7, (Math.random() - 0.5) * 0.8),
          r.isSubmunition ? 0.35 : 0.55,
          r.isSubmunition ? 1.5 : 2.3,
          r.isFirework ? 0.88 : 0.55,
          0.55,
          trailCol,
        );
      }

      const hitGround = r.pos.y <= 0.15;
      if (hitBuilding || hitGround || r.age >= r.maxAge) {
        const boomPos = hitPoint ?? new THREE.Vector3(r.pos.x, Math.max(0.25, r.pos.y), r.pos.z);
        this.handleImpact(boomPos, hitBuilding, hitNormal, r.isSubmunition, r.isFirework);
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
      }
    }
  }

  private handleImpact(
    pos: THREE.Vector3,
    building: BuildingRuntime | null,
    normal: THREE.Vector3 | null,
    isSubmunition: boolean,
    isFirework = false,
  ): void {
    // Also check splash radius for nearby intact buildings if hit ground/adjacent
    if (!building) {
      let bestDist = 8.5;
      for (const b of this.buildings) {
        if (b.state !== 'intact') continue;
        const dx = pos.x - b.spec.x;
        const dz = pos.z - b.spec.z;
        const dist = Math.hypot(dx, dz) - Math.max(b.spec.width, b.spec.depth) * 0.48;
        if (dist < bestDist) {
          bestDist = dist;
          building = b;
        }
      }
    }

    const palette = building ? building.spec.rubbleColors : [0x78716c, 0xa8a29e, 0x57534e];
    if (isFirework) {
      this.spawnCelebrationFirework(pos);
      this.spawnCelebrationFirework(pos.clone().add(new THREE.Vector3(0, 1.5, 0)));
    } else {
      this.spawnExplosionVisual(pos, palette, isSubmunition ? 0.75 : 1.0);
    }
    this.callbacks.onExplosion(pos, isFirework ? 15 : isSubmunition ? 12 : 18, false);

    if (building && building.state === 'intact') {
      if (normal && !isFirework) {
        this.attachBlastCrater(building, pos, normal);
      }

      building.hp = Math.max(0, building.hp - 1);
      this.callbacks.onBuildingHit(building, pos);

      if (building.hp <= 0) {
        this.triggerCollapse(building);
      } else {
        this.sound.playExplosion(false);
      }
    } else {
      this.sound.playExplosion(false);
    }
  }

  private attachBlastCrater(
    building: BuildingRuntime,
    worldPos: THREE.Vector3,
    worldNormal: THREE.Vector3,
  ): void {
    const craterGroup = new THREE.Group();
    const localPos = building.group.worldToLocal(worldPos.clone());
    const localNormal = worldNormal
      .clone()
      .applyQuaternion(building.group.quaternion.clone().invert())
      .normalize();

    craterGroup.position.copy(localPos).addScaledVector(localNormal, 0.14);
    const targetQ = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      localNormal,
    );
    craterGroup.quaternion.copy(targetQ);
    craterGroup.rotateZ(Math.random() * Math.PI * 2);

    const decalMat = new THREE.MeshBasicMaterial({
      map: this.craterTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const decal = new THREE.Mesh(this.craterGeo, decalMat);
    const s = 0.85 + Math.random() * 0.4;
    decal.scale.set(s, s, 1);
    craterGroup.add(decal);

    // 3D jagged scorched rim brick chunks around crater edge (just like frame_15!)
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x3b231b, roughness: 0.95 });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.random() * 0.3;
      const rad = 1.45 * s;
      const chunk = new THREE.Mesh(this.debrisGeo, rimMat);
      chunk.scale.set(0.45, 0.35, 0.28);
      chunk.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0.04);
      chunk.rotation.set(Math.random(), Math.random(), Math.random());
      craterGroup.add(chunk);
    }

    building.group.add(craterGroup);
    building.craters.push(craterGroup);
  }

  private triggerCollapse(building: BuildingRuntime): void {
    building.state = 'collapsing';
    building.animTime = 0;
    building.collider.active = false;
    building.rubbleGroup.visible = true;
    building.rubbleGroup.scale.set(1, 0.1, 1);

    this.sound.playCollapse();
    const center = new THREE.Vector3(building.spec.x, building.spec.height * 0.45, building.spec.z);
    this.callbacks.onExplosion(center, 34, true);

    // Massive collapse rubble eruption (matching frame_18 & frame_19!)
    this.spawnDebrisBurst(center, building.spec.rubbleColors, 58, 19);
    // Huge billowing dust cloud rising over the collapsed footprint (matching frame_20-23!)
    for (let i = 0; i < 20; i++) {
      const p = new THREE.Vector3(
        building.spec.x + (Math.random() - 0.5) * building.spec.width * 0.85,
        1.5 + Math.random() * building.spec.height * 0.45,
        building.spec.z + (Math.random() - 0.5) * building.spec.depth * 0.85,
      );
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        3.2 + Math.random() * 4.5,
        (Math.random() - 0.5) * 6,
      );
      const tint = i % 3 === 0 ? 0x6e6258 : 0x9c8e80;
      this.spawnCloud(p, vel, 4.5, 16.5, 0.78, 3.2 + Math.random() * 1.4, tint);
    }

    this.callbacks.onBuildingCollapsed(building);
  }

  private spawnExplosionVisual(pos: THREE.Vector3, palette: number[], power: number): void {
    // Fiery core bursts (orange + yellow + white-hot center)
    this.spawnCloud(pos, new THREE.Vector3(0, 1.2, 0), 1.6 * power, 6.2 * power, 0.98, 0.36, 0xfff3b0);
    this.spawnCloud(pos, new THREE.Vector3(0, 2.0, 0), 2.0 * power, 8.2 * power, 0.92, 0.52, 0xf97316);
    this.spawnCloud(pos, new THREE.Vector3(0, 2.8, 0), 2.4 * power, 10.0 * power, 0.82, 0.72, 0xdc2626);

    // Rising dark smoke plumes
    for (let i = 0; i < 6; i++) {
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 4.5,
        2.5 + Math.random() * 4.0,
        (Math.random() - 0.5) * 4.5,
      );
      this.spawnCloud(pos, vel, 1.8 * power, 8.8 * power, 0.68, 1.7 + Math.random() * 0.8, 0x4b4642);
    }

    // Expanding fiery shockwave ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.0, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffb703,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.position.copy(pos);
    ring.lookAt(pos.clone().add(new THREE.Vector3(0, 1, 0)));
    this.scene.add(ring);
    this.rings.push({ mesh: ring, age: 0, maxAge: 0.36, maxScale: 9.5 * power });

    this.spawnFlash(pos, 0xff8c24, 48 * power, 0.28);
    this.spawnDebrisBurst(pos, palette, Math.round(24 * power), 14 * power);
  }

  private spawnDebrisBurst(
    origin: THREE.Vector3,
    palette: number[],
    count: number,
    speedScale: number,
  ): void {
    // Hard cap active debris for locked 60 FPS on phones
    const maxDebris = 220;
    while (this.debris.length + count > maxDebris && this.debris.length > 0) {
      const oldest = this.debris.shift()!;
      this.scene.remove(oldest.mesh);
    }

    for (let i = 0; i < count; i++) {
      const col = palette[i % palette.length];
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.86 });
      const mesh = new THREE.Mesh(this.debrisGeo, mat);
      const sx = 0.35 + Math.random() * 0.75;
      const sy = 0.25 + Math.random() * 0.55;
      const sz = 0.35 + Math.random() * 0.75;
      mesh.scale.set(sx, sy, sz);
      mesh.position.copy(origin).add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 2.4,
          (Math.random() - 0.5) * 2.4,
          (Math.random() - 0.5) * 2.4,
        ),
      );
      mesh.castShadow = true;
      this.scene.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const horiz = (0.35 + Math.random() * 0.95) * speedScale;
      const vel = new THREE.Vector3(
        Math.cos(theta) * horiz,
        4.5 + Math.random() * speedScale * 0.95,
        Math.sin(theta) * horiz,
      );
      this.debris.push({
        mesh,
        vel,
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
        ),
        age: 0,
        maxAge: 2.6 + Math.random() * 1.4,
      });
    }
  }

  private spawnCloud(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    startScale: number,
    endScale: number,
    startOpacity: number,
    maxAge: number,
    colorHex: number,
  ): void {
    const mat = new THREE.SpriteMaterial({
      map: this.particleTex,
      color: colorHex,
      transparent: true,
      opacity: startOpacity,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos);
    sprite.scale.setScalar(startScale);
    this.scene.add(sprite);

    this.clouds.push({
      sprite,
      vel: vel.clone(),
      age: 0,
      maxAge,
      startScale,
      endScale,
      startOpacity,
    });
  }

  private spawnFlash(pos: THREE.Vector3, colorHex: number, intensity: number, maxAge: number): void {
    const light = new THREE.PointLight(colorHex, intensity, 45, 1.5);
    light.position.copy(pos);
    this.scene.add(light);
    this.flashes.push({ light, age: 0, maxAge, startIntensity: intensity });
  }

  private updateBuildings(dt: number): void {
    for (const b of this.buildings) {
      if (b.state === 'collapsing') {
        b.animTime += dt;
        const t = Math.min(1, b.animTime / 1.15);
        const ease = t * t;
        // Dramatic shudder + tilt + sink into rubble!
        const shake = (1 - t) * 0.55;
        b.group.position.set(
          b.spec.x + (Math.random() - 0.5) * shake,
          -ease * (b.spec.height + 2.5),
          b.spec.z + (Math.random() - 0.5) * shake,
        );
        b.group.rotation.x = ease * b.tiltAxisX;
        b.group.rotation.z = ease * b.tiltAxisZ;
        b.rubbleGroup.scale.set(1, 0.15 + ease * 0.85, 1);

        if (t >= 1) {
          b.state = 'destroyed';
          b.group.visible = false;
        }
      } else if (b.state === 'rebuilding') {
        b.animTime += dt;
        const t = Math.min(1, b.animTime / 0.85);
        const easeOut = 1 - (1 - t) * (1 - t) * (1 - t);
        b.group.position.set(b.spec.x, -(1 - easeOut) * b.spec.height * 0.9, b.spec.z);
        if (t >= 1) {
          b.state = 'intact';
          b.group.position.set(b.spec.x, 0, b.spec.z);
        }
      }
    }
  }

  private updateDebris(dt: number): void {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.age += dt;
      d.vel.y -= 26 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;

      if (d.mesh.position.y < 0.28) {
        d.mesh.position.y = 0.28;
        d.vel.y = Math.abs(d.vel.y) * 0.32;
        d.vel.x *= 0.65;
        d.vel.z *= 0.65;
        d.rotVel.multiplyScalar(0.6);
      }

      if (d.age > d.maxAge - 0.5) {
        const remain = Math.max(0, (d.maxAge - d.age) / 0.5);
        d.mesh.scale.multiplyScalar(0.92 + remain * 0.08);
      }
      if (d.age >= d.maxAge) {
        this.scene.remove(d.mesh);
        (d.mesh.material as THREE.Material).dispose();
        this.debris.splice(i, 1);
      }
    }
  }

  private updateClouds(dt: number): void {
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      c.age += dt;
      const t = Math.min(1, c.age / c.maxAge);
      c.sprite.position.addScaledVector(c.vel, dt);
      c.vel.multiplyScalar(0.96);
      const scale = THREE.MathUtils.lerp(c.startScale, c.endScale, 1 - (1 - t) * (1 - t));
      c.sprite.scale.setScalar(scale);
      (c.sprite.material as THREE.SpriteMaterial).opacity = c.startOpacity * (1 - t);
      if (t >= 1) {
        this.scene.remove(c.sprite);
        (c.sprite.material as THREE.Material).dispose();
        this.clouds.splice(i, 1);
      }
    }
  }

  private updateRings(dt: number): void {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      const t = Math.min(1, r.age / r.maxAge);
      const s = 0.5 + t * r.maxScale;
      r.mesh.scale.setScalar(s);
      const mat = r.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - t) * 0.72;
      if (t >= 1) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        mat.dispose();
        this.rings.splice(i, 1);
      }
    }
  }

  private updateFlashes(dt: number): void {
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += dt;
      const t = Math.min(1, f.age / f.maxAge);
      f.light.intensity = f.startIntensity * (1 - t);
      if (t >= 1) {
        this.scene.remove(f.light);
        this.flashes.splice(i, 1);
      }
    }
  }
}
