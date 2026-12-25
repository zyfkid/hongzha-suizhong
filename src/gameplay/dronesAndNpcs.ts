import * as THREE from 'three';
import { makeSignTexture } from '../engine/textures';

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
  '教导处巡逻机来啦！',
  '食堂塌了今晚吃板鸭！',
  '哇！天文台圆顶飞了！',
  '高三刷题终于放假了！',
  '老班拿着教鞭追过来了！',
];

/**
 * 教导处巡逻机（追踪警报 + J 键 EMP 脉冲击退）与遂中蓝白校服漫步师生 NPC
 */
export class DronesAndNpcsSystem {
  private readonly scene: THREE.Scene;
  public readonly drones: PatrolDrone[] = [];
  public readonly npcs: CampusNpc[] = [];
  private readonly quoteTextures: THREE.CanvasTexture[];

  public pursuitProgress = 0; // 0..1
  public isPursuing = false;
  private alertSoundCooldown = 0;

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
        fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif',
      }),
    );

    this.spawnDrones();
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
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x263142,
        roughness: 0.35,
        metalness: 0.72,
      });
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
      for (const [ax, az] of [
        [-1.1, -1.1],
        [1.1, -1.1],
        [-1.1, 1.1],
        [1.1, 1.1],
      ]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 1.6), armMat);
        arm.position.set(ax * 0.5, 0.1, az * 0.5);
        arm.rotation.y = Math.atan2(ax, az);
        g.add(arm);

        const rotor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.14), bladeMat);
        rotor.position.set(ax, 0.22, az);
        g.add(rotor);
        rotors.push(rotor);
      }

      // Red scanner searchlight cone below drone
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

  private spawnCampusNpcs(): void {
    // Authentic Suichuan blue-and-white school uniform + dark teacher jacket palettes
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

      const target = this.pickRandomRoadSpot();
      this.npcs.push({
        group: g,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        bubble,
        pos: new THREE.Vector3(nx, 0, nz),
        target,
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
    const desiredCount = Math.min(this.drones.length, Math.max(1, Math.ceil(wantedLevel / 2)));
    for (let i = 0; i < desiredCount; i++) {
      const d = this.drones[i];
      if (!d.active) {
        d.active = true;
        d.stunTimer = 0;
        const angle = (i * 2.1) + Math.random() * 0.8;
        d.pos.set(
          playerPos.x + Math.cos(angle) * 34,
          15 + i * 2,
          playerPos.z + Math.sin(angle) * 34,
        );
        d.group.position.copy(d.pos);
        d.group.visible = true;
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
        npc.bubble.material.map =
          this.quoteTextures[Math.floor(Math.random() * this.quoteTextures.length)];
        npc.bubble.visible = true;
      }
    }
  }

  public triggerEmpPulse(playerPos: THREE.Vector3): number {
    let stunned = 0;
    for (const d of this.drones) {
      if (!d.active) continue;
      const dist = d.pos.distanceTo(playerPos);
      if (dist <= 42) {
        d.stunTimer = 9.5;
        d.vel.set((Math.random() - 0.5) * 10, -4, (Math.random() - 0.5) * 10);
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
    for (const d of this.drones) {
      d.active = false;
      d.stunTimer = 0;
      d.group.visible = false;
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    onCaughtByDrone: () => void,
    onDroneAlertPing: () => void,
  ): void {
    this.alertSoundCooldown = Math.max(0, this.alertSoundCooldown - dt);
    let anyTracking = false;
    let closestActiveDist = 999;

    const time = performance.now() * 0.001;
    for (const d of this.drones) {
      if (!d.active) continue;

      if (d.stunTimer > 0) {
        d.stunTimer -= dt;
        // Stunned: flickers cyan, sinks & wobbles near ground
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

      // Spin propellers rapidly
      for (const rotor of d.rotors) {
        rotor.rotation.y += dt * 28;
      }

      // Pursue player while hovering ~8.5m above
      const desired = new THREE.Vector3(
        playerPos.x + Math.sin(time * 1.1 + d.hoverSeed) * 6.5,
        8.8 + Math.sin(time * 2.4 + d.hoverSeed) * 0.9,
        playerPos.z + Math.cos(time * 1.1 + d.hoverSeed) * 6.5,
      );
      const toDesired = desired.sub(d.pos);
      const dist = d.pos.distanceTo(playerPos);
      closestActiveDist = Math.min(closestActiveDist, dist);

      const moveSpd = 10.5;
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

      if (dist < 42) {
        anyTracking = true;
      }
    }

    this.isPursuing = anyTracking;
    if (anyTracking) {
      const rate = closestActiveDist < 16 ? 0.15 : 0.085;
      this.pursuitProgress = Math.min(1, this.pursuitProgress + rate * dt);
      if (this.pursuitProgress > 0.6 && this.alertSoundCooldown <= 0) {
        this.alertSoundCooldown = 1.6;
        onDroneAlertPing();
      }
      if (this.pursuitProgress >= 1) {
        this.pursuitProgress = 0;
        // Briefly knock drones back after tagging player
        for (const d of this.drones) {
          if (d.active && d.stunTimer <= 0) d.stunTimer = 4.5;
        }
        onCaughtByDrone();
      }
    } else {
      this.pursuitProgress = Math.max(0, this.pursuitProgress - 0.14 * dt);
    }

    // Update walking & panicking campus NPCs
    for (const npc of this.npcs) {
      const panicking = npc.panicTimer > 0;
      if (panicking) {
        npc.panicTimer -= dt;
        if (npc.panicTimer <= 0) {
          npc.bubble.visible = false;
        }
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
          // Arms raised frantically!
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
