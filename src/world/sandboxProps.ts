import * as THREE from 'three';
import {
  makeSignTexture,
  makeSoccerBallTexture,
} from '../engine/textures';
import {
  CAMPUS_BOUNDS,
  INDOOR_PORTALS,
  PAY_N_SPRAY_POS,
  VENDING_SPOTS,
} from './campusData';

interface SmashProp {
  mesh: THREE.Group;
  homePos: THREE.Vector3;
  homeRotY: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  smashed: boolean;
  settled: boolean;
  radius: number;
}

export interface NearbyInteraction {
  kind: 'classroom' | 'canteen' | 'vending';
  label: string;
  pos: THREE.Vector3;
}

/**
 * 校园小 GTA 街头沙盒互动系统：
 * 1. 45+ 可撞飞物理街头道具（锥桶 / 垃圾桶 / 长椅 / 警示护栏）
 * 2. 400米标准操场可踢/可撞物理足球（进球自动庆祝 +100 金币！）
 * 3. 西区「遂中改车行 · Pay 'n' Spray」发光霓虹车库拱门（驶入免费修车+换漆+清零通缉！）
 * 4. 4 台路边自动售货机（买狗牯脑冰红茶回血）+ 2 处室内建筑绿色入口光环
 */
export class SandboxPropsSystem {
  private readonly scene: THREE.Scene;
  private readonly props: SmashProp[] = [];
  private readonly portalRings: THREE.Mesh[] = [];
  private readonly sprayBeacon: THREE.Mesh;

  // Playable 3D Soccer Ball on the 400m pitch!
  public readonly ballMesh: THREE.Mesh;
  public readonly ballPos = new THREE.Vector3(-64, 0.48, -78);
  public readonly ballVel = new THREE.Vector3();
  private goalCooldown = 0;
  private sprayCooldown = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.buildSmashableStreetProps();
    this.buildVendingMachines();
    this.buildIndoorPortals();
    this.sprayBeacon = this.buildPayNSprayArch();

    // Playable soccer ball at center circle of 400m track (-64, -78)
    const ballTex = makeSoccerBallTexture();
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 20, 16),
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.45 }),
    );
    this.ballMesh.position.copy(this.ballPos);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);
  }

  private buildSmashableStreetProps(): void {
    const matOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    const matBinGreen = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
    const matBinBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 });
    const matWood = new THREE.MeshStandardMaterial({ color: 0xb47238, roughness: 0.72 });
    const matYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });

    const makeCone = (): THREE.Group => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.56), matDark);
      base.position.y = 0.04;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.78, 10), matOrange);
      cone.position.y = 0.45;
      cone.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.14, 10), matWhite);
      stripe.position.y = 0.48;
      g.add(base, cone, stripe);
      return g;
    };

    const makeTrashBin = (): THREE.Group => {
      const g = new THREE.Group();
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.92, 0.46), matBinGreen);
      left.position.set(-0.26, 0.46, 0);
      left.castShadow = true;
      const right = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.92, 0.46), matBinBlue);
      right.position.set(0.26, 0.46, 0);
      right.castShadow = true;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.52), matDark);
      hood.position.y = 0.98;
      g.add(left, right, hood);
      return g;
    };

    const makeBench = (): THREE.Group => {
      const g = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.55), matWood);
      seat.position.y = 0.48;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.44, 0.08), matWood);
      back.position.set(0, 0.78, -0.24);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.48), matDark);
      legL.position.set(-0.78, 0.24, 0);
      const legR = legL.clone();
      legR.position.x = 0.78;
      g.add(seat, back, legL, legR);
      return g;
    };

    const makeBarrier = (): THREE.Group => {
      const g = new THREE.Group();
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 0.14), matYellow);
      board.position.y = 0.75;
      board.castShadow = true;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 0.16), matDark);
      strip.position.y = 0.75;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.42), matDark);
      legL.position.set(-0.68, 0.48, 0);
      const legR = legL.clone();
      legR.position.x = 0.68;
      g.add(board, strip, legL, legR);
      return g;
    };

    // 48 carefully placed smashable street props lining roads, plazas, gates, and sports courts!
    const placements: Array<{ type: 'cone' | 'bin' | 'bench' | 'barrier'; x: number; z: number; rotY: number }> = [
      // Central Square & First Teaching Avenue
      { type: 'cone', x: -16, z: 12.5, rotY: 0 },
      { type: 'cone', x: -12, z: 12.5, rotY: 0 },
      { type: 'cone', x: -8, z: 12.5, rotY: 0 },
      { type: 'bin', x: 5.5, z: -13.5, rotY: -Math.PI / 2 },
      { type: 'bin', x: 5.5, z: 5.8, rotY: -Math.PI / 2 },
      { type: 'bench', x: -18, z: -9.5, rotY: Math.PI / 2 },
      { type: 'bench', x: -18, z: 3.5, rotY: Math.PI / 2 },
      { type: 'bench', x: -18, z: 8.5, rotY: Math.PI / 2 },

      // Main East-West Avenue (z = 14..22)
      { type: 'cone', x: 4, z: 14.5, rotY: 0 },
      { type: 'cone', x: 8, z: 14.5, rotY: 0 },
      { type: 'cone', x: 24, z: 14.5, rotY: 0 },
      { type: 'bin', x: 16, z: 14.5, rotY: 0 },
      { type: 'bin', x: 32, z: 22.5, rotY: Math.PI },
      { type: 'barrier', x: -21, z: 14.2, rotY: 0 },
      { type: 'barrier', x: -31, z: 14.2, rotY: 0 },
      { type: 'cone', x: -40, z: 22.5, rotY: 0 },
      { type: 'cone', x: -44, z: 22.5, rotY: 0 },

      // South Gate & Library Plaza
      { type: 'barrier', x: -42, z: 56, rotY: 0 },
      { type: 'barrier', x: -30, z: 56, rotY: 0 },
      { type: 'cone', x: -40, z: 68, rotY: 0 },
      { type: 'cone', x: -32, z: 68, rotY: 0 },
      { type: 'bin', x: -24, z: 42, rotY: Math.PI / 2 },
      { type: 'bench', x: -22, z: 46, rotY: Math.PI / 2 },
      { type: 'bench', x: -6, z: 46, rotY: -Math.PI / 2 },
      { type: 'bin', x: -4, z: 42, rotY: -Math.PI / 2 },

      // Old Gate & Zonghelou West Road
      { type: 'barrier', x: -75, z: -12, rotY: Math.PI / 2 },
      { type: 'barrier', x: -75, z: -20, rotY: Math.PI / 2 },
      { type: 'cone', x: -64, z: -12, rotY: 0 },
      { type: 'cone', x: -60, z: -12, rotY: 0 },
      { type: 'bin', x: -44, z: -21, rotY: 0 },
      { type: 'bench', x: -44, z: -12, rotY: Math.PI },
      { type: 'bench', x: -30, z: -13, rotY: Math.PI },

      // East Canteen & Dorm Avenue (x = 38..48)
      { type: 'bin', x: 46.5, z: 8, rotY: -Math.PI / 2 },
      { type: 'bin', x: 46.5, z: 18, rotY: -Math.PI / 2 },
      { type: 'cone', x: 46.5, z: 2, rotY: 0 },
      { type: 'cone', x: 46.5, z: -2, rotY: 0 },
      { type: 'barrier', x: 37.5, z: 26, rotY: Math.PI / 2 },
      { type: 'bench', x: 47, z: -32, rotY: -Math.PI / 2 },
      { type: 'bench', x: 24, z: -38, rotY: 0 },
      { type: 'bin', x: 14, z: -38, rotY: 0 },
      { type: 'cone', x: 56, z: -34, rotY: 0 },
      { type: 'cone', x: 64, z: -34, rotY: 0 },

      // Stadium & Basketball Courts
      { type: 'cone', x: -42, z: -64, rotY: 0 },
      { type: 'cone', x: -42, z: -70, rotY: 0 },
      { type: 'bench', x: -62, z: -46, rotY: 0 },
      { type: 'bin', x: -68, z: -46, rotY: 0 },
      { type: 'bench', x: 16, z: 54, rotY: -Math.PI / 2 },
      { type: 'bin', x: 16, z: 48, rotY: -Math.PI / 2 },
    ];

    for (const p of placements) {
      const mesh =
        p.type === 'cone'
          ? makeCone()
          : p.type === 'bin'
            ? makeTrashBin()
            : p.type === 'bench'
              ? makeBench()
              : makeBarrier();
      mesh.position.set(p.x, 0, p.z);
      mesh.rotation.y = p.rotY;
      this.scene.add(mesh);
      this.props.push({
        mesh,
        homePos: new THREE.Vector3(p.x, 0, p.z),
        homeRotY: p.rotY,
        pos: new THREE.Vector3(p.x, 0, p.z),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        smashed: false,
        settled: false,
        radius: p.type === 'cone' ? 0.55 : 0.95,
      });
    }
  }

  private buildVendingMachines(): void {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.42, metalness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const frontTex = makeSignTexture({
      lines: ['遂中冷饮', '狗牯脑冰红茶', 'E 购买 ¥15'],
      width: 256,
      height: 384,
      bg: '#134e4a',
      color: '#fef08a',
      borderColor: '#2dd4bf',
      fontSize: 34,
      fontFamily: '"Microsoft YaHei", sans-serif',
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      emissive: 0x115e59,
      emissiveIntensity: 0.5,
      roughness: 0.3,
    });

    for (const v of VENDING_SPOTS) {
      const g = new THREE.Group();
      g.position.set(v.x, 0, v.z);
      g.rotation.y = v.rotY;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.85), bodyMat);
      body.position.y = 1.025;
      body.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.92), trimMat);
      cap.position.y = 2.08;
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.55), frontMat);
      screen.position.set(0, 1.15, 0.44);
      g.add(body, cap, screen);
      this.scene.add(g);
    }
  }

  private buildIndoorPortals(): void {
    const ringGeo = new THREE.RingGeometry(1.15, 1.55, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
    });
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    for (const portal of [INDOOR_PORTALS.classroom, INDOOR_PORTALS.canteen]) {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(portal.x, 0.08, portal.z);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 3.6, 16, 1, true), coneMat);
      beam.position.set(portal.x, 1.85, portal.z);
      this.scene.add(ring, beam);
      this.portalRings.push(ring);
    }
  }

  private buildPayNSprayArch(): THREE.Mesh {
    const g = new THREE.Group();
    g.position.set(PAY_N_SPRAY_POS.x, 0, PAY_N_SPRAY_POS.z);
    g.rotation.y = PAY_N_SPRAY_POS.rotY;

    const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
    const matNeonCyan = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.4,
    });
    const matNeonPink = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 1.4,
    });

    // Open Drive-Through Neon Arch Bay (cars drive straight through!)
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.8, 5.4), matDark);
    pillarL.position.set(-3.6, 2.4, 0);
    pillarL.castShadow = true;
    const pillarR = pillarL.clone();
    pillarR.position.x = 3.6;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.85, 5.8), matDark);
    roof.position.set(0, 5.25, 0);
    roof.castShadow = true;
    // Glowing neon trim tubes framed cleanly above and below the sign!
    const neonTop = new THREE.Mesh(new THREE.BoxGeometry(8.52, 0.16, 5.92), matNeonCyan);
    neonTop.position.set(0, 4.26, 0);
    const neonTop2 = new THREE.Mesh(new THREE.BoxGeometry(8.52, 0.16, 5.92), matNeonPink);
    neonTop2.position.set(0, 6.24, 0);

    const signTex = makeSignTexture({
      lines: ["遂中改车行 · PAY 'N' SPRAY", '驶入免费修车 · 换漆 · 消星'],
      width: 640,
      height: 160,
      bg: '#0f172a',
      color: '#67e8f9',
      borderColor: '#ec4899',
      fontSize: 40,
      fontFamily: '"Microsoft YaHei", sans-serif',
    });
    const signFront = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.55), new THREE.MeshBasicMaterial({ map: signTex }));
    signFront.position.set(0, 5.25, 2.98);
    const signBack = signFront.clone();
    signBack.rotation.y = Math.PI;
    signBack.position.z = -2.98;

    // Rotating cyan floor service ring
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.4, 28),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }),
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.set(0, 0.06, 0);

    const sprayLight = new THREE.PointLight(0x22d3ee, 14, 16, 1.4);
    sprayLight.position.set(0, 4.2, 0);

    g.add(pillarL, pillarR, roof, neonTop, neonTop2, signFront, signBack, floorRing, sprayLight);
    this.scene.add(g);
    return floorRing;
  }

  /**
   * 爆炸或电磁脉冲震飞范围内街头道具与足球
   */
  public applyBlastImpulse(center: THREE.Vector3, radius: number, power: number, onPropSmashed: () => void): void {
    for (const p of this.props) {
      const dist = p.pos.distanceTo(center);
      if (dist > radius) continue;
      const dir = p.pos.clone().sub(center);
      dir.y = 0;
      if (dir.lengthSq() < 0.01) dir.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      dir.normalize();
      const falloff = 1 - dist / radius;
      const spd = (8 + power * 10) * (0.4 + falloff * 0.6);
      p.vel.set(dir.x * spd, 6 + falloff * 9, dir.z * spd);
      p.rotVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      p.settled = false;
      if (!p.smashed) {
        p.smashed = true;
        onPropSmashed();
      }
    }

    // Blast kicks the soccer ball too!
    const bDist = this.ballPos.distanceTo(center);
    if (bDist < radius) {
      const dir = this.ballPos.clone().sub(center).setY(0).normalize();
      this.ballVel.addScaledVector(dir, 18 * (1 - bDist / radius));
      this.ballVel.y = Math.max(this.ballVel.y, 7.5);
    }
  }

  /**
   * 一键重建时复位全部被撞飞的街头道具和足球
   */
  public resetAllProps(): void {
    for (const p of this.props) {
      p.pos.copy(p.homePos);
      p.vel.set(0, 0, 0);
      p.rotVel.set(0, 0, 0);
      p.smashed = false;
      p.settled = false;
      p.mesh.position.copy(p.homePos);
      p.mesh.rotation.set(0, p.homeRotY, 0);
    }
    this.resetSoccerBall();
  }

  public resetSoccerBall(): void {
    this.ballPos.set(-64, 0.48, -78);
    this.ballVel.set(0, 0, 0);
    this.ballMesh.position.copy(this.ballPos);
  }

  public getNearbyInteraction(playerPos: THREE.Vector3, inFootMode: boolean): NearbyInteraction | null {
    if (!inFootMode) return null;
    if (Math.hypot(playerPos.x - INDOOR_PORTALS.classroom.x, playerPos.z - INDOOR_PORTALS.classroom.z) < 3.6) {
      return {
        kind: 'classroom',
        label: INDOOR_PORTALS.classroom.label,
        pos: new THREE.Vector3(INDOOR_PORTALS.classroom.x, 0, INDOOR_PORTALS.classroom.z),
      };
    }
    if (Math.hypot(playerPos.x - INDOOR_PORTALS.canteen.x, playerPos.z - INDOOR_PORTALS.canteen.z) < 4.2) {
      return {
        kind: 'canteen',
        label: INDOOR_PORTALS.canteen.label,
        pos: new THREE.Vector3(INDOOR_PORTALS.canteen.x, 0, INDOOR_PORTALS.canteen.z),
      };
    }
    for (const v of VENDING_SPOTS) {
      if (Math.hypot(playerPos.x - v.x, playerPos.z - v.z) < 3.2) {
        return {
          kind: 'vending',
          label: `E 购买狗牯脑冰红茶 (-15🪙 回满血)`,
          pos: new THREE.Vector3(v.x, 0, v.z),
        };
      }
    }
    return null;
  }

  public update(
    dt: number,
    movers: Array<{ pos: THREE.Vector3; speed: number; radius: number; isVehicle: boolean }>,
    callbacks: {
      onPropSmashed: () => void;
      onGoalScored: (side: 'west' | 'east') => void;
      onPayNSprayTriggered: () => void;
    },
  ): void {
    const t = performance.now() * 0.001;
    this.goalCooldown = Math.max(0, this.goalCooldown - dt);
    this.sprayCooldown = Math.max(0, this.sprayCooldown - dt);

    // Animate portal rings & Pay 'n' Spray floor glow
    for (const r of this.portalRings) {
      const s = 1 + Math.sin(t * 3.8) * 0.08;
      r.scale.set(s, s, 1);
    }
    this.sprayBeacon.rotation.z = t * 1.4;

    // 1. Check Pay 'n' Spray drive-through trigger!
    if (this.sprayCooldown <= 0) {
      for (const m of movers) {
        if (!m.isVehicle) continue;
        if (Math.hypot(m.pos.x - PAY_N_SPRAY_POS.x, m.pos.z - PAY_N_SPRAY_POS.z) < 3.4) {
          this.sprayCooldown = 6.5;
          callbacks.onPayNSprayTriggered();
          break;
        }
      }
    }

    // 2. Smashable Street Props collision & flying physics
    for (const p of this.props) {
      if (!p.settled) {
        for (const m of movers) {
          if (m.speed < 2.2) continue;
          const dx = p.pos.x - m.pos.x;
          const dz = p.pos.z - m.pos.z;
          const hitDist = p.radius + m.radius;
          if (dx * dx + dz * dz < hitDist * hitDist && p.pos.y < 1.8) {
            const len = Math.hypot(dx, dz) || 1;
            const boost = Math.max(8, Math.min(26, m.speed * 1.15));
            p.vel.set((dx / len) * boost, 4.8 + boost * 0.28, (dz / len) * boost);
            p.rotVel.set(
              (Math.random() - 0.5) * 14,
              (Math.random() - 0.5) * 14,
              (Math.random() - 0.5) * 14,
            );
            if (!p.smashed) {
              p.smashed = true;
              callbacks.onPropSmashed();
            }
          }
        }
      }

      if (p.smashed && !p.settled) {
        p.vel.y -= 24 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;
        if (p.pos.y <= 0.16) {
          p.pos.y = 0.16;
          p.vel.y = Math.abs(p.vel.y) * 0.34;
          p.vel.x *= 0.68;
          p.vel.z *= 0.68;
          p.rotVel.multiplyScalar(0.66);
          if (p.vel.lengthSq() < 0.08) {
            p.vel.set(0, 0, 0);
            p.rotVel.set(0, 0, 0);
            p.settled = true;
          }
        }
        p.pos.x = THREE.MathUtils.clamp(p.pos.x, CAMPUS_BOUNDS.minX + 2, CAMPUS_BOUNDS.maxX - 2);
        p.pos.z = THREE.MathUtils.clamp(p.pos.z, CAMPUS_BOUNDS.minZ + 2, CAMPUS_BOUNDS.maxZ - 2);
        p.mesh.position.copy(p.pos);
      }
    }

    // 3. Playable 3D Soccer Ball Physics & Goal Detection!
    for (const m of movers) {
      const dx = this.ballPos.x - m.pos.x;
      const dz = this.ballPos.z - m.pos.z;
      const dist = Math.hypot(dx, dz);
      const kickR = m.radius + 0.62;
      if (dist < kickR && dist > 0.001) {
        const kickSpd = Math.max(9.5, m.speed * 1.45);
        this.ballVel.x = (dx / dist) * kickSpd;
        this.ballVel.z = (dz / dist) * kickSpd;
        this.ballVel.y = Math.max(this.ballVel.y, Math.min(8.5, 2.2 + m.speed * 0.25));
      }
    }

    if (this.ballVel.lengthSq() > 0.01 || this.ballPos.y > 0.49) {
      this.ballVel.y -= 20 * dt;
      this.ballPos.addScaledVector(this.ballVel, dt);
      if (this.ballPos.y <= 0.48) {
        this.ballPos.y = 0.48;
        if (Math.abs(this.ballVel.y) > 1.2) this.ballVel.y = -this.ballVel.y * 0.52;
        else this.ballVel.y = 0;
        const drag = Math.pow(0.28, dt);
        this.ballVel.x *= drag;
        this.ballVel.z *= drag;
      }
      // Keep ball roughly inside stadium zone unless kicked out, bounce off stadium boundaries
      if (this.ballPos.z < -94 || this.ballPos.z > -62) {
        this.ballVel.z *= -0.7;
        this.ballPos.z = THREE.MathUtils.clamp(this.ballPos.z, -93.8, -62.2);
      }
      if (this.ballPos.x < -94 || this.ballPos.x > -34) {
        this.ballVel.x *= -0.7;
        this.ballPos.x = THREE.MathUtils.clamp(this.ballPos.x, -93.8, -34.2);
      }

      // Spin ball visually according to velocity
      this.ballMesh.rotation.z -= this.ballVel.x * dt * 1.9;
      this.ballMesh.rotation.x += this.ballVel.z * dt * 1.9;
      this.ballMesh.position.copy(this.ballPos);

      // Goal detection! Goals are at gx = -84.5 (west) and gx = -43.5 (east), z in [-81.5, -74.5]
      if (this.goalCooldown <= 0 && Math.abs(this.ballPos.z - -78) < 3.6 && this.ballPos.y < 2.6) {
        if (this.ballPos.x <= -83.8 && this.ballPos.x >= -87.5) {
          this.goalCooldown = 2.8;
          callbacks.onGoalScored('west');
          this.resetSoccerBall();
        } else if (this.ballPos.x >= -44.2 && this.ballPos.x <= -40.5) {
          this.goalCooldown = 2.8;
          callbacks.onGoalScored('east');
          this.resetSoccerBall();
        }
      }
    }
  }
}
