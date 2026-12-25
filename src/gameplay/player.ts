import * as THREE from 'three';

/**
 * 第三人称校园主角 + 肩扛式火箭筒（精准还原参考视频背影造型：鸭舌帽、深色双肩包配橙扣、灰绿夹克、瞄具火箭筒）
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

  public weaponEquipped = true;
  private equipBlend = 1;
  private recoil = 0;
  private walkPhase = 0;

  constructor() {
    this.root.name = 'player-avatar';
    this.buildModel();
  }

  private buildModel(): void {
    const matSkin = new THREE.MeshStandardMaterial({ color: 0xf1c7a6, roughness: 0.72 });
    const matHair = new THREE.MeshStandardMaterial({ color: 0x1e1d20, roughness: 0.85 });
    const matCap = new THREE.MeshStandardMaterial({ color: 0x2f3640, roughness: 0.65 });
    const matJacket = new THREE.MeshStandardMaterial({ color: 0x5c747a, roughness: 0.76 });
    const matPants = new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 0.82 });
    const matShoe = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.7 });
    const matBag = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.78 });
    const matBagAccent = new THREE.MeshStandardMaterial({ color: 0xee7b2f, roughness: 0.55 });
    const matRpgTube = new THREE.MeshStandardMaterial({ color: 0x5b6a4f, roughness: 0.48, metalness: 0.35 });
    const matRpgDark = new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.42, metalness: 0.55 });
    const matRpgBand = new THREE.MeshStandardMaterial({ color: 0xd9c26a, roughness: 0.5 });
    const matScopeLens = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.6,
    });

    // Legs (hip at y = 0.88)
    for (const [legGroup, xOff] of [
      [this.leftLeg, -0.17],
      [this.rightLeg, 0.17],
    ] as const) {
      legGroup.position.set(xOff, 0.88, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.25), matPants);
      leg.position.y = -0.39;
      leg.castShadow = true;
      legGroup.add(leg);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.34), matShoe);
      shoe.position.set(0, -0.81, -0.04);
      shoe.castShadow = true;
      legGroup.add(shoe);

      this.root.add(legGroup);
    }

    // Upper body / torso group
    this.torsoGroup.position.set(0, 0.88, 0);
    this.root.add(this.torsoGroup);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.76, 0.34), matJacket);
    torso.position.y = 0.38;
    torso.castShadow = true;
    this.torsoGroup.add(torso);

    // Backpack with orange straps/buckles (exact match to reference video!)
    const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.22), matBag);
    packMain.position.set(0, 0.4, 0.25);
    packMain.castShadow = true;
    this.torsoGroup.add(packMain);

    const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.08), matBag);
    packPocket.position.set(0, 0.28, 0.38);
    this.torsoGroup.add(packPocket);

    const buckleL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.04), matBagAccent);
    buckleL.position.set(-0.14, 0.28, 0.42);
    const buckleR = buckleL.clone();
    buckleR.position.x = 0.14;
    this.torsoGroup.add(buckleL, buckleR);

    // Neck & Head
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 10), matSkin);
    neck.position.y = 0.8;
    this.torsoGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), matSkin);
    head.position.y = 1.03;
    head.castShadow = true;
    this.torsoGroup.add(head);

    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      matHair,
    );
    hairBack.position.set(0, 1.04, 0.02);
    this.torsoGroup.add(hairBack);

    // Baseball Cap (鸭舌帽)
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.255, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      matCap,
    );
    capDome.position.set(0, 1.09, 0);
    capDome.castShadow = true;
    this.torsoGroup.add(capDome);

    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.22), matCap);
    capBrim.position.set(0, 1.08, -0.22);
    capBrim.rotation.x = 0.08;
    this.torsoGroup.add(capBrim);

    // Arms
    this.leftArm.position.set(-0.4, 0.68, 0);
    const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.62, 0.2), matJacket);
    lArmMesh.position.y = -0.26;
    lArmMesh.castShadow = true;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), matSkin);
    lHand.position.y = -0.6;
    this.leftArm.add(lArmMesh, lHand);
    this.torsoGroup.add(this.leftArm);

    this.rightArm.position.set(0.4, 0.68, 0);
    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.62, 0.2), matJacket);
    rArmMesh.position.y = -0.26;
    rArmMesh.castShadow = true;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), matSkin);
    rHand.position.y = -0.6;
    this.rightArm.add(rArmMesh, rHand);
    this.torsoGroup.add(this.rightArm);

    // ===== Shoulder-Mounted RPG Rocket Launcher (Exact chunkiness & optic scope from video!) =====
    this.launcherPivot.position.set(0.42, 0.72, -0.05);
    this.torsoGroup.add(this.launcherPivot);
    this.launcherPivot.add(this.launcherMesh);

    // Main olive tube aligned along -Z (forward)
    const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 1.48, 16), matRpgTube);
    mainTube.rotation.x = Math.PI / 2;
    mainTube.position.set(0, 0, -0.15);
    mainTube.castShadow = true;
    this.launcherMesh.add(mainTube);

    // Flared black rear exhaust venturi (prominent circle seen from behind in reference video!)
    const rearRing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.24, 16), matRpgDark);
    rearRing.rotation.x = Math.PI / 2;
    rearRing.position.set(0, 0, 0.64);
    this.launcherMesh.add(rearRing);

    const rearHole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.135, 0.06, 14),
      new THREE.MeshBasicMaterial({ color: 0x050608 }),
    );
    rearHole.rotation.x = Math.PI / 2;
    rearHole.position.set(0, 0, 0.74);
    this.launcherMesh.add(rearHole);

    // Front muzzle flare & decorative tan bands
    const frontMuzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.22, 16), matRpgDark);
    frontMuzzle.rotation.x = Math.PI / 2;
    frontMuzzle.position.set(0, 0, -0.92);
    this.launcherMesh.add(frontMuzzle);

    for (const bz of [-0.52, 0.22]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.11, 16), matRpgBand);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0, bz);
      this.launcherMesh.add(band);
    }

    // Top tactical optic sight with cyan glowing lens
    const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.14), matRpgDark);
    scopeMount.position.set(0, 0.16, -0.35);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.26, 12), matRpgDark);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.25, -0.35);
    const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 12), matScopeLens);
    scopeLens.rotation.x = Math.PI / 2;
    scopeLens.position.set(0, 0.25, -0.47);
    this.launcherMesh.add(scopeMount, scopeTube, scopeLens);

    // Grip underneath
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.09), matRpgDark);
    grip.position.set(0, -0.18, -0.25);
    grip.rotation.x = 0.2;
    this.launcherMesh.add(grip);

    // Muzzle world anchor for spawning rockets
    this.muzzleAnchor.position.set(0, 0, -1.12);
    this.launcherMesh.add(this.muzzleAnchor);
  }

  public triggerRecoil(): void {
    this.recoil = 1.0;
  }

  public getMuzzleWorldPosition(target = new THREE.Vector3()): THREE.Vector3 {
    this.root.updateWorldMatrix(true, true);
    return this.muzzleAnchor.getWorldPosition(target);
  }

  public update(dt: number, speed: number, aimPitch: number, grounded: boolean): void {
    // Walk cycle
    if (speed > 0.2 && grounded) {
      this.walkPhase += dt * (4.5 + speed * 0.55);
      const swing = Math.sin(this.walkPhase) * Math.min(0.75, speed * 0.07);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.torsoGroup.position.y = 0.88 + Math.abs(Math.cos(this.walkPhase)) * 0.045;
    } else {
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.torsoGroup.position.y = THREE.MathUtils.lerp(this.torsoGroup.position.y, 0.88, 0.2);
    }

    // Smooth weapon equip / holster blend
    const targetEquip = this.weaponEquipped ? 1 : 0;
    this.equipBlend = THREE.MathUtils.lerp(this.equipBlend, targetEquip, Math.min(1, dt * 10));

    // Recoil recovery
    this.recoil = Math.max(0, this.recoil - dt * 5.5);

    // Equipped position (right shoulder pointing along pitch) vs Holstered on backpack
    const eqPos = new THREE.Vector3(0.4, 0.72, -0.02 + this.recoil * 0.24);
    const stPos = new THREE.Vector3(0.08, 0.45, 0.36);
    this.launcherPivot.position.lerpVectors(stPos, eqPos, this.equipBlend);

    const clampedPitch = THREE.MathUtils.clamp(aimPitch, -0.65, 0.85);
    this.launcherPivot.rotation.set(
      THREE.MathUtils.lerp(-0.95, clampedPitch + this.recoil * 0.14, this.equipBlend),
      THREE.MathUtils.lerp(0.15, 0, this.equipBlend),
      THREE.MathUtils.lerp(-0.55, 0, this.equipBlend),
    );

    // Arms pose: raised holding RPG when equipped, swinging naturally when holstered
    if (this.equipBlend > 0.5) {
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 1.35 + clampedPitch * 0.5, 0.25);
      this.rightArm.rotation.z = -0.1;
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, 1.15 + clampedPitch * 0.4, 0.25);
      this.leftArm.rotation.z = 0.42;
    } else {
      const armSwing = speed > 0.2 ? Math.sin(this.walkPhase) * 0.5 : 0;
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -armSwing, 0.2);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, 0, 0.2);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, armSwing, 0.2);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, 0, 0.2);
    }
  }
}
