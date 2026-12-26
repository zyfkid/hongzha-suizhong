import * as THREE from 'three';
import type { ColliderBox, VehicleKind } from '../types';
import { makeSignTexture, makeSoftParticleTexture } from '../engine/textures';
import {
  BUS_LOOP_WAYPOINTS,
  CAMPUS_BOUNDS,
  CAMPUS_RAMPS,
  CAR_PAINTS,
  NEON_OPTIONS,
} from '../world/campusData';

export interface VehicleEntity {
  kind: VehicleKind;
  name: string;
  group: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  velY: number;
  pitch: number;
  grounded: boolean;
  hp: number;
  wheels: THREE.Object3D[];
  bodyWidth: number;
  bodyLength: number;
  riderVisible: boolean;
  riderSeatY: number;
  camDist: number;
  camHeight: number;
  baseMaxSpeed: number;
  accel: number;
  turnScale: number;
  canNitro: boolean;
  flameL?: THREE.Mesh;
  flameR?: THREE.Mesh;
  sirenRed?: THREE.MeshStandardMaterial;
  sirenBlue?: THREE.MeshStandardMaterial;
  headlightGlow?: THREE.Mesh;
  underglowMesh?: THREE.Mesh;
  underglowLight?: THREE.PointLight;
}

interface DriftSmoke {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
}

/**
 * 校园小 GTA 多载具与交通系统：
 * 5 款特色可抢/可驾载具（泉江 GT 超跑、教导处巡逻车、AI 环校送考大巴、校园小电驴、共享单车）
 * 支持氮气尾焰、底盘霓虹、漂移胎痕+白烟、夜间远光车灯、跳台飞跃与 Pay'n'Spray 免费翻新！
 */
export class VehicleSystem {
  private readonly scene: THREE.Scene;
  public readonly vehicles: Record<VehicleKind, VehicleEntity>;
  public activeKind: VehicleKind | null = null;

  private readonly carPaintMat: THREE.MeshStandardMaterial;
  private readonly neonMat: THREE.MeshBasicMaterial;
  private readonly particleTex: THREE.CanvasTexture;

  // Fixed-size pool for persistent asphalt skidmarks (zero GC!)
  private readonly skidmarks: THREE.Mesh[] = [];
  private skidIdx = 0;
  private skidTimer = 0;
  private readonly smokes: DriftSmoke[] = [];
  private smokeTimer = 0;

  // Bus autonomous AI loop cursor
  private busWaypointIdx = 0;
  private rampBonusCooldown = 0;

  // Shared Nitro / Stamina Energy & Engine Tuning
  public energy = 100;
  public engineLevel = 0; // 0..3
  public nightMode = false;
  public sirenActive = false;

  // Floating context prompt above nearest hijackable vehicle
  private readonly promptSprite: THREE.Sprite;
  private lastPromptKind: VehicleKind | null = null;
  private readonly promptTextures: Record<VehicleKind, THREE.CanvasTexture>;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.particleTex = makeSoftParticleTexture();
    this.carPaintMat = new THREE.MeshStandardMaterial({
      color: CAR_PAINTS[0].hex,
      roughness: 0.22,
      metalness: 0.58,
    });
    this.neonMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.vehicles = {
      sports: this.buildSportsCar(),
      patrol: this.buildPatrolCar(),
      bus: this.buildSchoolBus(),
      scooter: this.buildElectricScooter(),
      bike: this.buildBicycle(),
    };

    for (const v of Object.values(this.vehicles)) {
      v.group.position.copy(v.pos);
      v.group.rotation.y = v.yaw;
      this.scene.add(v.group);
    }

    // Pre-allocate skidmark pool (72 reusable meshes)
    const skidGeo = new THREE.PlaneGeometry(0.32, 1.05);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x111827,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    for (let i = 0; i < 72; i++) {
      const m = new THREE.Mesh(skidGeo, skidMat);
      m.visible = false;
      this.scene.add(m);
      this.skidmarks.push(m);
    }

    // Prompt sprites for all 5 vehicle types
    const labels: Record<VehicleKind, string> = {
      sports: 'F 驾驶 · 泉江 GT',
      patrol: 'F 驾驶 · 教导处巡逻车',
      bus: 'F 驾驶 · 遂中送考大巴',
      scooter: 'F 骑行 · 校园小电驴',
      bike: 'F/Y 骑行 · 校园单车',
    };
    this.promptTextures = {} as Record<VehicleKind, THREE.CanvasTexture>;
    (Object.keys(labels) as VehicleKind[]).forEach((k) => {
      this.promptTextures[k] = makeSignTexture({
        lines: [labels[k]],
        width: 384,
        height: 76,
        bg: 'rgba(15, 23, 42, 0.92)',
        color: '#fde047',
        borderColor: '#f59e0b',
        fontSize: 30,
        fontFamily: '"Microsoft YaHei", sans-serif',
      });
    });
    this.promptSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.promptTextures.sports,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.promptSprite.scale.set(2.8, 0.56, 1);
    this.promptSprite.visible = false;
    this.scene.add(this.promptSprite);
  }

  public get activeVehicle(): VehicleEntity | null {
    return this.activeKind ? this.vehicles[this.activeKind] : null;
  }

  public get carPos(): THREE.Vector3 {
    return this.vehicles.sports.pos;
  }

  public get bikePos(): THREE.Vector3 {
    return this.vehicles.bike.pos;
  }

  private createHeadlightCone(zFront: number, width: number): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfff8c8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, 9.5), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.08, zFront - 4.8);
    m.visible = false;
    return m;
  }

  private buildSportsCar(): VehicleEntity {
    const g = new THREE.Group();
    const wheels: THREE.Object3D[] = [];
    const matDark = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.52, metalness: 0.42 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x1b3346, roughness: 0.08, metalness: 0.78 });
    const matRim = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
    const matHead = new THREE.MeshStandardMaterial({ color: 0xfffce0, emissive: 0xfff3a8, emissiveIntensity: 1.5 });
    const matTail = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6 });

    // Sculpted wedge supercar chassis
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.44, 4.4), this.carPaintMat);
    lower.position.y = 0.5;
    lower.castShadow = true;
    const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.14, 3.8), matDark);
    sideSkirt.position.y = 0.28;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.22, 1.55), this.carPaintMat);
    nose.position.set(0, 0.73, -1.35);
    nose.rotation.x = 0.1;
    nose.castShadow = true;
    const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.08, 0.35), matDark);
    frontSplitter.position.set(0, 0.26, -2.18);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.54, 1.92), matGlass);
    cabin.position.set(0, 1.0, 0.15);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 1.48), this.carPaintMat);
    roof.position.set(0, 1.29, 0.2);
    // Side mirrors
    for (const sx of [-0.96, 0.96]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.18), this.carPaintMat);
      mirror.position.set(sx, 0.9, -0.52);
      g.add(mirror);
    }
    // Rear GT Wing & Diffuser
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 0.38), matDark);
    wing.position.set(0, 1.18, 1.96);
    for (const sx of [-0.68, 0.68]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.2), matDark);
      strut.position.set(sx, 0.96, 1.96);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.1), matHead);
      hl.position.set(sx, 0.6, -2.2);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.1), matTail);
      tl.position.set(sx, 0.66, 2.2);
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 10), matRim);
      ex.rotation.x = Math.PI / 2;
      ex.position.set(sx * 0.68, 0.34, 2.24);
      g.add(strut, hl, tl, ex);
    }

    // License plate 赣D·SC1938
    const plateTex = makeSignTexture({
      lines: ['赣D·SC1938'],
      width: 256,
      height: 72,
      bg: '#1d4ed8',
      color: '#ffffff',
      borderColor: '#ffffff',
      fontSize: 38,
      fontFamily: '"Microsoft YaHei", sans-serif',
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.2), new THREE.MeshBasicMaterial({ map: plateTex }));
    plate.position.set(0, 0.44, 2.22);

    // Blue nitro exhaust flames
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
    const flameGeo = new THREE.ConeGeometry(0.11, 0.95, 8);
    flameGeo.rotateX(Math.PI / 2);
    const flameL = new THREE.Mesh(flameGeo, flameMat);
    flameL.position.set(-0.46, 0.34, 2.74);
    flameL.visible = false;
    const flameR = flameL.clone();
    flameR.position.x = 0.46;

    // Customizable Neon Underglow Plane + Light!
    const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 4.7), this.neonMat);
    underglowMesh.rotation.x = -Math.PI / 2;
    underglowMesh.position.set(0, 0.06, 0);
    underglowMesh.visible = false;
    const underglowLight = new THREE.PointLight(0x00f0ff, 0, 10, 1.5);
    underglowLight.position.set(0, 0.3, 0);

    const headlightGlow = this.createHeadlightCone(-2.2, 3.6);

    const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.3, 12);
    rimGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.98, -1.36], [0.98, -1.36], [-0.98, 1.36], [0.98, 1.36]]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.36, wz);
      const tire = new THREE.Mesh(tireGeo, matDark);
      tire.castShadow = true;
      wg.add(tire, new THREE.Mesh(rimGeo, matRim));
      g.add(wg);
      wheels.push(wg);
    }

    g.add(
      lower, sideSkirt, nose, frontSplitter, cabin, roof, wing, plate,
      flameL, flameR, underglowMesh, underglowLight, headlightGlow,
    );

    return {
      kind: 'sports',
      name: '泉江 GT',
      group: g,
      pos: new THREE.Vector3(-4.5, 0, 5.2),
      yaw: -Math.PI * 0.65,
      speed: 0,
      velY: 0,
      pitch: 0,
      grounded: true,
      hp: 100,
      wheels,
      bodyWidth: 2.0,
      bodyLength: 4.4,
      riderVisible: false,
      riderSeatY: 0,
      camDist: 8.2,
      camHeight: 2.5,
      baseMaxSpeed: 26,
      accel: 22,
      turnScale: 1.0,
      canNitro: true,
      flameL,
      flameR,
      headlightGlow,
      underglowMesh,
      underglowLight,
    };
  }

  private buildPatrolCar(): VehicleEntity {
    const g = new THREE.Group();
    const wheels: THREE.Object3D[] = [];
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.35, metalness: 0.25 });
    const matBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.35 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x1f364d, roughness: 0.12, metalness: 0.65 });
    const matRim = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, metalness: 0.75, roughness: 0.25 });
    const sirenRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.5 });
    const sirenBlue = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.5 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.56, 4.35), matWhite);
    body.position.y = 0.56;
    body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.2, 4.38), matBlue);
    stripe.position.y = 0.56;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 2.05), matGlass);
    cabin.position.set(0, 1.12, 0.1);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 1.8), matWhite);
    roof.position.set(0, 1.46, 0.1);
    // Flashing Red & Blue Roof Lightbar
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.28), matDark);
    barBase.position.set(0, 1.56, 0.05);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.24), sirenRed);
    barR.position.set(-0.3, 1.66, 0.05);
    const barB = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.24), sirenBlue);
    barB.position.set(0.3, 1.66, 0.05);

    const doorTex = makeSignTexture({
      lines: ['遂中保卫 · 巡逻车'],
      width: 320,
      height: 76,
      bg: '#1d4ed8',
      color: '#ffffff',
      fontSize: 32,
      fontFamily: '"Microsoft YaHei", sans-serif',
    });
    const doorMat = new THREE.MeshBasicMaterial({ map: doorTex });
    const doorL = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.36), doorMat);
    doorL.rotation.y = -Math.PI / 2;
    doorL.position.set(-1.0, 0.58, 0.1);
    const doorR = doorL.clone();
    doorR.rotation.y = Math.PI / 2;
    doorR.position.x = 1.0;

    const plateTex = makeSignTexture({
      lines: ['赣D·巡001'],
      width: 256,
      height: 72,
      bg: '#1e3a8a',
      color: '#fde047',
      borderColor: '#ffffff',
      fontSize: 38,
      fontFamily: '"Microsoft YaHei", sans-serif',
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.2), new THREE.MeshBasicMaterial({ map: plateTex }));
    plate.position.set(0, 0.44, 2.2);

    const headlightGlow = this.createHeadlightCone(-2.18, 3.4);

    const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 10);
    rimGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.95, -1.32], [0.95, -1.32], [-0.95, 1.32], [0.95, 1.32]]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.35, wz);
      wg.add(new THREE.Mesh(tireGeo, matDark), new THREE.Mesh(rimGeo, matRim));
      g.add(wg);
      wheels.push(wg);
    }

    g.add(body, stripe, cabin, roof, barBase, barR, barB, doorL, doorR, plate, headlightGlow);

    return {
      kind: 'patrol',
      name: '教导处巡逻车',
      group: g,
      pos: new THREE.Vector3(-42, 0, 48),
      yaw: 0,
      speed: 0,
      velY: 0,
      pitch: 0,
      grounded: true,
      hp: 100,
      wheels,
      bodyWidth: 1.95,
      bodyLength: 4.35,
      riderVisible: false,
      riderSeatY: 0,
      camDist: 8.4,
      camHeight: 2.6,
      baseMaxSpeed: 24.5,
      accel: 21,
      turnScale: 1.02,
      canNitro: true,
      sirenRed,
      sirenBlue,
      headlightGlow,
    };
  }

  private buildSchoolBus(): VehicleEntity {
    const g = new THREE.Group();
    const wheels: THREE.Object3D[] = [];
    const matYellow = new THREE.MeshStandardMaterial({ color: 0xf5b31a, roughness: 0.42, metalness: 0.18 });
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x203b54, roughness: 0.15, metalness: 0.6 });
    const matRim = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.6, roughness: 0.3 });

    // Heavy long school bus body
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.15, 7.6), matYellow);
    lower.position.y = 1.02;
    lower.castShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.08, 7.45), matGlass);
    upper.position.y = 2.12;
    upper.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.24, 7.55), matWhite);
    roof.position.y = 2.74;
    // Roof AC pods
    for (const az of [-1.4, 1.4]) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.6), matWhite);
      ac.position.set(0, 2.98, az);
      g.add(ac);
    }
    // Window pillars
    for (let pz = -3.4; pz <= 3.45; pz += 1.36) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.1, 0.16), matYellow);
      p.position.set(0, 2.12, pz);
      g.add(p);
    }
    // Bumpers & LED destination board
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.34, 0.26), matDark);
    bumperF.position.set(0, 0.56, -3.84);
    const bumperR = bumperF.clone();
    bumperR.position.z = 3.84;

    const destTex = makeSignTexture({
      lines: ['江西省遂川中学 · 校园大巴'],
      width: 512,
      height: 84,
      bg: '#b91c1c',
      color: '#fef08a',
      fontSize: 34,
      fontFamily: '"Microsoft YaHei", sans-serif',
    });
    const sideSignL = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.58), new THREE.MeshBasicMaterial({ map: destTex }));
    sideSignL.rotation.y = -Math.PI / 2;
    sideSignL.position.set(-1.25, 1.15, 0);
    const sideSignR = sideSignL.clone();
    sideSignR.rotation.y = Math.PI / 2;
    sideSignR.position.x = 1.25;

    const headlightGlow = this.createHeadlightCone(-3.85, 4.4);

    const tireGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.36, 10);
    rimGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-1.18, -2.35], [1.18, -2.35], [-1.18, 2.25], [1.18, 2.25]]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.48, wz);
      wg.add(new THREE.Mesh(tireGeo, matDark), new THREE.Mesh(rimGeo, matRim));
      g.add(wg);
      wheels.push(wg);
    }

    g.add(lower, upper, roof, bumperF, bumperR, sideSignL, sideSignR, headlightGlow);

    return {
      kind: 'bus',
      name: '遂中送考大巴',
      group: g,
      pos: new THREE.Vector3(BUS_LOOP_WAYPOINTS[0][0], 0, BUS_LOOP_WAYPOINTS[0][1]),
      yaw: Math.PI / 2,
      speed: 0,
      velY: 0,
      pitch: 0,
      grounded: true,
      hp: 100,
      wheels,
      bodyWidth: 2.5,
      bodyLength: 7.6,
      riderVisible: false,
      riderSeatY: 0,
      camDist: 12.6,
      camHeight: 3.9,
      baseMaxSpeed: 19.5,
      accel: 13.5,
      turnScale: 0.72,
      canNitro: true,
      headlightGlow,
    };
  }

  private buildElectricScooter(): VehicleEntity {
    const g = new THREE.Group();
    const wheels: THREE.Object3D[] = [];
    const matShell = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.25 });
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    const matHead = new THREE.MeshStandardMaterial({ color: 0xfffce0, emissive: 0xfff3a8, emissiveIntensity: 1.3 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 1.3), matDark);
    deck.position.set(0, 0.34, 0.05);
    const bodyRear = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.82), matShell);
    bodyRear.position.set(0, 0.62, 0.36);
    bodyRear.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.68), matDark);
    seat.position.set(0, 0.88, 0.32);
    const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.85, 0.24), matWhite);
    frontShield.position.set(0, 0.74, -0.58);
    frontShield.rotation.x = 0.14;
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 8), matDark);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.18, -0.52);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), matHead);
    lamp.position.set(0, 1.06, -0.72);
    const headlightGlow = this.createHeadlightCone(-0.75, 2.2);

    const tireGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.16, 14);
    tireGeo.rotateZ(Math.PI / 2);
    for (const wz of [-0.66, 0.68]) {
      const w = new THREE.Mesh(tireGeo, matDark);
      w.position.set(0, 0.25, wz);
      g.add(w);
      wheels.push(w);
    }

    g.add(deck, bodyRear, seat, frontShield, handlebar, lamp, headlightGlow);

    return {
      kind: 'scooter',
      name: '校园小电驴',
      group: g,
      pos: new THREE.Vector3(51.5, 0, 15.5),
      yaw: Math.PI / 2,
      speed: 0,
      velY: 0,
      pitch: 0,
      grounded: true,
      hp: 100,
      wheels,
      bodyWidth: 0.75,
      bodyLength: 1.7,
      riderVisible: true,
      riderSeatY: 0.36,
      camDist: 6.0,
      camHeight: 2.1,
      baseMaxSpeed: 19,
      accel: 22,
      turnScale: 1.28,
      canNitro: true,
      headlightGlow,
    };
  }

  private buildBicycle(): VehicleEntity {
    const g = new THREE.Group();
    const wheels: THREE.Object3D[] = [];
    const matFrame = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.38, metalness: 0.45 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    const matBasket = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.4 });

    const wheelGeo = new THREE.TorusGeometry(0.35, 0.045, 8, 20);
    wheelGeo.rotateY(Math.PI / 2);
    for (const wz of [-0.62, 0.62]) {
      const w = new THREE.Mesh(wheelGeo, matDark);
      w.position.set(0, 0.38, wz);
      w.castShadow = true;
      g.add(w);
      wheels.push(w);
    }
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 8), matFrame);
    topTube.rotation.x = Math.PI / 2;
    topTube.position.set(0, 0.8, 0);
    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 8), matFrame);
    downTube.rotation.x = 0.85;
    downTube.position.set(0, 0.58, -0.15);
    const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.65, 8), matFrame);
    seatPost.position.set(0, 0.68, 0.25);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.34), matDark);
    saddle.position.set(0, 1.02, 0.28);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.82, 8), matFrame);
    fork.rotation.x = -0.2;
    fork.position.set(0, 0.72, -0.54);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 8), matDark);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.12, -0.48);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.26), matBasket);
    basket.position.set(0, 0.94, -0.7);
    g.add(topTube, downTube, seatPost, saddle, fork, bar, basket);

    return {
      kind: 'bike',
      name: '校园单车',
      group: g,
      pos: new THREE.Vector3(-5.0, 0, -12.6),
      yaw: -Math.PI * 0.38,
      speed: 0,
      velY: 0,
      pitch: 0,
      grounded: true,
      hp: 100,
      wheels,
      bodyWidth: 0.7,
      bodyLength: 1.6,
      riderVisible: true,
      riderSeatY: 0.35,
      camDist: 5.8,
      camHeight: 2.05,
      baseMaxSpeed: 12.5,
      accel: 16,
      turnScale: 1.22,
      canNitro: false,
    };
  }

  public setPaint(hex: number): void {
    this.carPaintMat.color.setHex(hex);
  }

  public setNeon(neonId: string): void {
    const opt = NEON_OPTIONS.find((n) => n.id === neonId) ?? NEON_OPTIONS[0];
    const sp = this.vehicles.sports;
    const active = opt.id !== 'none';
    if (sp.underglowMesh) sp.underglowMesh.visible = active;
    if (active) {
      this.neonMat.color.setHex(opt.hex);
      if (sp.underglowLight) {
        sp.underglowLight.color.setHex(opt.hex);
        sp.underglowLight.intensity = this.nightMode ? 12 : 5;
      }
    } else if (sp.underglowLight) {
      sp.underglowLight.intensity = 0;
    }
  }

  public setNightMode(isNightOrSunset: boolean): void {
    this.nightMode = isNightOrSunset;
    for (const v of Object.values(this.vehicles)) {
      if (v.headlightGlow) v.headlightGlow.visible = isNightOrSunset;
    }
    const sp = this.vehicles.sports;
    if (sp.underglowMesh?.visible && sp.underglowLight) {
      sp.underglowLight.intensity = isNightOrSunset ? 12 : 5;
    }
  }

  public repairActiveVehicle(): void {
    if (this.activeVehicle) this.activeVehicle.hp = 100;
  }

  public summonVehicleNear(kind: VehicleKind, playerPos: THREE.Vector3, playerYaw: number): VehicleEntity {
    const v = this.vehicles[kind];
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);
    const off = kind === 'bike' || kind === 'scooter' ? 0.5 : 3.4;
    v.pos.set(
      THREE.MathUtils.clamp(playerPos.x + rightX * off, CAMPUS_BOUNDS.minX + 6, CAMPUS_BOUNDS.maxX - 6),
      0.06,
      THREE.MathUtils.clamp(playerPos.z + rightZ * off, CAMPUS_BOUNDS.minZ + 6, CAMPUS_BOUNDS.maxZ - 6),
    );
    v.yaw = playerYaw;
    v.speed = 0;
    v.velY = 0;
    v.pitch = 0;
    v.hp = 100;
    v.group.position.copy(v.pos);
    v.group.rotation.set(0, v.yaw, 0);
    return v;
  }

  public findNearestVehicle(playerPos: THREE.Vector3, maxDist = 5.4): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of Object.values(this.vehicles)) {
      const d = Math.hypot(playerPos.x - v.pos.x, playerPos.z - v.pos.z);
      const reach = v.kind === 'bus' ? maxDist + 2.2 : maxDist;
      if (d < reach && d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private spawnSkidmark(pos: THREE.Vector3, yaw: number, halfWidth: number): void {
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const backX = Math.sin(yaw) * 1.1;
    const backZ = Math.cos(yaw) * 1.1;
    for (const side of [-1, 1]) {
      const m = this.skidmarks[this.skidIdx++ % this.skidmarks.length];
      m.position.set(
        pos.x + rightX * halfWidth * side + backX,
        0.046,
        pos.z + rightZ * halfWidth * side + backZ,
      );
      m.rotation.set(0, yaw, 0);
      m.visible = true;
    }
  }

  private spawnSmokePuff(pos: THREE.Vector3, colorHex = 0xe2e8f0, opacity = 0.5): void {
    if (this.smokes.length > 44) return;
    const mat = new THREE.SpriteMaterial({
      map: this.particleTex,
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(pos);
    sp.scale.setScalar(0.65);
    this.scene.add(sp);
    this.smokes.push({
      sprite: sp,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, 1.3 + Math.random() * 1.1, (Math.random() - 0.5) * 1.4),
      age: 0,
      maxAge: 0.65,
    });
  }

  /**
   * 每帧更新背景车流（环校 AI 送考大巴）、闪烁警灯、漂移白烟与靠近抢车浮标
   */
  public updateAmbient(dt: number, playerPos: THREE.Vector3, inFootMode: boolean, colliders: ColliderBox[]): void {
    const t = performance.now() * 0.001;

    // 1. Update drift & damage smoke particles
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.age += dt;
      const k = Math.min(1, s.age / s.maxAge);
      s.sprite.position.addScaledVector(s.vel, dt);
      s.sprite.scale.setScalar(0.65 + k * 2.1);
      (s.sprite.material as THREE.SpriteMaterial).opacity = (1 - k) * 0.52;
      if (k >= 1) {
        this.scene.remove(s.sprite);
        (s.sprite.material as THREE.Material).dispose();
        this.smokes.splice(i, 1);
      }
    }

    // 2. Flashing siren lightbar on Patrol Car when siren active or driven
    const pc = this.vehicles.patrol;
    if (pc.sirenRed && pc.sirenBlue) {
      const active = this.activeKind === 'patrol' && this.sirenActive;
      const flip = Math.sin(t * 18) > 0;
      pc.sirenRed.emissiveIntensity = active ? (flip ? 2.4 : 0.2) : 0.45;
      pc.sirenBlue.emissiveIntensity = active ? (!flip ? 2.4 : 0.2) : 0.45;
    }

    // 3. Autonomous AI School Bus cruising along BUS_LOOP_WAYPOINTS when not driven by player!
    const bus = this.vehicles.bus;
    if (this.activeKind !== 'bus') {
      const [wx, wz] = BUS_LOOP_WAYPOINTS[this.busWaypointIdx];
      const dx = wx - bus.pos.x;
      const dz = wz - bus.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.5) {
        this.busWaypointIdx = (this.busWaypointIdx + 1) % BUS_LOOP_WAYPOINTS.length;
      } else {
        const targetYaw = Math.atan2(-dx, -dz);
        const diff = Math.atan2(Math.sin(targetYaw - bus.yaw), Math.cos(targetYaw - bus.yaw));
        bus.yaw += THREE.MathUtils.clamp(diff, -1.5 * dt, 1.5 * dt);
        const distToPlayer = Math.hypot(playerPos.x - bus.pos.x, playerPos.z - bus.pos.z);
        // Yield politely when player stands right next to it (easy to hijack!)
        const cruiseSpd = distToPlayer < 6.5 ? 0 : 7.8;
        bus.speed = THREE.MathUtils.lerp(bus.speed, cruiseSpd, Math.min(1, dt * 4));
        const nx = bus.pos.x - Math.sin(bus.yaw) * bus.speed * dt;
        const nz = bus.pos.z - Math.cos(bus.yaw) * bus.speed * dt;
        if (!this.collidesRect(nx, nz, 1.5, colliders)) {
          bus.pos.x = nx;
          bus.pos.z = nz;
        }
        bus.group.position.copy(bus.pos);
        bus.group.rotation.set(0, bus.yaw, 0);
        for (const w of bus.wheels) w.rotation.x -= bus.speed * dt * 2.0;
      }
    }

    // 4. Nearest hijackable vehicle floating prompt in Foot Mode
    if (inFootMode) {
      const near = this.findNearestVehicle(playerPos, 5.2);
      if (near) {
        if (this.lastPromptKind !== near.kind) {
          this.lastPromptKind = near.kind;
          (this.promptSprite.material as THREE.SpriteMaterial).map = this.promptTextures[near.kind];
          (this.promptSprite.material as THREE.SpriteMaterial).needsUpdate = true;
        }
        this.promptSprite.position.set(near.pos.x, near.kind === 'bus' ? 3.8 : 2.3, near.pos.z);
        this.promptSprite.visible = true;
      } else {
        this.promptSprite.visible = false;
      }
    } else {
      this.promptSprite.visible = false;
    }

    // Turn off sports nitro flames when idle
    if (this.activeKind !== 'sports') {
      if (this.vehicles.sports.flameL) this.vehicles.sports.flameL.visible = false;
      if (this.vehicles.sports.flameR) this.vehicles.sports.flameR.visible = false;
    }
  }

  /**
   * 驾驶当前任意载具物理更新（含加速、氮气、漂移胎痕白烟、跳台飞跃与损伤烟雾）
   */
  public updateActiveDriving(
    dt: number,
    throttle: number,
    steer: number,
    nitro: boolean,
    drift: boolean,
    colliders: ColliderBox[],
    callbacks: {
      onRampJump: () => void;
      onDriftScreech: () => void;
    },
  ): { speedKmh: number; nitroActive: boolean; drifting: boolean } {
    const v = this.activeVehicle;
    if (!v) return { speedKmh: 0, nitroActive: false, drifting: false };

    this.rampBonusCooldown = Math.max(0, this.rampBonusCooldown - dt);
    this.skidTimer = Math.max(0, this.skidTimer - dt);
    this.smokeTimer = Math.max(0, this.smokeTimer - dt);

    const engineBonus = v.kind === 'sports' ? this.engineLevel * 3.8 : v.kind === 'patrol' ? this.engineLevel * 2.2 : 0;
    const maxBase = v.baseMaxSpeed + engineBonus;
    const nitroActive = v.canNitro && nitro && throttle > 0.1 && this.energy > 2;
    const maxSpeed = nitroActive ? maxBase * 1.42 : maxBase;

    if (nitroActive) {
      this.energy = Math.max(0, this.energy - 28 * dt);
    } else {
      this.energy = Math.min(100, this.energy + 15 * dt);
    }

    const accel = (nitroActive ? v.accel * 1.6 : v.accel) + (v.kind === 'sports' ? this.engineLevel * 2.4 : 0);
    if (throttle > 0.05) {
      v.speed = Math.min(maxSpeed, v.speed + accel * throttle * dt);
    } else if (throttle < -0.05) {
      v.speed = Math.max(-11, v.speed + 20 * throttle * dt);
    } else {
      v.speed *= Math.pow(0.18, dt);
      if (Math.abs(v.speed) < 0.15) v.speed = 0;
    }

    const isDrifting = drift && Math.abs(v.speed) > 7.5 && v.grounded && !v.riderVisible;
    if (isDrifting) {
      v.speed *= Math.pow(0.56, dt);
    }

    if (Math.abs(v.speed) > 0.35) {
      const dirSign = v.speed >= 0 ? 1 : -1;
      const turnRate = (isDrifting ? 2.95 : 2.15) * v.turnScale * Math.min(1, Math.abs(v.speed) / 6.5);
      v.yaw -= steer * turnRate * dirSign * dt;
    }

    const fwdX = -Math.sin(v.yaw);
    const fwdZ = -Math.cos(v.yaw);
    const pad = v.kind === 'bus' ? 1.85 : v.riderVisible ? 0.72 : 1.35;
    const nextX = THREE.MathUtils.clamp(v.pos.x + fwdX * v.speed * dt, CAMPUS_BOUNDS.minX + 3, CAMPUS_BOUNDS.maxX - 3);
    const nextZ = THREE.MathUtils.clamp(v.pos.z + fwdZ * v.speed * dt, CAMPUS_BOUNDS.minZ + 3, CAMPUS_BOUNDS.maxZ - 3);

    let crashed = false;
    if (!this.collidesRect(nextX, v.pos.z, pad, colliders)) {
      v.pos.x = nextX;
    } else {
      if (Math.abs(v.speed) > 12) crashed = true;
      v.speed *= -0.25;
    }
    if (!this.collidesRect(v.pos.x, nextZ, pad, colliders)) {
      v.pos.z = nextZ;
    } else {
      if (Math.abs(v.speed) > 12) crashed = true;
      v.speed *= -0.25;
    }
    if (crashed && !v.riderVisible) {
      v.hp = Math.max(15, v.hp - 12);
    }

    // Stunt Jump Ramps elevation & takeoff!
    let groundH = 0;
    let targetPitch = 0;
    for (const r of CAMPUS_RAMPS) {
      const dx = v.pos.x - r.x;
      const dz = v.pos.z - r.z;
      const cos = Math.cos(-r.rotY);
      const sin = Math.sin(-r.rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= r.width * 0.55 && Math.abs(lz) <= r.length * 0.52) {
        const progress = THREE.MathUtils.clamp((r.length * 0.5 - lz) / r.length, 0, 1);
        groundH = Math.max(groundH, progress * r.height);
        targetPitch = Math.atan2(r.height, r.length);
        if (progress > 0.76 && v.speed > 10.5 && v.velY < 4) {
          v.velY = Math.min(14.5, v.speed * 0.45);
          v.grounded = false;
          if (this.rampBonusCooldown <= 0) {
            this.rampBonusCooldown = 4.0;
            callbacks.onRampJump();
          }
        }
      }
    }

    v.velY -= 24 * dt;
    v.pos.y += v.velY * dt;
    if (v.pos.y <= groundH) {
      v.pos.y = groundH;
      v.velY = 0;
      v.grounded = true;
    } else {
      v.grounded = false;
      targetPitch = THREE.MathUtils.clamp(v.velY * 0.04, -0.25, 0.35);
    }

    v.pitch = THREE.MathUtils.lerp(v.pitch, targetPitch, Math.min(1, dt * 10));
    const leanZ = v.riderVisible ? -steer * Math.min(0.24, Math.abs(v.speed) * 0.02) : isDrifting ? steer * 0.09 : 0;
    v.group.position.copy(v.pos);
    v.group.rotation.set(v.pitch, v.yaw, leanZ, 'YXZ');

    for (const w of v.wheels) {
      w.rotation.x -= v.speed * dt * (v.kind === 'bus' ? 2.0 : 2.6);
    }

    // Drift skidmarks + tire smoke + screech!
    if (isDrifting) {
      if (this.skidTimer <= 0) {
        this.skidTimer = 0.055;
        this.spawnSkidmark(v.pos, v.yaw, v.bodyWidth * 0.42);
      }
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.09;
        const back = new THREE.Vector3(v.pos.x + Math.sin(v.yaw) * 1.4, 0.3, v.pos.z + Math.cos(v.yaw) * 1.4);
        this.spawnSmokePuff(back, 0xf1f5f9, 0.55);
        callbacks.onDriftScreech();
      }
    } else if (v.hp < 45 && this.smokeTimer <= 0) {
      // Damaged engine hood smoke (classic GTA detail!)
      this.smokeTimer = 0.16;
      const hood = new THREE.Vector3(v.pos.x - Math.sin(v.yaw) * 1.5, 1.0, v.pos.z - Math.cos(v.yaw) * 1.5);
      this.spawnSmokePuff(hood, 0x475569, 0.62);
    }

    // Sports car blue nitro flames
    if (v.flameL && v.flameR) {
      v.flameL.visible = nitroActive;
      v.flameR.visible = nitroActive;
      if (nitroActive) {
        const sc = 0.85 + Math.random() * 0.48;
        v.flameL.scale.set(1, 1, sc);
        v.flameR.scale.set(1, 1, sc);
      }
    }

    return { speedKmh: Math.round(Math.abs(v.speed) * 3.6), nitroActive, drifting: isDrifting };
  }

  private collidesRect(x: number, z: number, pad: number, colliders: ColliderBox[]): boolean {
    for (const c of colliders) {
      if (!c.active) continue;
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) {
        return true;
      }
    }
    return false;
  }
}
