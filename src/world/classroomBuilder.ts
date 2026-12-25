import * as THREE from 'three';
import {
  makeChalkboardTexture,
  makeSignTexture,
  makeTerrazzoFloorTexture,
} from '../engine/textures';

export interface ClassroomInterior {
  group: THREE.Group;
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/**
 * 可步入式 3D 室内场景：《第一教学楼 · 高三（1）班教室》
 * 独立位于 (0, -60, 0)，按 L 键无缝进出，含黑板高考倒计时、多媒体一体机、课桌椅与五三书堆、百褶窗帘和发光日光灯
 */
export function buildClassroomInterior(scene: THREE.Scene): ClassroomInterior {
  const originY = -60;
  const g = new THREE.Group();
  g.name = 'suichuan-classroom-interior';
  g.position.set(0, originY, 0);
  g.visible = false;
  scene.add(g);

  const W = 13.5;
  const D = 15.5;
  const H = 4.2;

  const matFloor = new THREE.MeshStandardMaterial({
    map: makeTerrazzoFloorTexture(5, 6),
    roughness: 0.72,
  });
  const matWallCream = new THREE.MeshStandardMaterial({ color: 0xf4efe3, roughness: 0.88 });
  const matDado = new THREE.MeshStandardMaterial({ color: 0x6ea59d, roughness: 0.82 });
  const matCeiling = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0xc58d52, roughness: 0.65 });
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.72 });
  const matChairBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.4 });
  const matCurtain = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.88 });
  const matGlassDay = new THREE.MeshBasicMaterial({ color: 0xbfe3fb });
  const matLamp = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xfffbe8),
    emissiveIntensity: 1.5,
  });

  // Floor & Ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matCeiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  g.add(ceiling);

  // Walls (front -Z has blackboard, back +Z has motto wall, left -X has doors, right +X has windows)
  const addWall = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  // Front & Back Walls + lower teal dado wainscot
  addWall(W, H, 0.25, matWallCream, 0, H / 2, -D / 2);
  addWall(W - 0.1, 1.25, 0.28, matDado, 0, 0.625, -D / 2 + 0.03);
  addWall(W, H, 0.25, matWallCream, 0, H / 2, D / 2);
  addWall(W - 0.1, 1.25, 0.28, matDado, 0, 0.625, D / 2 - 0.03);

  // Left Corridor Wall with Front/Back Classroom Doors
  addWall(0.25, H, D, matWallCream, -W / 2, H / 2, 0);
  addWall(0.28, 1.25, D - 0.1, matDado, -W / 2 + 0.03, 0.625, 0);
  for (const dz of [-5.2, 5.2]) {
    addWall(0.32, 2.4, 1.35, matWoodDark, -W / 2 + 0.05, 1.2, dz);
    addWall(0.34, 0.72, 0.78, matGlassDay, -W / 2 + 0.06, 1.65, dz);
  }
  const exitPlaque = makeSignTexture({
    lines: ['高三（1）班 · 按 L 走出教室'],
    width: 512,
    height: 96,
    bg: '#14532d',
    color: '#fef08a',
    fontSize: 34,
  });
  const exitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.62),
    new THREE.MeshBasicMaterial({ map: exitPlaque }),
  );
  exitMesh.rotation.y = Math.PI / 2;
  exitMesh.position.set(-W / 2 + 0.16, 2.85, 5.2);
  g.add(exitMesh);

  // Right Exterior Window Wall with Pleated Beige Curtains
  addWall(0.25, H, D, matWallCream, W / 2, H / 2, 0);
  addWall(0.28, 1.25, D - 0.1, matDado, W / 2 - 0.03, 0.625, 0);
  for (const wz of [-4.2, 0, 4.2]) {
    addWall(0.3, 2.05, 3.0, matGlassDay, W / 2 - 0.04, 2.35, wz);
    addWall(0.34, 0.1, 3.1, matMetal, W / 2 - 0.06, 2.35, wz);
    addWall(0.34, 2.1, 0.1, matMetal, W / 2 - 0.06, 2.35, wz);
    // Pleated side curtains
    addWall(0.22, 2.35, 0.42, matCurtain, W / 2 - 0.18, 2.35, wz - 1.45);
    addWall(0.22, 2.35, 0.42, matCurtain, W / 2 - 0.18, 2.35, wz + 1.45);
  }

  // ===== Front Chalkboard, Smartboard, Clock, Speaker & Teacher's Podium =====
  const boardTex = makeChalkboardTexture();
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 2.1),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.78 }),
  );
  board.position.set(-1.1, 2.18, -D / 2 + 0.18);
  g.add(board);

  // Smartboard Interactive Display on right of chalkboard
  addWall(2.5, 1.55, 0.12, matMetal, 3.5, 2.18, -D / 2 + 0.18);
  const smartTex = makeSignTexture({
    lines: ['江西省遂川中学', '智慧课堂系统', '倒计时：30天'],
    width: 384,
    height: 256,
    bg: '#102a43',
    color: '#7dd3fc',
    borderColor: '#38bdf8',
    fontSize: 40,
  });
  const smartScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 1.38),
    new THREE.MeshBasicMaterial({ map: smartTex }),
  );
  smartScreen.position.set(3.5, 2.18, -D / 2 + 0.26);
  g.add(smartScreen);

  // National Flag & School Motto above Blackboard
  const topMotto = makeSignTexture({
    lines: ['团结文明  求实奋进'],
    width: 512,
    height: 84,
    bg: '#b91c1c',
    color: '#fde047',
    fontSize: 44,
  });
  const topBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 0.62),
    new THREE.MeshBasicMaterial({ map: topMotto }),
  );
  topBanner.position.set(0, 3.65, -D / 2 + 0.16);
  g.add(topBanner);

  // Wall Clock & Classroom PA Speaker
  const clock = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.08, 18),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
  );
  clock.rotation.x = Math.PI / 2;
  clock.position.set(-5.1, 3.35, -D / 2 + 0.18);
  g.add(clock);
  addWall(0.45, 0.34, 0.22, matMetal, 5.2, 3.45, -D / 2 + 0.22);

  // Teacher's Raised Platform & Wooden Podium
  addWall(8.6, 0.22, 2.2, matWoodDark, 0, 0.11, -D / 2 + 1.2);
  addWall(1.65, 1.05, 0.85, matWood, 0.6, 0.74, -D / 2 + 1.55);

  // Rear Wall Class Slogan
  const backMotto = makeSignTexture({
    lines: ['拼搏百日  圆梦今夏'],
    width: 512,
    height: 96,
    bg: '#991b1b',
    color: '#fef08a',
    fontSize: 48,
  });
  const backBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 0.85),
    new THREE.MeshBasicMaterial({ map: backMotto }),
  );
  backBanner.rotation.y = Math.PI;
  backBanner.position.set(0, 2.75, D / 2 - 0.16);
  g.add(backBanner);

  // ===== 4x4 Modular Student Desks, Chairs, 《五三》 Book Stacks & Water Bottles =====
  const bookColors = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed];
  const bookMats = bookColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 }));
  const bottleMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.15 });

  const colXs = [-4.2, -1.6, 1.6, 4.2];
  const rowZs = [-2.6, 0.0, 2.6, 5.0];
  let idx = 0;
  for (const rz of rowZs) {
    for (const cx of colXs) {
      idx++;
      // Desk tabletop + frame legs
      addWall(1.38, 0.06, 0.62, matWood, cx, 0.76, rz);
      addWall(1.24, 0.22, 0.52, matMetal, cx, 0.61, rz);
      addWall(0.06, 0.74, 0.06, matMetal, cx - 0.6, 0.37, rz - 0.24);
      addWall(0.06, 0.74, 0.06, matMetal, cx + 0.6, 0.37, rz - 0.24);
      addWall(0.06, 0.74, 0.06, matMetal, cx - 0.6, 0.37, rz + 0.24);
      addWall(0.06, 0.74, 0.06, matMetal, cx + 0.6, 0.37, rz + 0.24);

      // Blue student chair behind desk
      addWall(0.48, 0.06, 0.44, matChairBlue, cx, 0.44, rz + 0.54);
      addWall(0.46, 0.44, 0.06, matChairBlue, cx, 0.68, rz + 0.74);
      addWall(0.05, 0.44, 0.05, matMetal, cx - 0.2, 0.22, rz + 0.36);
      addWall(0.05, 0.44, 0.05, matMetal, cx + 0.2, 0.22, rz + 0.36);
      addWall(0.05, 0.44, 0.05, matMetal, cx - 0.2, 0.22, rz + 0.72);
      addWall(0.05, 0.44, 0.05, matMetal, cx + 0.2, 0.22, rz + 0.72);

      // Stacked textbooks ("五三" & notebooks)
      const stackH = 2 + (idx % 3);
      for (let b = 0; b < stackH; b++) {
        addWall(
          0.32,
          0.045,
          0.24,
          bookMats[(idx + b) % bookMats.length],
          cx - 0.36,
          0.81 + b * 0.048,
          rz - 0.06,
        );
      }
      // Water bottle on desk corner
      if (idx % 2 === 0) {
        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 8), bottleMat);
        bottle.position.set(cx + 0.44, 0.91, rz - 0.14);
        g.add(bottle);
      }
    }
  }

  // ===== Ceiling Fluorescent Lamps & Interior Point Lights =====
  for (const lz of [-3.5, 1.5, 5.5]) {
    for (const lx of [-3.2, 3.2]) {
      addWall(1.4, 0.06, 0.28, matLamp, lx, H - 0.05, lz);
    }
  }
  const lightA = new THREE.PointLight(0xfff9eb, 38, 26, 1.2);
  lightA.position.set(0, H - 0.45, -2.5);
  const lightB = new THREE.PointLight(0xfff9eb, 34, 26, 1.2);
  lightB.position.set(0, H - 0.45, 3.8);
  g.add(lightA, lightB);

  return {
    group: g,
    spawnPos: new THREE.Vector3(0, originY, 5.2),
    spawnYaw: 0, // Look straight ahead (-Z) toward the chalkboard!
    bounds: {
      minX: -W / 2 + 0.6,
      maxX: W / 2 - 0.6,
      minZ: -D / 2 + 0.7,
      maxZ: D / 2 - 0.6,
    },
  };
}
