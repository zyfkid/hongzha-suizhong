import * as THREE from 'three';
import type { ColliderBox } from '../types';
import { makeSignTexture } from '../engine/textures';
import { CAMPUS_BOUNDS, CAMPUS_RAMPS, CAR_PAINTS } from '../world/campusData';

/**
 * 校园载具系统：遂中超跑「泉江 GT」（赣D·SC1938，支持氮气加速、漂移、跳台飞跃与6色车漆改装）+ 校园单车
 */
export class VehicleSystem {
  private readonly scene: THREE.Scene;

  // Sports Car ("泉江 GT")
  public readonly carGroup = new THREE.Group();
  public readonly carPos = new THREE.Vector3(-4.5, 0, 5.2);
  public carYaw = -Math.PI * 0.65;
  public carSpeed = 0; // m/s
  public carVelY = 0;
  public carGrounded = true;
  private carPitch = 0;
  private readonly carWheels: THREE.Object3D[] = [];
  private readonly carFlameL: THREE.Mesh;
  private readonly carFlameR: THREE.Mesh;
  private readonly carPaintMat: THREE.MeshStandardMaterial;
  private readonly carPromptSprite: THREE.Sprite;
  private rampBonusCooldown = 0;

  // Shared Campus Bicycle ("校园单车")
  public readonly bikeGroup = new THREE.Group();
  public readonly bikePos = new THREE.Vector3(-5.0, 0, -12.6);
  public bikeYaw = -Math.PI * 0.38;
  public bikeSpeed = 0;
  private readonly bikeWheels: THREE.Object3D[] = [];

  // Shared Nitro / Stamina Energy (0..100)
  public energy = 100;
  public engineLevel = 0; // 0..3

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.carPaintMat = new THREE.MeshStandardMaterial({
      color: CAR_PAINTS[0].hex,
      roughness: 0.24,
      metalness: 0.55,
    });

    const { flameL, flameR, prompt } = this.buildSportsCar();
    this.carFlameL = flameL;
    this.carFlameR = flameR;
    this.carPromptSprite = prompt;

    this.carGroup.position.copy(this.carPos);
    this.carGroup.rotation.y = this.carYaw;
    this.scene.add(this.carGroup);

    this.buildBicycle();
    this.bikeGroup.position.copy(this.bikePos);
    this.bikeGroup.rotation.y = this.bikeYaw;
    this.scene.add(this.bikeGroup);
  }

  private buildSportsCar(): { flameL: THREE.Mesh; flameR: THREE.Mesh; prompt: THREE.Sprite } {
    const g = this.carGroup;
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.55, metalness: 0.4 });
    const matGlass = new THREE.MeshStandardMaterial({
      color: 0x1e3547,
      roughness: 0.1,
      metalness: 0.72,
    });
    const matRim = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, metalness: 0.8, roughness: 0.25 });
    const matHeadlight = new THREE.MeshStandardMaterial({
      color: 0xfffce0,
      emissive: 0xfff5b0,
      emissiveIntensity: 1.4,
    });
    const matTaillight = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
    });

    // Lower chassis & sculpted coupe body (forward is -Z)
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.48, 4.3), this.carPaintMat);
    lower.position.y = 0.52;
    lower.castShadow = true;
    g.add(lower);

    // Aerodynamic nose hood sloping down toward -Z
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.24, 1.5), this.carPaintMat);
    hood.position.set(0, 0.76, -1.25);
    hood.rotation.x = 0.08;
    hood.castShadow = true;
    g.add(hood);

    // Sleek greenhouse cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 1.95), matGlass);
    cabin.position.set(0, 1.02, 0.15);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 1.55), this.carPaintMat);
    roof.position.set(0, 1.32, 0.2);
    g.add(cabin, roof);

    // Rear GT Wing Spoiler
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.08, 0.36), matDark);
    wingBlade.position.set(0, 1.18, 1.92);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.2), matDark);
    strutL.position.set(-0.66, 0.96, 1.92);
    const strutR = strutL.clone();
    strutR.position.x = 0.66;
    g.add(wingBlade, strutL, strutR);

    // Headlights & Taillights
    for (const sx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.1), matHeadlight);
      hl.position.set(sx, 0.62, -2.14);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.1), matTaillight);
      tl.position.set(sx, 0.68, 2.14);
      g.add(hl, tl);

      // Dual chrome exhaust tips
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 10), matRim);
      ex.rotation.x = Math.PI / 2;
      ex.position.set(sx * 0.7, 0.36, 2.18);
      g.add(ex);
    }

    // Authentic Ji'an Suichuan License Plate "赣D·SC1938"!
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
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.2),
      new THREE.MeshBasicMaterial({ map: plateTex }),
    );
    plate.position.set(0, 0.44, 2.17);
    g.add(plate);

    // Nitro Exhaust Blue Flames
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    });
    const flameGeo = new THREE.ConeGeometry(0.11, 0.85, 8);
    flameGeo.rotateX(Math.PI / 2);
    const flameL = new THREE.Mesh(flameGeo, flameMat);
    flameL.position.set(-0.46, 0.36, 2.65);
    flameL.visible = false;
    const flameR = flameL.clone();
    flameR.position.x = 0.46;
    g.add(flameL, flameR);

    // 4 Rotating Wheels with Tires & Metallic Rims
    const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12);
    rimGeo.rotateZ(Math.PI / 2);

    for (const [wx, wz] of [
      [-0.96, -1.32], [0.96, -1.32],
      [-0.96, 1.32], [0.96, 1.32],
    ]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.36, wz);
      const tire = new THREE.Mesh(tireGeo, matDark);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, matRim);
      wg.add(tire, rim);
      g.add(wg);
      this.carWheels.push(wg);
    }

    // Floating Context Prompt Sprite "F 驾驶 · 泉江GT"
    const promptTex = makeSignTexture({
      lines: ['F 驾驶 · 泉江 GT'],
      width: 320,
      height: 76,
      bg: 'rgba(15, 23, 42, 0.9)',
      color: '#fde047',
      borderColor: '#f59e0b',
      fontSize: 32,
      fontFamily: '"Microsoft YaHei", sans-serif',
    });
    const prompt = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: promptTex, transparent: true, depthWrite: false }),
    );
    prompt.position.set(0, 2.25, 0);
    prompt.scale.set(2.4, 0.58, 1);
    prompt.visible = false;
    g.add(prompt);

    return { flameL, flameR, prompt };
  }

  private buildBicycle(): void {
    const g = this.bikeGroup;
    const matFrame = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.38, metalness: 0.45 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    const matBasket = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.4 });

    // Wheels
    const wheelGeo = new THREE.TorusGeometry(0.35, 0.045, 8, 20);
    wheelGeo.rotateY(Math.PI / 2);
    for (const wz of [-0.62, 0.62]) {
      const w = new THREE.Mesh(wheelGeo, matDark);
      w.position.set(0, 0.38, wz);
      w.castShadow = true;
      g.add(w);
      this.bikeWheels.push(w);
    }

    // Frame diamond & handlebars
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
  }

  public setPaint(hex: number): void {
    this.carPaintMat.color.setHex(hex);
  }

  public summonCarNear(playerPos: THREE.Vector3, playerYaw: number): void {
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);
    this.carPos.set(
      THREE.MathUtils.clamp(playerPos.x + rightX * 3.4, CAMPUS_BOUNDS.minX + 5, CAMPUS_BOUNDS.maxX - 5),
      0.1,
      THREE.MathUtils.clamp(playerPos.z + rightZ * 3.4, CAMPUS_BOUNDS.minZ + 5, CAMPUS_BOUNDS.maxZ - 5),
    );
    this.carYaw = playerYaw;
    this.carSpeed = 0;
    this.carVelY = 0;
    this.carPitch = 0;
    this.carGroup.position.copy(this.carPos);
    this.carGroup.rotation.set(0, this.carYaw, 0);
  }

  public summonBikeAt(playerPos: THREE.Vector3, playerYaw: number): void {
    this.bikePos.set(playerPos.x, 0, playerPos.z);
    this.bikeYaw = playerYaw;
    this.bikeSpeed = 0;
    this.bikeGroup.position.copy(this.bikePos);
    this.bikeGroup.rotation.y = this.bikeYaw;
  }

  public isNearCar(playerPos: THREE.Vector3): boolean {
    return playerPos.distanceTo(this.carPos) < 4.8;
  }

  public updateIdlePrompt(playerPos: THREE.Vector3, inFootMode: boolean): void {
    this.carPromptSprite.visible = inFootMode && this.isNearCar(playerPos);
    this.carFlameL.visible = false;
    this.carFlameR.visible = false;
  }

  /**
   * 驾驶「泉江 GT」超跑物理更新（含氮气、漂移、跳台飞跃、碰撞与能量恢复）
   */
  public updateCarDriving(
    dt: number,
    throttle: number,
    steer: number,
    nitro: boolean,
    drift: boolean,
    colliders: ColliderBox[],
    onRampJump: () => void,
  ): { speedKmh: number; nitroActive: boolean } {
    this.rampBonusCooldown = Math.max(0, this.rampBonusCooldown - dt);
    const maxBase = 24 + this.engineLevel * 3.8; // ~86..128 km/h
    const nitroActive = nitro && throttle > 0.1 && this.energy > 2;
    const maxSpeed = nitroActive ? maxBase * 1.42 : maxBase;

    if (nitroActive) {
      this.energy = Math.max(0, this.energy - 30 * dt);
    } else {
      this.energy = Math.min(100, this.energy + 14 * dt);
    }

    const accel = (nitroActive ? 34 : 20) + this.engineLevel * 2.5;
    if (throttle > 0.05) {
      this.carSpeed = Math.min(maxSpeed, this.carSpeed + accel * throttle * dt);
    } else if (throttle < -0.05) {
      this.carSpeed = Math.max(-12, this.carSpeed + 22 * throttle * dt);
    } else {
      // Natural coasting drag
      this.carSpeed *= Math.pow(0.18, dt);
      if (Math.abs(this.carSpeed) < 0.15) this.carSpeed = 0;
    }

    if (drift && Math.abs(this.carSpeed) > 5) {
      this.carSpeed *= Math.pow(0.55, dt);
    }

    // Steering scales smoothly with movement direction
    if (Math.abs(this.carSpeed) > 0.35) {
      const dirSign = this.carSpeed >= 0 ? 1 : -1;
      const turnRate = (drift ? 2.85 : 2.1) * Math.min(1, Math.abs(this.carSpeed) / 7);
      this.carYaw -= steer * turnRate * dirSign * dt;
    }

    const fwdX = -Math.sin(this.carYaw);
    const fwdZ = -Math.cos(this.carYaw);
    const nextX = THREE.MathUtils.clamp(
      this.carPos.x + fwdX * this.carSpeed * dt,
      CAMPUS_BOUNDS.minX + 3,
      CAMPUS_BOUNDS.maxX - 3,
    );
    const nextZ = THREE.MathUtils.clamp(
      this.carPos.z + fwdZ * this.carSpeed * dt,
      CAMPUS_BOUNDS.minZ + 3,
      CAMPUS_BOUNDS.maxZ - 3,
    );

    if (!this.collidesRect(nextX, this.carPos.z, 1.35, colliders)) {
      this.carPos.x = nextX;
    } else {
      this.carSpeed *= -0.25;
    }
    if (!this.collidesRect(this.carPos.x, nextZ, 1.35, colliders)) {
      this.carPos.z = nextZ;
    } else {
      this.carSpeed *= -0.25;
    }

    // Check Stunt Jump Ramps elevation & takeoff!
    let groundH = 0;
    let targetPitch = 0;
    for (const r of CAMPUS_RAMPS) {
      const dx = this.carPos.x - r.x;
      const dz = this.carPos.z - r.z;
      const cos = Math.cos(-r.rotY);
      const sin = Math.sin(-r.rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= r.width * 0.55 && Math.abs(lz) <= r.length * 0.52) {
        const progress = THREE.MathUtils.clamp((r.length * 0.5 - lz) / r.length, 0, 1);
        groundH = Math.max(groundH, progress * r.height);
        targetPitch = Math.atan2(r.height, r.length);
        // Launch airborne near the top lip when going fast!
        if (progress > 0.78 && this.carSpeed > 11 && this.carVelY < 4) {
          this.carVelY = Math.min(14, this.carSpeed * 0.44);
          this.carGrounded = false;
          if (this.rampBonusCooldown <= 0) {
            this.rampBonusCooldown = 4.0;
            onRampJump();
          }
        }
      }
    }

    // Gravity & landing
    this.carVelY -= 24 * dt;
    this.carPos.y += this.carVelY * dt;
    if (this.carPos.y <= groundH) {
      this.carPos.y = groundH;
      this.carVelY = 0;
      this.carGrounded = true;
    } else {
      this.carGrounded = false;
      targetPitch = THREE.MathUtils.clamp(this.carVelY * 0.04, -0.25, 0.35);
    }

    this.carPitch = THREE.MathUtils.lerp(this.carPitch, targetPitch, Math.min(1, dt * 10));
    this.carGroup.position.copy(this.carPos);
    this.carGroup.rotation.set(this.carPitch, this.carYaw, drift ? steer * 0.08 : 0, 'YXZ');

    for (const w of this.carWheels) {
      w.rotation.x -= this.carSpeed * dt * 2.5;
    }

    this.carFlameL.visible = nitroActive;
    this.carFlameR.visible = nitroActive;
    if (nitroActive) {
      const fScale = 0.85 + Math.random() * 0.45;
      this.carFlameL.scale.set(1, 1, fScale);
      this.carFlameR.scale.set(1, 1, fScale);
    }
    this.carPromptSprite.visible = false;

    return { speedKmh: Math.round(Math.abs(this.carSpeed) * 3.6), nitroActive };
  }

  /**
   * 校园单车骑行更新
   */
  public updateBikeRiding(
    dt: number,
    throttle: number,
    steer: number,
    sprint: boolean,
    brake: boolean,
    colliders: ColliderBox[],
  ): { speedKmh: number } {
    const sprintActive = sprint && throttle > 0.1 && this.energy > 2;
    if (sprintActive) this.energy = Math.max(0, this.energy - 18 * dt);
    else this.energy = Math.min(100, this.energy + 18 * dt);

    const maxSpd = sprintActive ? 17.5 : 11.5;
    if (brake) {
      this.bikeSpeed *= Math.pow(0.05, dt);
    } else if (throttle > 0.05) {
      this.bikeSpeed = Math.min(maxSpd, this.bikeSpeed + 16 * throttle * dt);
    } else if (throttle < -0.05) {
      this.bikeSpeed = Math.max(-5, this.bikeSpeed + 12 * throttle * dt);
    } else {
      this.bikeSpeed *= Math.pow(0.22, dt);
    }

    if (Math.abs(this.bikeSpeed) > 0.25) {
      this.bikeYaw -= steer * 2.45 * (this.bikeSpeed >= 0 ? 1 : -1) * dt;
    }

    const fwdX = -Math.sin(this.bikeYaw);
    const fwdZ = -Math.cos(this.bikeYaw);
    const nextX = THREE.MathUtils.clamp(
      this.bikePos.x + fwdX * this.bikeSpeed * dt,
      CAMPUS_BOUNDS.minX + 2,
      CAMPUS_BOUNDS.maxX - 2,
    );
    const nextZ = THREE.MathUtils.clamp(
      this.bikePos.z + fwdZ * this.bikeSpeed * dt,
      CAMPUS_BOUNDS.minZ + 2,
      CAMPUS_BOUNDS.maxZ - 2,
    );
    if (!this.collidesRect(nextX, this.bikePos.z, 0.75, colliders)) this.bikePos.x = nextX;
    if (!this.collidesRect(this.bikePos.x, nextZ, 0.75, colliders)) this.bikePos.z = nextZ;

    this.bikeGroup.position.copy(this.bikePos);
    this.bikeGroup.rotation.set(0, this.bikeYaw, -steer * Math.min(0.22, Math.abs(this.bikeSpeed) * 0.018), 'YXZ');
    for (const w of this.bikeWheels) {
      w.rotation.x -= this.bikeSpeed * dt * 2.8;
    }
    return { speedKmh: Math.round(Math.abs(this.bikeSpeed) * 3.6) };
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
