import * as THREE from 'three';
import type { ColliderBox } from '../types';
import { makeSignTexture } from '../engine/textures';
import { CAMPUS_BOUNDS } from '../world/campusData';

interface PatrolDrone {
  group: THREE.Group;
  rotors: THREE.Mesh[];
  beaconMat: THREE.MeshStandardMaterial;
  beamMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  active: boolean;
  stunTimer: number;
  hoverSeed: number;
}

interface SecurityPatrolCar {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  redMat: THREE.MeshStandardMaterial;
  blueMat: THREE.MeshStandardMaterial;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  active: boolean;
  stunTimer: number;
  bumpCooldown: number;
}

interface CampusNpc {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bubble: THREE.Sprite;
  pos: THREE.Vector3;
  target: THREE.Vector3;
  speed: number;
  panicTimer: number;
  walkPhase: number;
}

const PANIC_QUOTES = [
  '明天不用早自习啦！',
  '我的五三还在抽屉里！',
  '快跑！模拟卷炸飞了！',
  '教导处警车追来啦！',
  '食堂塌了今晚吃板鸭！',
  '哇！天文台圆顶飞了！',
  '高三刷题终于放假了！',
  '快去改车行消通缉星！',
];

/**
 * 校园小 GTA 警追与活人生态：
 * - 教导处空中巡逻无人机（1-5星）
 * - AI 校园保安巡逻车（2星以上亮红蓝警灯、鸣笛包抄追撞！）
 * - 真实 GTA 甩星冷却机制（远离所有追捕单位 10 秒自动清空通缉 +120 金币）
 * - 24 位圆润胶囊遂中蓝白校服师生 NPC
 */
export class DronesAndNpcsSystem {
  private readonly scene: THREE.Scene;
  public readonly drones: PatrolDrone[] = [];
  public readonly patrolCars: SecurityPatrolCar[] = [];
  public readonly npcs: CampusNpc[] = [];
  private readonly quoteTextures: THREE.CanvasTexture[];

  public pursuitProgress = 0; // 0..1
  public isPursuing = false;
  public wantedCooling = false;
  public escapeTimer = 0; // reaches 10s -> wanted stars cleared!
  private alertSoundCooldown = 0;
  private sirenCooldown = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.quoteTextures = PANIC_QUOTES.map((q) =>
      makeSignTexture({
        lines: [q],
        width: 384,
        height: 84,
        bg: 'rgba(18, 26, 40, 0.9)',
        color: '#fef08a',
        borderColor: '#f59e0b',
        fontSize: 32,
        fontFamily: '"Microsoft YaHei", sans-serif',
      }),
    );

    this.spawnDrones();
    this.spawnSecurityPatrolCars();
    this.spawnCampusNpcs();
  }

  private spawnDrones(): void {
    const spawns: Array<[number, number, number]> = [
      [12, 16, -24],
      [-28, 17, 14],
      [38, 18, 22],
    ];
    for (let i = 0; i < spawns.length; i++) {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.35, metalness: 0.72 });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), bodyMat);
      core.scale.set(1.2, 0.55, 1.2);
      core.castShadow = true;
      g.add(core);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 1.6,
      });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), beaconMat);
      beacon.position.y = 0.52;
      g.add(beacon);

      const rotors: THREE.Mesh[] = [];
      const armMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 });
      const bladeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.75 });
      for (const [ax, az] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 1.6), armMat);
        arm.position.set(ax * 0.5, 0.1, az * 0.5);
        arm.rotation.y = Math.atan2(ax, az);
        g.add(arm);

        const rotor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.14), bladeMat);
        rotor.position.set(ax, 0.22, az);
        g.add(rotor);
        rotors.push(rotor);
      }

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(new THREE.ConeGeometry(3.4, 9.5, 14, 1, true), beamMat);
      beam.position.y = -4.9;
      g.add(beam);

      const [sx, sy, sz] = spawns[i];
      g.position.set(sx, sy, sz);
      g.visible = false;
      this.scene.add(g);

      this.drones.push({
        group: g,
        rotors,
        beaconMat,
        beamMat,
        pos: new THREE.Vector3(sx, sy, sz),
        vel: new THREE.Vector3(),
        active: false,
        stunTimer: 0,
        hoverSeed: i * 2.1,
      });
    }
  }

  private spawnSecurityPatrolCars(): void {
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.35, metalness: 0.25 });
    const matBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.35 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x1e3547, roughness: 0.12, metalness: 0.65 });
    const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 12);
    tireGeo.rotateZ(Math.PI / 2);

    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const wheels: THREE.Object3D[] = [];
      const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.0 });
      const blueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 2.0 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.56, 4.2), matWhite);
      body.position.y = 0.55;
      body.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 4.22), matBlue);
      stripe.position.y = 0.55;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 1.95), matGlass);
      cabin.position.set(0, 1.1, 0.1);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 1.7), matWhite);
      roof.position.set(0, 1.42, 0.1);
      const barR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.22), redMat);
      barR.position.set(-0.3, 1.56, 0.05);
      const barB = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.22), blueMat);
      barB.position.set(0.3, 1.56, 0.05);

      for (const [wx, wz] of [[-0.92, -1.28], [0.92, -1.28], [-0.92, 1.28], [0.92, 1.28]]) {
        const w = new THREE.Mesh(tireGeo, matDark);
        w.position.set(wx, 0.35, wz);
        g.add(w);
        wheels.push(w);
      }

      g.add(body, stripe, cabin, roof, barR, barB);
      g.visible = false;
      this.scene.add(g);

      this.patrolCars.push({
        group: g,
        wheels,
        redMat,
        blueMat,
        pos: new THREE.Vector3(-48 + i * 88, 0, 18),
        yaw: 0,
        speed: 0,
        active: false,
        stunTimer: 0,
        bumpCooldown: 0,
      });
    }
  }

  private spawnCampusNpcs(): void {
    const waypoints: Array<[number, number]> = [
      [-6, -8], [4, 2], [-12, 8], [6, -14], [-22, 18], [16, 18],
      [-34, 42], [-28, 52], [-44, -14], [-58, -14], [-24, -22], [12, -32],
      [44, -8], [44, 14], [44, 28], [-62, -68], [-52, -78], [26, 20],
      [-2, 16], [10, 8], [-22, -12], [-38, 22], [38, -26], [56, -2],
    ];

    const matSkin = new THREE.MeshStandardMaterial({ color: 0xf1c7a6, roughness: 0.75 });
    const matHair = new THREE.MeshStandardMaterial({ color: 0x1e1d20, roughness: 0.85 });
    const matUniformTop = new THREE.MeshStandardMaterial({ color: 0xedf4fc, roughness: 0.72 });
    const matUniformStripe = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
    const matTeacherTop = new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.75 });
    const matPants = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.82 });

    waypoints.forEach(([nx, nz], idx) => {
      const isTeacher = idx % 5 === 0;
      const g = new THREE.Group();

      const legGeo = new THREE.CapsuleGeometry(0.085, 0.46, 5, 8);
      const leftLeg = new THREE.Group();
      leftLeg.position.set(-0.11, 0.74, 0);
      const lLegMesh = new THREE.Mesh(legGeo, matPants);
      lLegMesh.position.y = -0.34;
      lLegMesh.castShadow = true;
      leftLeg.add(lLegMesh);

      const rightLeg = new THREE.Group();
      rightLeg.position.set(0.11, 0.74, 0);
      const rLegMesh = new THREE.Mesh(legGeo, matPants);
      rLegMesh.position.y = -0.34;
      rLegMesh.castShadow = true;
      rightLeg.add(rLegMesh);

      const torso = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.2, 0.34, 6, 10),
        isTeacher ? matTeacherTop : matUniformTop,
      );
      torso.scale.set(1.12, 1.0, 0.72);
      torso.position.y = 1.02;
      torso.castShadow = true;

      if (!isTeacher) {
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10), matUniformStripe);
        stripe.scale.set(1.1, 1, 0.74);
        stripe.position.y = 1.14;
        g.add(stripe);
      }

      const armGeo = new THREE.CapsuleGeometry(0.068, 0.34, 4, 8);
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.28, 1.24, 0);
      const lArmMesh = new THREE.Mesh(armGeo, isTeacher ? matTeacherTop : matUniformStripe);
      lArmMesh.position.y = -0.22;
      leftArm.add(lArmMesh);

      const rightArm = new THREE.Group();
      rightArm.position.set(0.28, 1.24, 0);
      const rArmMesh = new THREE.Mesh(armGeo, isTeacher ? matTeacherTop : matUniformStripe);
      rArmMesh.position.y = -0.22;
      rightArm.add(rArmMesh);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), matSkin);
      head.position.y = 1.54;
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        matHair,
      );
      hair.position.y = 1.57;

      const bubbleMat = new THREE.SpriteMaterial({
        map: this.quoteTextures[idx % this.quoteTextures.length],
        transparent: true,
        depthWrite: false,
      });
      const bubble = new THREE.Sprite(bubbleMat);
      bubble.position.set(0, 2.25, 0);
      bubble.scale.set(2.1, 0.48, 1);
      bubble.visible = false;

      g.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, hair, bubble);
      g.position.set(nx, 0, nz);
      this.scene.add(g);

      this.npcs.push({
        group: g,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        bubble,
        pos: new THREE.Vector3(nx, 0, nz),
        target: this.pickRandomRoadSpot(),
        speed: isTeacher ? 2.1 : 2.5 + (idx % 3) * 0.35,
        panicTimer: 0,
        walkPhase: idx * 0.8,
      });
    });
  }

  private pickRandomRoadSpot(): THREE.Vector3 {
    const hubs: Array<[number, number]> = [
      [-6, -4], [6, 2], [-14, 14], [14, 18], [-32, 46], [-52, -14],
      [-26, -16], [42, -4], [42, 16], [12, -32], [-60, -72], [-16, 44],
    ];
    const [hx, hz] = hubs[Math.floor(Math.random() * hubs.length)];
    return new THREE.Vector3(hx + (Math.random() - 0.5) * 14, 0, hz + (Math.random() - 0.5) * 14);
  }

  public activatePursuit(wantedLevel: number, playerPos: THREE.Vector3): void {
    this.escapeTimer = 0;
    this.wantedCooling = false;

    const desiredDrones = Math.min(this.drones.length, Math.max(1, Math.ceil(wantedLevel / 2)));
    for (let i = 0; i < desiredDrones; i++) {
      const d = this.drones[i];
      if (!d.active) {
        d.active = true;
        d.stunTimer = 0;
        const angle = i * 2.1 + Math.random() * 0.8;
        d.pos.set(playerPos.x + Math.cos(angle) * 34, 15 + i * 2, playerPos.z + Math.sin(angle) * 34);
        d.group.position.copy(d.pos);
        d.group.visible = true;
      }
    }

    // At 2+ Stars: deploy AI Security Patrol Cars onto main avenues!
    const desiredCars = wantedLevel >= 4 ? 2 : wantedLevel >= 2 ? 1 : 0;
    const roadSpawns: Array<[number, number]> = [
      [-48, 18],
      [40, 18],
      [-48, -18],
      [40, -24],
    ];
    for (let i = 0; i < desiredCars; i++) {
      const c = this.patrolCars[i];
      if (!c.active) {
        // Pick a road spawn ~35-55m away from player
        const best = roadSpawns.reduce((prev, cur) => {
          const dp = Math.hypot(prev[0] - playerPos.x, prev[1] - playerPos.z);
          const dc = Math.hypot(cur[0] - playerPos.x, cur[1] - playerPos.z);
          return Math.abs(dc - 42) < Math.abs(dp - 42) ? cur : prev;
        });
        c.active = true;
        c.stunTimer = 0;
        c.speed = 6;
        c.pos.set(best[0] + i * 4, 0, best[1]);
        c.group.position.copy(c.pos);
        c.group.visible = true;
      }
    }
  }

  public alertNpcsNear(pos: THREE.Vector3, radius: number): void {
    for (const npc of this.npcs) {
      const dist = npc.pos.distanceTo(pos);
      if (dist < radius + 24) {
        npc.panicTimer = 4.5 + Math.random() * 2.5;
        const away = npc.pos.clone().sub(pos);
        away.y = 0;
        if (away.lengthSq() < 0.01) away.set(1, 0, 0);
        away.normalize().multiplyScalar(22 + Math.random() * 14);
        npc.target.copy(npc.pos).add(away);
        npc.target.x = THREE.MathUtils.clamp(npc.target.x, -92, 92);
        npc.target.z = THREE.MathUtils.clamp(npc.target.z, -86, 78);
        npc.bubble.material.map = this.quoteTextures[Math.floor(Math.random() * this.quoteTextures.length)];
        npc.bubble.visible = true;
      }
    }
  }

  public triggerEmpPulse(center: THREE.Vector3, radius = 42): number {
    let stunned = 0;
    for (const d of this.drones) {
      if (!d.active) continue;
      if (d.pos.distanceTo(center) <= radius) {
        d.stunTimer = 9.5;
        d.vel.set((Math.random() - 0.5) * 10, -4, (Math.random() - 0.5) * 10);
        stunned++;
      }
    }
    for (const c of this.patrolCars) {
      if (!c.active) continue;
      if (c.pos.distanceTo(center) <= radius) {
        c.stunTimer = 9.5;
        c.speed = 0;
        stunned++;
      }
    }
    if (stunned > 0) {
      this.pursuitProgress = Math.max(0, this.pursuitProgress - 0.75);
    }
    return stunned;
  }

  public resetPursuit(): void {
    this.pursuitProgress = 0;
    this.isPursuing = false;
    this.wantedCooling = false;
    this.escapeTimer = 0;
    for (const d of this.drones) {
      d.active = false;
      d.stunTimer = 0;
      d.group.visible = false;
    }
    for (const c of this.patrolCars) {
      c.active = false;
      c.stunTimer = 0;
      c.group.visible = false;
    }
  }

  public getActivePatrolPositions(): THREE.Vector3[] {
    return this.patrolCars.filter((c) => c.active).map((c) => c.pos);
  }

  private collidesBuilding(x: number, z: number, pad: number, colliders: ColliderBox[]): boolean {
    for (const c of colliders) {
      if (!c.active) continue;
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    wantedLevel: number,
    colliders: ColliderBox[],
    callbacks: {
      onCaughtByPatrol: () => void;
      onPlayerDamaged: (amount: number, reason: string) => void;
      onWantedCleared: () => void;
      onDroneAlertPing: () => void;
      onSirenChirp: () => void;
    },
  ): void {
    this.alertSoundCooldown = Math.max(0, this.alertSoundCooldown - dt);
    this.sirenCooldown = Math.max(0, this.sirenCooldown - dt);
    let anyTracking = false;
    let closestActiveDist = 999;

    const time = performance.now() * 0.001;
    for (const d of this.drones) {
      if (!d.active) continue;
      if (d.stunTimer > 0) {
        d.stunTimer -= dt;
        d.pos.y = Math.max(1.2, d.pos.y - 5.5 * dt);
        d.pos.x += d.vel.x * dt;
        d.pos.z += d.vel.z * dt;
        d.vel.multiplyScalar(0.92);
        d.group.position.copy(d.pos);
        d.group.rotation.z = Math.sin(time * 22) * 0.45;
        d.beaconMat.color.setHex(0x38bdf8);
        d.beaconMat.emissive.setHex(0x38bdf8);
        d.beamMat.opacity = 0.03;
        continue;
      }

      for (const rotor of d.rotors) rotor.rotation.y += dt * 28;
      const desired = new THREE.Vector3(
        playerPos.x + Math.sin(time * 1.1 + d.hoverSeed) * 6.5,
        8.8 + Math.sin(time * 2.4 + d.hoverSeed) * 0.9,
        playerPos.z + Math.cos(time * 1.1 + d.hoverSeed) * 6.5,
      );
      const toDesired = desired.sub(d.pos);
      const dist = d.pos.distanceTo(playerPos);
      closestActiveDist = Math.min(closestActiveDist, dist);

      const moveSpd = 10.5 + wantedLevel * 0.7;
      if (toDesired.length() > 0.5) {
        toDesired.normalize().multiplyScalar(moveSpd);
        d.vel.lerp(toDesired, Math.min(1, dt * 3.0));
      }
      d.pos.addScaledVector(d.vel, dt);
      d.group.position.copy(d.pos);
      d.group.rotation.z = THREE.MathUtils.lerp(d.group.rotation.z, -d.vel.x * 0.025, 0.15);
      d.group.rotation.x = THREE.MathUtils.lerp(d.group.rotation.x, d.vel.z * 0.025, 0.15);

      const flashRed = Math.sin(time * 14 + d.hoverSeed) > 0;
      d.beaconMat.color.setHex(flashRed ? 0xef4444 : 0x3b82f6);
      d.beaconMat.emissive.setHex(flashRed ? 0xef4444 : 0x3b82f6);
      d.beamMat.opacity = dist < 34 ? 0.24 : 0.1;
      if (dist < 36) anyTracking = true;
    }

    // Update AI Security Patrol Cars!
    for (const c of this.patrolCars) {
      if (!c.active) continue;
      c.bumpCooldown = Math.max(0, c.bumpCooldown - dt);
      const flip = Math.sin(time * 18) > 0;
      c.redMat.emissiveIntensity = c.stunTimer > 0 ? 0.15 : flip ? 2.5 : 0.2;
      c.blueMat.emissiveIntensity = c.stunTimer > 0 ? 2.2 : !flip ? 2.5 : 0.2;

      if (c.stunTimer > 0) {
        c.stunTimer -= dt;
        c.group.rotation.z = Math.sin(time * 24) * 0.06;
        continue;
      }
      c.group.rotation.z = 0;

      const dx = playerPos.x - c.pos.x;
      const dz = playerPos.z - c.pos.z;
      const dist = Math.hypot(dx, dz);
      closestActiveDist = Math.min(closestActiveDist, dist);
      if (dist < 36) {
        anyTracking = true;
        if (this.sirenCooldown <= 0) {
          this.sirenCooldown = 2.6;
          callbacks.onSirenChirp();
        }
      }

      const targetYaw = Math.atan2(-dx, -dz);
      const diff = Math.atan2(Math.sin(targetYaw - c.yaw), Math.cos(targetYaw - c.yaw));
      c.yaw += THREE.MathUtils.clamp(diff, -2.2 * dt, 2.2 * dt);

      const desiredSpd = Math.min(20.5, 13.5 + wantedLevel * 1.4);
      c.speed = THREE.MathUtils.lerp(c.speed, dist > 3.2 ? desiredSpd : 3, Math.min(1, dt * 3.5));
      const nx = THREE.MathUtils.clamp(c.pos.x - Math.sin(c.yaw) * c.speed * dt, CAMPUS_BOUNDS.minX + 4, CAMPUS_BOUNDS.maxX - 4);
      const nz = THREE.MathUtils.clamp(c.pos.z - Math.cos(c.yaw) * c.speed * dt, CAMPUS_BOUNDS.minZ + 4, CAMPUS_BOUNDS.maxZ - 4);

      if (!this.collidesBuilding(nx, c.pos.z, 1.4, colliders)) c.pos.x = nx;
      else c.yaw += 0.9 * dt;
      if (!this.collidesBuilding(c.pos.x, nz, 1.4, colliders)) c.pos.z = nz;
      else c.yaw -= 0.9 * dt;

      c.group.position.copy(c.pos);
      c.group.rotation.y = c.yaw;
      for (const w of c.wheels) w.rotation.x -= c.speed * dt * 2.4;

      if (dist < 3.6 && c.bumpCooldown <= 0) {
        c.bumpCooldown = 1.4;
        callbacks.onPlayerDamaged(14, '被教导处巡逻车撞击！');
      }
    }

    // GTA Pursuit & Wanted Escape Logic!
    this.isPursuing = anyTracking;
    if (wantedLevel > 0) {
      if (anyTracking) {
        this.wantedCooling = false;
        this.escapeTimer = 0;
        const rate = closestActiveDist < 12 ? 0.16 : 0.08;
        this.pursuitProgress = Math.min(1, this.pursuitProgress + rate * dt);
        if (this.pursuitProgress > 0.58 && this.alertSoundCooldown <= 0) {
          this.alertSoundCooldown = 1.8;
          callbacks.onDroneAlertPing();
        }
        if (this.pursuitProgress >= 1) {
          this.pursuitProgress = 0;
          this.resetPursuit();
          callbacks.onCaughtByPatrol();
        }
      } else {
        this.pursuitProgress = Math.max(0, this.pursuitProgress - 0.2 * dt);
        this.wantedCooling = true;
        this.escapeTimer += dt;
        if (this.escapeTimer >= 10) {
          this.resetPursuit();
          callbacks.onWantedCleared();
        }
      }
    } else {
      this.pursuitProgress = 0;
      this.wantedCooling = false;
      this.escapeTimer = 0;
    }

    // Update walking & panicking campus NPCs
    for (const npc of this.npcs) {
      const panicking = npc.panicTimer > 0;
      if (panicking) {
        npc.panicTimer -= dt;
        if (npc.panicTimer <= 0) npc.bubble.visible = false;
      }
      const toTarget = npc.target.clone().sub(npc.pos);
      toTarget.y = 0;
      const dist = toTarget.length();
      if (dist < 1.2) {
        npc.target = this.pickRandomRoadSpot();
      } else {
        toTarget.divideScalar(dist);
        const spd = panicking ? npc.speed * 2.5 : npc.speed;
        npc.pos.addScaledVector(toTarget, spd * dt);
        npc.group.position.copy(npc.pos);
        npc.group.rotation.y = Math.atan2(toTarget.x, toTarget.z);
        npc.walkPhase += dt * (panicking ? 15 : 6.5);
        const swing = Math.sin(npc.walkPhase) * (panicking ? 0.85 : 0.45);
        npc.leftLeg.rotation.x = swing;
        npc.rightLeg.rotation.x = -swing;
        if (panicking) {
          npc.leftArm.rotation.x = -2.4 + Math.sin(npc.walkPhase) * 0.4;
          npc.rightArm.rotation.x = -2.4 - Math.sin(npc.walkPhase) * 0.4;
        } else {
          npc.leftArm.rotation.x = -swing * 0.7;
          npc.rightArm.rotation.x = swing * 0.7;
        }
      }
    }
  }
}
