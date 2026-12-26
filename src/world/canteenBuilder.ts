import * as THREE from 'three';
import { makeCanteenFloorTexture, makeSignTexture } from '../engine/textures';

export interface CanteenInterior {
  group: THREE.Group;
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  counterPos: THREE.Vector3;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  fans: THREE.Object3D[];
}

/**
 * 可步入式 3D 室内场景：《学生大食堂 · 干饭大厅》
 * 位于 (60, -60, 0)，含三大遂川特色打饭窗口、不锈钢保温台、餐桌长椅、吊扇与互动点餐台（买板鸭饭回满血+消1星！）
 */
export function buildCanteenInterior(scene: THREE.Scene): CanteenInterior {
  const originX = 60;
  const originY = -60;
  const g = new THREE.Group();
  g.name = 'suichuan-canteen-interior';
  g.position.set(originX, originY, 0);
  g.visible = false;
  scene.add(g);

  const W = 18.0;
  const D = 16.0;
  const H = 4.6;

  const matFloor = new THREE.MeshStandardMaterial({
    map: makeCanteenFloorTexture(7, 6),
    roughness: 0.65,
  });
  const matWall = new THREE.MeshStandardMaterial({ color: 0xf4faf9, roughness: 0.86 });
  const matMintDado = new THREE.MeshStandardMaterial({ color: 0x6ec3c5, roughness: 0.78 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.28 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
  const matTableTop = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
  const matStoolRed = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
  const matStoolBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 });
  const matGlass = new THREE.MeshBasicMaterial({ color: 0xc5e8fa });
  const matLamp = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffbeb,
    emissiveIntensity: 1.5,
  });

  const addBox = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  // Floor & Ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matWall);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  g.add(ceiling);

  // 4 Walls + Mint Dado
  addBox(W, H, 0.28, matWall, 0, H / 2, -D / 2);
  addBox(W, H, 0.28, matWall, 0, H / 2, D / 2);
  addBox(0.28, H, D, matWall, -W / 2, H / 2, 0);
  addBox(0.28, H, D, matWall, W / 2, H / 2, 0);
  addBox(W - 0.1, 1.3, 0.3, matMintDado, 0, 0.65, D / 2 - 0.04);
  addBox(0.3, 1.3, D - 0.1, matMintDado, -W / 2 + 0.04, 0.65, 0);
  addBox(0.3, 1.3, D - 0.1, matMintDado, W / 2 - 0.04, 0.65, 0);

  // Large Bright Windows on Left & Right Walls
  for (const side of [-1, 1]) {
    for (const wz of [-3.5, 1.5, 5.2]) {
      addBox(0.32, 2.1, 3.2, matGlass, side * (W / 2 - 0.04), 2.55, wz);
      addBox(0.36, 0.1, 3.3, matDark, side * (W / 2 - 0.06), 2.55, wz);
    }
  }

  // Exit Sign above Rear Double Doors (+Z)
  addBox(3.4, 2.5, 0.34, matSteel, 0, 1.25, D / 2 - 0.08);
  addBox(2.8, 2.1, 0.38, matGlass, 0, 1.3, D / 2 - 0.1);
  const exitTex = makeSignTexture({
    lines: ['学生大食堂出口 · 按 L 回到校园'],
    width: 512,
    height: 84,
    bg: '#0f766e',
    color: '#fef08a',
    fontSize: 32,
  });
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.7), new THREE.MeshBasicMaterial({ map: exitTex }));
  exitSign.rotation.y = Math.PI;
  exitSign.position.set(0, 3.1, D / 2 - 0.18);
  g.add(exitSign);

  // ===== Front Serving Windows & Stainless Steel Counter (-Z) =====
  addBox(W - 0.4, 1.05, 1.4, matSteel, 0, 0.525, -D / 2 + 1.15);
  addBox(W - 0.4, 0.08, 1.55, matSteel, 0, 1.06, -D / 2 + 1.2);
  // Glass sneeze guard
  addBox(W - 1.2, 0.55, 0.06, matGlass, 0, 1.36, -D / 2 + 1.82);

  // Warm stainless food trays on counter
  const dishColors = [0xb45309, 0x16a34a, 0xdc2626, 0xeab308, 0xf97316, 0x78350f];
  for (let i = 0; i < 12; i++) {
    const dx = -6.6 + i * 1.2;
    addBox(0.85, 0.12, 0.65, matSteel, dx, 1.12, -D / 2 + 1.15);
    addBox(0.72, 0.08, 0.52, new THREE.MeshStandardMaterial({ color: dishColors[i % dishColors.length], roughness: 0.6 }), dx, 1.18, -D / 2 + 1.15);
  }

  // 3 Illuminated Suichuan Menu Window Signs
  const windows: Array<{ x: number; title: string; sub: string; bg: string }> = [
    { x: -5.4, title: '1号窗口 · 遂川板鸭饭', sub: '香酥招牌 ¥12 · 回满血', bg: '#b91c1c' },
    { x: 0, title: '2号窗口 · 烫皮肉丝粉', sub: '老家早餐 ¥8 · 满氮气', bg: '#0369a1' },
    { x: 5.4, title: '3号窗口 · 紫菜蛋花汤', sub: '免费续碗 · 消1星通缉', bg: '#15803d' },
  ];
  for (const w of windows) {
    const tex = makeSignTexture({
      lines: [w.title, w.sub],
      width: 448,
      height: 160,
      bg: w.bg,
      color: '#fef9c3',
      borderColor: '#fde047',
      fontSize: 38,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.35), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(w.x, 3.25, -D / 2 + 0.22);
    g.add(m);
    // Serving pass-through dark opening
    addBox(4.4, 1.3, 0.25, matDark, w.x, 1.85, -D / 2 + 0.2);
  }

  // Glowing Interactive Order Circle right in front of Window 1-2
  const orderRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.25, 28),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide }),
  );
  orderRing.rotation.x = -Math.PI / 2;
  orderRing.position.set(0, 0.04, -D / 2 + 3.0);
  g.add(orderRing);

  // ===== 3x3 Cafeteria Dining Tables & Colorful Stools =====
  const colXs = [-5.2, 0, 5.2];
  const rowZs = [-1.4, 1.8, 4.6];
  for (let r = 0; r < rowZs.length; r++) {
    for (let c = 0; c < colXs.length; c++) {
      const tx = colXs[c];
      const tz = rowZs[r];
      // Leave center aisle partially open at front
      if (c === 1 && r === 0) continue;
      addBox(2.4, 0.08, 1.1, matTableTop, tx, 0.78, tz);
      addBox(0.08, 0.76, 0.95, matSteel, tx - 0.95, 0.38, tz);
      addBox(0.08, 0.76, 0.95, matSteel, tx + 0.95, 0.38, tz);
      const stoolMat = (r + c) % 2 === 0 ? matStoolBlue : matStoolRed;
      for (const sx of [-0.65, 0.65]) {
        for (const sz of [-0.82, 0.82]) {
          const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), stoolMat);
          seat.position.set(tx + sx, 0.48, tz + sz);
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.46, 8), matSteel);
          leg.position.set(tx + sx, 0.23, tz + sz);
          g.add(seat, leg);
        }
      }
      // Silver lunch tray on table
      addBox(0.56, 0.03, 0.38, matSteel, tx - 0.4, 0.84, tz - 0.15);
    }
  }

  // Spinning Ceiling Fans + Bright Fluorescent Lamps
  const fans: THREE.Object3D[] = [];
  for (const fx of [-4.5, 4.5]) {
    for (const fz of [-1.5, 3.5]) {
      const fanGroup = new THREE.Group();
      fanGroup.position.set(fx, H - 0.45, fz);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), matDark);
      rod.position.y = 0.22;
      g.add(rod);
      rod.position.set(fx, H - 0.22, fz);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.18), matSteel);
        const a = (b / 3) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
        blade.rotation.y = -a;
        fanGroup.add(blade);
      }
      g.add(fanGroup);
      fans.push(fanGroup);
    }
  }

  for (const lx of [-5, 0, 5]) {
    for (const lz of [-3.8, 1.0, 5.2]) {
      addBox(1.5, 0.06, 0.3, matLamp, lx, H - 0.05, lz);
    }
  }
  const light1 = new THREE.PointLight(0xfffbeb, 42, 28, 1.15);
  light1.position.set(-3, H - 0.5, -2.5);
  const light2 = new THREE.PointLight(0xfffbeb, 40, 28, 1.15);
  light2.position.set(3, H - 0.5, 3.2);
  g.add(light1, light2);

  return {
    group: g,
    spawnPos: new THREE.Vector3(originX, originY, 5.6),
    spawnYaw: 0,
    counterPos: new THREE.Vector3(originX, originY, -D / 2 + 3.0),
    bounds: {
      minX: originX - W / 2 + 0.65,
      maxX: originX + W / 2 - 0.65,
      minZ: -D / 2 + 2.2,
      maxZ: D / 2 - 0.7,
    },
    fans,
  };
}
