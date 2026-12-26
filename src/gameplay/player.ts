import * as THREE from 'three';
import type { WeaponId } from '../types';

/**
 * 圆润高精细度第三人称校园主角 + 5 武器可视化切换（空手/火箭筒/集束筒/烟花加特林/电磁引力炮）
 */
export class PlayerAvatar {
  public readonly root = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly launcherPivot = new THREE.Group();
  private readonly launcherMesh = new THREE.Group();
  private readonly muzzleAnchor = new THREE.Object3D();
  private matRpgTube!: THREE.MeshStandardMaterial;
  private matRpgBand!: THREE.MeshStandardMaterial;
  private matScopeLens!: THREE.MeshStandardMaterial;

  public weaponId: WeaponId = 'fist';
  public weaponEquipped = false;
  private equipBlend = 0;
  private recoil = 0;
  private punchTimer = 0;
  private walkPhase = 0;

  constructor() {
    this.root.name = 'player-avatar';
    this.buildModel();
  }

  private buildModel(): void {
    const matSkin = new THREE.MeshStandardMaterial({ color: 0xf2c8a8, roughness: 0.68 });
    const matHair = new THREE.MeshStandardMaterial({ color: 0x201f24, roughness: 0.82 });
    const matCap = new THREE.MeshStandardMaterial({ color: 0x2b333e, roughness: 0.62 });
    const matJacket = new THREE.MeshStandardMaterial({ color: 0x4f6d75, roughness: 0.72 });
    const matJacketTrim = new THREE.MeshStandardMaterial({ color: 0x384d54, roughness: 0.78 });
    const matPants = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
    const matShoe = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.65 });
    const matSole = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 });
    const matBag = new THREE.MeshStandardMaterial({ color: 0x2d333b, roughness: 0.76 });
    const matBagPocket = new THREE.MeshStandardMaterial({ color: 0x3b434d, roughness: 0.78 });
    const matBagAccent = new THREE.MeshStandardMaterial({ color: 0xf0822d, roughness: 0.5 });
    const matRpgTube = new THREE.MeshStandardMaterial({ color: 0x56694a, roughness: 0.44, metalness: 0.38 });
    const matRpgDark = new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.38, metalness: 0.6 });
    const matRpgBand = new THREE.MeshStandardMaterial({ color: 0xe3ca68, roughness: 0.48 });
    const matScopeLens = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.5,
      roughness: 0.12,
      metalness: 0.65,
    });
    this.matRpgTube = matRpgTube;
    this.matRpgBand = matRpgBand;
    this.matScopeLens = matScopeLens;

    // Smooth capsule legs (hip at y = 0.88)
    for (const [legGroup, xOff] of [
      [this.leftLeg, -0.155],
      [this.rightLeg, 0.155],
    ] as const) {
      legGroup.position.set(xOff, 0.88, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.56, 6, 12), matPants);
      thigh.position.y = -0.37;
      thigh.castShadow = true;
      legGroup.add(thigh);

      // Sneaker with white sole
      const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 5, 10), matShoe);
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, -0.8, -0.05);
      shoe.castShadow = true;
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.3), matSole);
      sole.position.set(0, -0.86, -0.05);
      legGroup.add(shoe, sole);

      this.root.add(legGroup);
    }

    // Upper body group
    this.torsoGroup.position.set(0, 0.88, 0);
    this.root.add(this.torsoGroup);

    // Sculpted rounded jacket torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.36, 8, 14), matJacket);
    torso.scale.set(1.18, 1.0, 0.72);
    torso.position.y = 0.39;
    torso.castShadow = true;
    this.torsoGroup.add(torso);

    // Collar & waist hem detail
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.1, 14), matJacketTrim);
    collar.position.y = 0.74;
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.24, 0.08, 14), matJacketTrim);
    hem.scale.set(1.14, 1, 0.72);
    hem.position.y = 0.06;
    this.torsoGroup.add(collar, hem);

    // Detailed Rounded Student Backpack with straps & orange buckles
    const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.2), matBag);
    packMain.position.set(0, 0.41, 0.23);
    packMain.castShadow = true;
    const packTop = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 10), matBag);
    packTop.rotation.z = Math.PI / 2;
    packTop.position.set(0, 0.65, 0.23);
    const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.07), matBagPocket);
    packPocket.position.set(0, 0.28, 0.35);
    const buckleL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.03), matBagAccent);
    buckleL.position.set(-0.12, 0.28, 0.39);
    const buckleR = buckleL.clone();
    buckleR.position.x = 0.12;
    // Shoulder straps
    for (const sx of [-0.18, 0.18]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 12, Math.PI), matBag);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(sx, 0.56, 0.04);
      this.torsoGroup.add(strap);
    }
    this.torsoGroup.add(packMain, packTop, packPocket, buckleL, buckleR);

    // Neck, smooth head, hair, and baseball cap
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.11, 12), matSkin);
    neck.position.y = 0.8;
    this.torsoGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), matSkin);
    head.scale.set(0.95, 1.04, 0.98);
    head.position.y = 1.02;
    head.castShadow = true;
    this.torsoGroup.add(head);

    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.222, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      matHair,
    );
    hairBack.position.set(0, 1.03, 0.02);
    this.torsoGroup.add(hairBack);

    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      matCap,
    );
    capDome.position.set(0, 1.07, 0);
    capDome.castShadow = true;
    const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.03, 14, 1, false, Math.PI * 0.68, Math.PI * 0.64), matCap);
    capBrim.position.set(0, 1.06, -0.14);
    this.torsoGroup.add(capDome, capBrim);

    // Smooth capsule arms
    this.leftArm.position.set(-0.34, 0.66, 0);
    const lArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.44, 6, 10), matJacket);
    lArmMesh.position.y = -0.25;
    lArmMesh.castShadow = true;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), matSkin);
    lHand.position.y = -0.55;
    this.leftArm.add(lArmMesh, lHand);
    this.torsoGroup.add(this.leftArm);

    this.rightArm.position.set(0.34, 0.66, 0);
    const rArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.44, 6, 10), matJacket);
    rArmMesh.position.y = -0.25;
    rArmMesh.castShadow = true;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), matSkin);
    rHand.position.y = -0.55;
    this.rightArm.add(rArmMesh, rHand);
    this.torsoGroup.add(this.rightArm);

    // ===== Shoulder-Mounted RPG Rocket Launcher =====
    this.launcherPivot.position.set(0.38, 0.72, -0.05);
    this.torsoGroup.add(this.launcherPivot);
    this.launcherPivot.add(this.launcherMesh);

    const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 1.48, 18), matRpgTube);
    mainTube.rotation.x = Math.PI / 2;
    mainTube.position.set(0, 0, -0.15);
    mainTube.castShadow = true;
    this.launcherMesh.add(mainTube);

    const rearRing = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.135, 0.24, 18), matRpgDark);
    rearRing.rotation.x = Math.PI / 2;
    rearRing.position.set(0, 0, 0.64);
    this.launcherMesh.add(rearRing);

    const rearHole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16),
      new THREE.MeshBasicMaterial({ color: 0x050608 }),
    );
    rearHole.rotation.x = Math.PI / 2;
    rearHole.position.set(0, 0, 0.74);
    this.launcherMesh.add(rearHole);

    const frontMuzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.135, 0.22, 18), matRpgDark);
    frontMuzzle.rotation.x = Math.PI / 2;
    frontMuzzle.position.set(0, 0, -0.92);
    this.launcherMesh.add(frontMuzzle);

    for (const bz of [-0.52, 0.22]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.1, 18), matRpgBand);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0, bz);
      this.launcherMesh.add(band);
    }

    const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.14), matRpgDark);
    scopeMount.position.set(0, 0.155, -0.35);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.26, 14), matRpgDark);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.245, -0.35);
    const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 14), matScopeLens);
    scopeLens.rotation.x = Math.PI / 2;
    scopeLens.position.set(0, 0.245, -0.47);
    this.launcherMesh.add(scopeMount, scopeTube, scopeLens);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.21, 0.085), matRpgDark);
    grip.position.set(0, -0.175, -0.25);
    grip.rotation.x = 0.2;
    this.launcherMesh.add(grip);

    this.muzzleAnchor.position.set(0, 0, -1.14);
    this.launcherMesh.add(this.muzzleAnchor);
  }

  public setWeapon(id: WeaponId): void {
    this.weaponId = id;
    this.weaponEquipped = id !== 'fist';
    if (id === 'rpg') {
      this.matRpgTube.color.setHex(0x56694a);
      this.matRpgBand.color.setHex(0xe3ca68);
      this.matRpgBand.emissive.setHex(0x000000);
      this.matScopeLens.emissive.setHex(0x0ea5e9);
    } else if (id === 'cluster') {
      this.matRpgTube.color.setHex(0x991b1b);
      this.matRpgBand.color.setHex(0xf97316);
      this.matRpgBand.emissive.setHex(0x7c2d12);
      this.matScopeLens.emissive.setHex(0xf59e0b);
    } else if (id === 'firework') {
      this.matRpgTube.color.setHex(0xd92d27);
      this.matRpgBand.color.setHex(0xfacc15);
      this.matRpgBand.emissive.setHex(0xca8a04);
      this.matScopeLens.emissive.setHex(0xec4899);
    } else if (id === 'railgun') {
      this.matRpgTube.color.setHex(0x1e293b);
      this.matRpgBand.color.setHex(0x22d3ee);
      this.matRpgBand.emissive.setHex(0x06b6d4);
      this.matScopeLens.emissive.setHex(0x00f0ff);
    }
  }

  public forceHolster(): void {
    this.weaponId = 'fist';
    this.weaponEquipped = false;
    this.equipBlend = 0;
    this.launcherMesh.visible = false;
  }

  public triggerPunch(): void {
    this.punchTimer = 0.28;
  }

  public triggerRecoil(): void {
    this.recoil = 1.0;
  }

  public getMuzzleWorldPosition(target = new THREE.Vector3()): THREE.Vector3 {
    this.root.updateWorldMatrix(true, true);
    return this.muzzleAnchor.getWorldPosition(target);
  }

  public update(dt: number, speed: number, aimPitch: number, grounded: boolean): void {
    if (speed > 0.2 && grounded) {
      this.walkPhase += dt * (4.6 + speed * 0.55);
      const swing = Math.sin(this.walkPhase) * Math.min(0.72, speed * 0.065);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.torsoGroup.position.y = 0.88 + Math.abs(Math.cos(this.walkPhase)) * 0.04;
    } else if (this.punchTimer > 0) {
      const p = Math.sin((this.punchTimer / 0.28) * Math.PI);
      this.rightArm.rotation.x = 1.65 * p;
      this.rightArm.rotation.z = -0.15;
      this.leftArm.rotation.x = -0.35 * p;
    } else {
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.torsoGroup.position.y = THREE.MathUtils.lerp(this.torsoGroup.position.y, 0.88, 0.2);
    }

    const targetEquip = this.weaponEquipped ? 1 : 0;
    this.equipBlend = THREE.MathUtils.lerp(this.equipBlend, targetEquip, Math.min(1, dt * 11));
    this.recoil = Math.max(0, this.recoil - dt * 5.5);
    this.punchTimer = Math.max(0, this.punchTimer - dt);

    // Hide launcher neatly when holstered in explore mode, or show stowed diagonally on back
    this.launcherMesh.visible = this.equipBlend > 0.03;
    const eqPos = new THREE.Vector3(0.36, 0.72, -0.02 + this.recoil * 0.24);
    const stPos = new THREE.Vector3(0.06, 0.44, 0.34);
    this.launcherPivot.position.lerpVectors(stPos, eqPos, this.equipBlend);

    const clampedPitch = THREE.MathUtils.clamp(aimPitch, -0.65, 0.85);
    this.launcherPivot.rotation.set(
      THREE.MathUtils.lerp(-0.95, clampedPitch + this.recoil * 0.14, this.equipBlend),
      THREE.MathUtils.lerp(0.15, 0, this.equipBlend),
      THREE.MathUtils.lerp(-0.55, 0, this.equipBlend),
    );

    if (this.equipBlend > 0.5) {
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 1.35 + clampedPitch * 0.5, 0.25);
      this.rightArm.rotation.z = -0.1;
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, 1.15 + clampedPitch * 0.4, 0.25);
      this.leftArm.rotation.z = 0.4;
    } else if (this.punchTimer > 0) {
      const p = Math.sin((this.punchTimer / 0.28) * Math.PI);
      this.rightArm.rotation.x = 1.65 * p;
      this.rightArm.rotation.z = -0.15;
      this.leftArm.rotation.x = -0.35 * p;
    } else {
      const armSwing = speed > 0.2 ? Math.sin(this.walkPhase) * 0.48 : 0;
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -armSwing, 0.22);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, -0.06, 0.22);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, armSwing, 0.22);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, 0.06, 0.22);
    }
  }
}
