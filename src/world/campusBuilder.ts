import * as THREE from 'three';
import type { BuildingRuntime, ColliderBox, LandmarkSpec } from '../types';
import {
  makeArtReliefTexture,
  makeBasketballCourtTexture,
  makeGlassCurtainTexture,
  makePlazaPaverTexture,
  makeSignTexture,
  makeStadiumBannerTexture,
  makeStadiumFieldTexture,
  makeTileWallTexture,
} from '../engine/textures';
import { CAMPUS_LANDMARKS } from './campusData';

export interface BuiltCampus {
  buildings: BuildingRuntime[];
  colliders: ColliderBox[];
  flagMeshes: THREE.Mesh[];
  lampBulbs: THREE.MeshStandardMaterial[];
  riverMesh: THREE.Mesh;
  groundGroup: THREE.Group;
  allHitTargets: THREE.Object3D[];
}

/**
 * 构建 1:1 实景风格的《江西省遂川中学》3D 校园世界
 */
export function buildSuichuanCampus(scene: THREE.Scene): BuiltCampus {
  const groundGroup = new THREE.Group();
  groundGroup.name = 'campus-ground';
  scene.add(groundGroup);

  const colliders: ColliderBox[] = [];
  const flagMeshes: THREE.Mesh[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];

  // ===== Shared Procedural Textures & Materials =====
  const whiteTileTex = makeTileWallTexture('#f5f6f8', '#d9dde3', 10, 22, 3, 3);
  const creamWallTex = makeTileWallTexture('#f3ebdb', '#ddd2bc', 8, 16, 3, 3);
  const redBrickTex = makeTileWallTexture('#ca3e2e', '#9e2e22', 8, 18, 3, 3);
  const skyBlueTex = makeTileWallTexture('#a7daf0', '#84bed9', 10, 18, 3, 3);
  const mintCyanTex = makeTileWallTexture('#b4eaec', '#8cccd0', 10, 14, 3, 2);
  const rosePinkTex = makeTileWallTexture('#cf7698', '#ad5a7a', 10, 18, 3, 3);
  const greyBrickTex = makeTileWallTexture('#91989e', '#6d7378', 8, 16, 3, 2);
  const stonePlinthTex = makeTileWallTexture('#6f7780', '#4d545c', 6, 12, 4, 1);

  const emeraldGlassTex = makeGlassCurtainTexture('#256d72', '#4ca6a1', 6, 8);
  const darkBlueGlassTex = makeGlassCurtainTexture('#1a456b', '#3370a3', 5, 6);
  const artReliefTex = makeArtReliefTexture();

  const matWhiteTile = new THREE.MeshStandardMaterial({ map: whiteTileTex, roughness: 0.74 });
  const matCream = new THREE.MeshStandardMaterial({ map: creamWallTex, roughness: 0.78 });
  const matRedBrick = new THREE.MeshStandardMaterial({ map: redBrickTex, roughness: 0.72 });
  const matDarkRed = new THREE.MeshStandardMaterial({ color: 0x82241f, roughness: 0.64 });
  const matOrangeCanopy = new THREE.MeshStandardMaterial({ color: 0xd45834, roughness: 0.65 });
  const matSkyBlue = new THREE.MeshStandardMaterial({ map: skyBlueTex, roughness: 0.75 });
  const matMintCyan = new THREE.MeshStandardMaterial({ map: mintCyanTex, roughness: 0.72 });
  const matRosePink = new THREE.MeshStandardMaterial({ map: rosePinkTex, roughness: 0.75 });
  const matGreyBrick = new THREE.MeshStandardMaterial({ map: greyBrickTex, roughness: 0.86 });
  const matStonePlinth = new THREE.MeshStandardMaterial({ map: stonePlinthTex, roughness: 0.88 });
  const matConcrete = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.82 });
  const matDarkRoof = new THREE.MeshStandardMaterial({ color: 0x4d555e, roughness: 0.88 });
  const matRedRoof = new THREE.MeshStandardMaterial({ color: 0xd4352c, roughness: 0.64 });
  const matSilverMetal = new THREE.MeshStandardMaterial({
    color: 0xe6edf4,
    metalness: 0.56,
    roughness: 0.25,
  });
  const matEmeraldGlass = new THREE.MeshStandardMaterial({
    map: emeraldGlassTex,
    roughness: 0.16,
    metalness: 0.32,
  });
  const matBlueGlass = new THREE.MeshStandardMaterial({
    map: darkBlueGlassTex,
    roughness: 0.14,
    metalness: 0.38,
  });

  // ===== 1. Ground, Plazas, Roads, Sports Field, River & Mountains =====
  const riverMesh = buildGroundAndSurroundings(
    groundGroup,
    colliders,
    flagMeshes,
    lampBulbs,
    matConcrete,
    matStonePlinth,
    matSilverMetal,
  );

  // ===== 2. Build all 16 Authentic Destructible Suichuan Landmarks =====
  const buildings: BuildingRuntime[] = [];
  const allHitTargets: THREE.Object3D[] = [];

  for (const spec of CAMPUS_LANDMARKS) {
    const windowMaterials: THREE.MeshStandardMaterial[] = [];
    const makeWindowMat = (baseColor = 0x3a647a) => {
      const m = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.22,
        metalness: 0.32,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });
      windowMaterials.push(m);
      return m;
    };

    const group = new THREE.Group();
    group.name = `building-${spec.id}`;
    group.position.set(spec.x, 0, spec.z);
    group.rotation.y = spec.rotY;

    switch (spec.id) {
      case 'teaching-1':
        buildFirstTeachingBuilding(
          group,
          matCream,
          matWhiteTile,
          matRedBrick,
          matStonePlinth,
          matEmeraldGlass,
          matSilverMetal,
          artReliefTex,
          makeWindowMat(0x234753),
          flagMeshes,
        );
        break;
      case 'library':
        buildLibraryBuilding(
          group,
          matWhiteTile,
          matRedBrick,
          matEmeraldGlass,
          matConcrete,
          makeWindowMat(0x1f3a47),
        );
        break;
      case 'south-gate':
        buildSouthGate(
          group,
          matConcrete,
          matBlueGlass,
          matRedBrick,
          matSilverMetal,
          flagMeshes,
        );
        break;
      case 'old-gate':
        buildOldGate(group, matWhiteTile, matDarkRed, matRedBrick, matSilverMetal);
        break;
      case 'zonghelou':
        buildZongheBuilding(
          group,
          matWhiteTile,
          matOrangeCanopy,
          matRedBrick,
          matRedRoof,
          matEmeraldGlass,
          matConcrete,
          makeWindowMat(0x284552),
        );
        break;
      case 'art-science':
        buildPinkScienceBuilding(
          group,
          matRosePink,
          matRedRoof,
          matWhiteTile,
          makeWindowMat(0x2d4152),
        );
        break;
      case 'shuxianglou':
        buildShuxiangBuilding(
          group,
          matWhiteTile,
          matRedRoof,
          matConcrete,
          makeWindowMat(0x2d3f4d),
        );
        break;
      case 'old-hall':
        buildOldHall(group, matGreyBrick, matDarkRoof, matDarkRed, makeWindowMat(0x2a333b));
        break;
      case 'teaching-2':
      case 'teaching-3':
        buildRedGableTeachingBlock(
          group,
          spec.width,
          spec.depth,
          spec.height,
          spec.name,
          matWhiteTile,
          matRedBrick,
          matDarkRoof,
          makeWindowMat(0x243b4d),
        );
        break;
      case 'lab-building':
        buildLabBuilding(group, matRedBrick, matCream, matDarkRoof, makeWindowMat(0x233c4a));
        break;
      case 'canteen':
        buildCanteenBuilding(
          group,
          matMintCyan,
          matDarkRoof,
          matSilverMetal,
          makeWindowMat(0x2a4d54),
        );
        break;
      case 'stadium-stand':
        buildStadiumGrandstand(group, matConcrete);
        break;
      case 'blue-dorm-1':
        buildDormBlock(
          group,
          spec.width,
          spec.depth,
          spec.height,
          '浅蓝学生宿舍楼',
          matSkyBlue,
          matWhiteTile,
          matDarkRoof,
          makeWindowMat(0x264154),
        );
        break;
      case 'red-dorm':
        buildDormBlock(
          group,
          spec.width,
          spec.depth,
          spec.height,
          '红砖学生宿舍楼',
          matRedBrick,
          matCream,
          matDarkRoof,
          makeWindowMat(0x2c3b47),
        );
        break;
      case 'water-tower':
        buildWaterTowerAndLaundry(
          group,
          matConcrete,
          matDarkRoof,
          matWhiteTile,
          matSilverMetal,
        );
        break;
    }

    // Tag every mesh inside building for raycasting & shadow casting
    const hitMeshes: THREE.Object3D[] = [];
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.userData.buildingId = spec.id;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        hitMeshes.push(mesh);
        allHitTargets.push(mesh);
      }
    });
    scene.add(group);

    // Pre-built rubble mound (hidden until collapsed)
    const rubbleGroup = buildRubbleMound(spec);
    rubbleGroup.position.set(spec.x, 0, spec.z);
    rubbleGroup.rotation.y = spec.rotY;
    rubbleGroup.visible = false;
    scene.add(rubbleGroup);

    // Axis-aligned bounding box collider accounting for rotation
    const rotated = Math.abs(Math.sin(spec.rotY)) > 0.7;
    const halfX = (rotated ? spec.depth : spec.width) * 0.5;
    const halfZ = (rotated ? spec.width : spec.depth) * 0.5;
    // Gates keep a walkable center passage; other buildings are solid blocks
    const isGate = spec.category === 'gate';
    const collider: ColliderBox = {
      id: spec.id,
      minX: spec.x - (isGate ? 0.1 : halfX + 0.5),
      maxX: spec.x + (isGate ? 0.1 : halfX + 0.5),
      minZ: spec.z - (isGate ? 0.1 : halfZ + 0.5),
      maxZ: spec.z + (isGate ? 0.1 : halfZ + 0.5),
      maxY: spec.height,
      active: !isGate,
    };
    colliders.push(collider);

    buildings.push({
      spec,
      group,
      rubbleGroup,
      craters: [],
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      state: 'intact',
      animTime: 0,
      baseY: 0,
      tiltAxisX: (Math.random() - 0.5) * 0.35,
      tiltAxisZ: (Math.random() - 0.5) * 0.35,
      collider,
      hitMeshes,
      windowMaterials,
    });
  }

  return {
    buildings,
    colliders,
    flagMeshes,
    lampBulbs,
    riverMesh,
    groundGroup,
    allHitTargets,
  };
}

// =========================================================================
// Helper: Box & Sign Placer
// =========================================================================
function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function addSignPlane(
  parent: THREE.Object3D,
  w: number,
  h: number,
  tex: THREE.Texture,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  transparent = true,
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  parent.add(mesh);
  return mesh;
}

function addWindowGrid(
  parent: THREE.Object3D,
  cols: number,
  rows: number,
  spanW: number,
  startY: number,
  stepY: number,
  winW: number,
  winH: number,
  zPos: number,
  winMat: THREE.Material,
  frameMat: THREE.Material,
  facing = 1,
): void {
  const startX = -spanW / 2;
  const stepX = cols > 1 ? spanW / (cols - 1) : 0;
  for (let r = 0; r < rows; r++) {
    const wy = startY + r * stepY;
    for (let c = 0; c < cols; c++) {
      const wx = cols > 1 ? startX + c * stepX : 0;
      addBox(parent, winW + 0.24, winH + 0.22, 0.14, frameMat, wx, wy, zPos);
      addBox(parent, winW, winH, 0.16, winMat, wx, wy, zPos + facing * 0.04);
    }
  }
}

// =========================================================================
// 1. 第一教学楼（天文台银色圆顶 + 曲线蓝绿幕墙 + 红白浮雕 + 拱形连廊 + 大台阶 + 升旗台）
// =========================================================================
function buildFirstTeachingBuilding(
  g: THREE.Group,
  matCream: THREE.Material,
  matWhite: THREE.Material,
  matRed: THREE.Material,
  matStone: THREE.Material,
  matGlass: THREE.Material,
  matSilver: THREE.Material,
  artReliefTex: THREE.Texture,
  matWin: THREE.Material,
  flagMeshes: THREE.Mesh[],
): void {
  const matTerracottaTrim = new THREE.MeshStandardMaterial({ color: 0xb94230, roughness: 0.72 });
  const matRedCarpet = new THREE.MeshStandardMaterial({ color: 0x9b2c27, roughness: 0.85 });

  // Elevated stone retaining plinth (y = 0..2.2)
  addBox(g, 33, 2.2, 12, matStone, 0, 1.1, 6.2);

  // Grand central red-carpet staircase leading up to open portal (z = 12.2..16.2)
  for (let s = 0; s < 8; s++) {
    const sy = 0.14 + s * 0.27;
    const sz = 16.0 - s * 0.5;
    addBox(g, 7.6, 0.27, 0.56, matWhite, 0, sy, sz);
    addBox(g, 3.0, 0.28, 0.57, matRedCarpet, 0, sy + 0.01, sz);
  }
  // Stair balustrades
  addBox(g, 0.45, 1.4, 4.4, matTerracottaTrim, -4.0, 1.6, 14.0);
  addBox(g, 0.45, 1.4, 4.4, matTerracottaTrim, 4.0, 1.6, 14.0);

  // Left & Right White Roman Arched Colonnades on the terrace (y = 2.2..5.5)
  for (const side of [-1, 1]) {
    const cx = side * 10.6;
    // Upper cornice beam
    addBox(g, 11.4, 0.7, 3.2, matWhite, cx, 5.2, 10.4);
    // Terracotta front balustrade rail
    addBox(g, 11.4, 0.75, 0.28, matTerracottaTrim, cx, 2.6, 11.8);
    // Arched colonnade pillars
    for (let i = 0; i < 6; i++) {
      const px = cx - 5.2 + i * 2.08;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.8, 10), matWhite);
      col.position.set(px, 3.6, 11.4);
      g.add(col);
      if (i < 5) {
        // Semi-arch spandrel
        addBox(g, 1.85, 0.45, 0.32, matWhite, px + 1.04, 4.75, 11.4);
      }
    }
  }

  // Central Open Portal Entrance Pillars & Curved Silver Canopy (y = 2.2..6.6)
  for (const px of [-3.4, 3.4]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 4.2, 12), matSilver);
    pillar.position.set(px, 4.3, 10.8);
    g.add(pillar);
  }
  // Curved metallic canopy above portal
  addBox(g, 10.8, 1.15, 4.4, matSilver, 0, 6.4, 10.6);
  // Red motto banner strip on canopy front
  const canopyBannerTex = makeSignTexture({
    lines: ['堂堂正正做人  踏踏实实做事'],
    width: 512,
    height: 64,
    bg: '#b9241e',
    color: '#ffe082',
    fontSize: 30,
  });
  addSignPlane(g, 7.6, 0.7, canopyBannerTex, 0, 6.35, 12.84, 0, false);

  // Iconic Red 3D-style Sign "第一教学楼" standing atop the metallic canopy!
  const titleTex = makeSignTexture({
    lines: ['第一教学楼'],
    width: 512,
    height: 128,
    color: '#c9261d',
    strokeColor: '#fff5e0',
    fontSize: 82,
    letterSpacing: 14,
    transparent: true,
  });
  addSignPlane(g, 8.8, 1.85, titleTex, 0, 7.75, 12.45, 0, true);

  // Central 5-Story Tower Core (y = 6.6..17.6, x = -5.2..5.2, z = 4.6..10.2)
  addBox(g, 10.4, 11.2, 6.2, matCream, 0, 12.2, 7.2);
  // Red cornice band near top of central core
  addBox(g, 10.8, 0.9, 6.5, matTerracottaTrim, 0, 17.3, 7.2);

  // Curved Emerald-Green Glass Curtain Wall Bay (floors 3-4 center)
  const bayGeo = new THREE.CylinderGeometry(3.4, 3.4, 4.6, 18, 1, false, -Math.PI * 0.36, Math.PI * 0.72);
  const bayMesh = new THREE.Mesh(bayGeo, matGlass);
  bayMesh.position.set(0, 13.6, 8.5);
  g.add(bayMesh);

  // Twin Iconic Red-and-White Art Relief Panels flanking the curved glass bay!
  const matRelief = new THREE.MeshStandardMaterial({ map: artReliefTex, roughness: 0.6 });
  addBox(g, 2.0, 3.4, 0.25, matRelief, -4.1, 13.8, 10.35);
  addBox(g, 2.0, 3.4, 0.25, matRelief, 4.1, 13.8, 10.35);

  // Windows on Central Tower above & below glass bay
  addWindowGrid(g, 4, 2, 7.6, 8.6, 2.2, 1.3, 1.35, 10.34, matWin, matWhite, 1);
  addWindowGrid(g, 5, 1, 8.6, 16.3, 2.0, 1.15, 1.15, 10.34, matWin, matWhite, 1);

  // Symmetrical Curved Side Wings wrapping forward (Left & Right, y = 2.2..16.2)
  for (const side of [-1, 1]) {
    // Inner curved glass-band connector
    addBox(g, 6.2, 13.8, 6.4, matCream, side * 8.1, 9.1, 6.5);
    addBox(g, 5.8, 9.6, 0.35, matGlass, side * 8.1, 10.6, 9.75);
    // Horizontal terracotta floor stripes across curved glass
    for (let fl = 0; fl < 4; fl++) {
      addBox(g, 6.0, 0.28, 0.48, matTerracottaTrim, side * 8.1, 6.8 + fl * 2.6, 9.8);
    }

    // Outer Cream End Pylons with Real Suichuan Wall Slogans!
    addBox(g, 5.4, 14.2, 8.2, matCream, side * 13.8, 9.3, 7.4);
    addBox(g, 5.7, 0.55, 8.5, matWhite, side * 13.8, 16.5, 7.4);
    // Stairwell vertical dark cutouts between curved bay & pylon
    for (let fl = 0; fl < 4; fl++) {
      addBox(g, 1.35, 1.85, 0.4, matWin, side * 10.8, 7.0 + fl * 2.55, 11.45);
    }

    // Authentic Painted Slogans from bili_094s & bili_106s!
    const sloganLines =
      side < 0
        ? ['少年智则国智', '少年富则国富', '少年强则国强', '少年独立则国独立', '少年自由则国自由']
        : ['播种一种行为', '收获一种习惯', '播种一种习惯', '收获一种性格', '播种一种性格'];
    const sloganTex = makeSignTexture({
      lines: sloganLines,
      width: 384,
      height: 512,
      color: '#6b3226',
      fontSize: 38,
      transparent: true,
    });
    addSignPlane(g, 4.4, 8.8, sloganTex, side * 14.1, 11.4, 11.58, 0, true);
  }

  // ===== Iconic Stepped Cupola + RIBBED SILVER OBSERVATORY DOME (y = 17.7..24.2) =====
  addBox(g, 7.2, 2.2, 5.2, matWhite, 0, 18.8, 7.2);
  // Twin arched cupola windows
  addBox(g, 2.4, 1.3, 0.2, matWin, -1.7, 18.7, 9.82);
  addBox(g, 2.4, 1.3, 0.2, matWin, 1.7, 18.7, 9.82);
  // Gold rooftop sign "格 物"
  const cupolaSignTex = makeSignTexture({
    lines: ['格   物'],
    width: 256,
    height: 96,
    color: '#d4a637',
    strokeColor: '#5c410d',
    fontSize: 56,
    transparent: true,
  });
  addSignPlane(g, 4.8, 1.2, cupolaSignTex, 0, 19.65, 9.95, 0, true);

  // Upper observatory platform & railing
  addBox(g, 5.6, 0.85, 4.4, matCream, 0, 20.3, 7.2);
  // Drum base beneath dome
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 1.25, 20), matWhite);
  drum.position.set(0, 21.3, 7.2);
  g.add(drum);
  const redRing = new THREE.Mesh(new THREE.CylinderGeometry(2.22, 2.22, 0.22, 20), matRed);
  redRing.position.set(0, 21.85, 7.2);
  g.add(redRing);
  // Silver Ribbed Observatory Hemisphere Dome!
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.22, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    matSilver,
  );
  dome.position.set(0, 21.9, 7.2);
  g.add(dome);
  // Observatory telescope shutter slit rib arching over the silver dome
  const slit = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.18, 8, 20, Math.PI), matSilver);
  slit.position.set(0, 21.9, 7.2);
  slit.rotation.y = Math.PI / 2;
  g.add(slit);

  // Rear U-Shaped 5-Story Classroom Wings (from huitu_1.jpg & huitu_3.jpg!)
  for (const side of [-1, 1]) {
    addBox(g, 8.6, 15.6, 17.5, matWhite, side * 12.0, 7.8, -4.5);
    addBox(g, 9.0, 0.5, 17.9, matConcreteStrip(), side * 12.0, 15.8, -4.5);
    // Outer side windows along the long wings
    for (let fl = 0; fl < 5; fl++) {
      for (let w = 0; w < 6; w++) {
        const wz = -11.5 + w * 2.8;
        const wy = 2.4 + fl * 2.9;
        addBox(g, 0.25, 1.7, 1.5, matWin, side * 16.35, wy, wz);
      }
    }
  }
  // Rear connecting bridge
  addBox(g, 15.4, 13.5, 5.2, matWhite, 0, 8.8, -10.5);

  // ===== White Marble Flagpole Platform & Five-Star Red Flag right in front! =====
  const fpX = 7.4;
  const fpZ = 14.5;
  addBox(g, 4.4, 0.75, 3.6, matWhite, fpX, 0.38, fpZ);
  addBox(g, 4.6, 0.55, 0.22, matWhite, fpX, 1.0, fpZ - 1.7);
  addBox(g, 0.22, 0.55, 3.6, matWhite, fpX - 2.2, 1.0, fpZ);
  addBox(g, 0.22, 0.55, 3.6, matWhite, fpX + 2.2, 1.0, fpZ);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 12.5, 10), matSilver);
  pole.position.set(fpX, 6.9, fpZ);
  g.add(pole);

  const flagTex = makeFlagTexture();
  const flagGeo = new THREE.PlaneGeometry(2.6, 1.7, 10, 4);
  const flagMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(fpX + 1.32, 12.1, fpZ);
  flagMesh.userData.isFlag = true;
  g.add(flagMesh);
  flagMeshes.push(flagMesh);
}

function matConcreteStrip(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x77808b, roughness: 0.9 });
}

function makeFlagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 170;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#de2910';
  ctx.fillRect(0, 0, 256, 170);
  ctx.fillStyle = '#ffde00';
  const drawStar = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.4;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };
  drawStar(44, 46, 20);
  drawStar(78, 22, 7);
  drawStar(92, 38, 7);
  drawStar(92, 60, 7);
  drawStar(78, 76, 7);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// 2. 图书馆（六层红白现代大楼 + 中央深绿玻璃幕墙 + 屋顶白色框架廊架，还原 huitu_2.jpg）
// =========================================================================
function buildLibraryBuilding(
  g: THREE.Group,
  matWhite: THREE.Material,
  matRed: THREE.Material,
  matGlass: THREE.Material,
  matConcrete: THREE.Material,
  matWin: THREE.Material,
): void {
  // Main 6-story structural shell (24 x 18.2 x 14)
  addBox(g, 24, 18.0, 14, matWhite, 0, 9.0, 0);

  // Prominent Terracotta-Red Facade Wings on both front (+Z) and back (-Z)
  for (const dir of [-1, 1]) {
    const zf = dir * 7.05;
    addBox(g, 7.6, 16.4, 0.35, matRed, -7.2, 8.8, zf);
    addBox(g, 7.6, 16.4, 0.35, matRed, 7.2, 8.8, zf);

    // Tall central green glass curtain wall atrium
    addBox(g, 6.8, 13.8, 0.42, matGlass, 0, 7.8, zf);

    // White header panel above glass with bold red "图书馆"
    addBox(g, 7.0, 2.3, 0.46, matWhite, 0, 16.1, zf);
    const libSign = makeSignTexture({
      lines: ['图 书 馆'],
      width: 384,
      height: 112,
      color: '#b8251e',
      fontSize: 72,
      transparent: true,
    });
    addSignPlane(g, 6.2, 1.8, libSign, 0, 16.1, zf + dir * 0.28, dir < 0 ? Math.PI : 0, true);

    // Windows punched ONLY inside the left & right red panels (never over green glass atrium!)
    const rightPanel = new THREE.Group();
    rightPanel.position.x = 7.2;
    addWindowGrid(rightPanel, 3, 5, 5.2, 3.0, 2.9, 1.15, 1.6, zf + dir * 0.16, matWin, matWhite, dir);
    g.add(rightPanel);
    const leftPanel = new THREE.Group();
    leftPanel.position.x = -7.2;
    addWindowGrid(leftPanel, 3, 5, 5.2, 3.0, 2.9, 1.15, 1.6, zf + dir * 0.16, matWin, matWhite, dir);
    g.add(leftPanel);
  }

  // Signature White Open Concrete Rooftop Pergola Frame (huitu_2.jpg!)
  const roofY = 18.0;
  for (let i = -3; i <= 3; i++) {
    addBox(g, 0.55, 2.1, 0.55, matWhite, i * 3.6, roofY + 1.05, 6.6);
    addBox(g, 0.55, 2.1, 0.55, matWhite, i * 3.6, roofY + 1.05, -6.6);
    addBox(g, 0.45, 0.45, 13.6, matWhite, i * 3.6, roofY + 2.05, 0);
  }
  addBox(g, 23.6, 0.5, 0.55, matWhite, 0, roofY + 2.05, 6.6);
  addBox(g, 23.6, 0.5, 0.55, matWhite, 0, roofY + 2.05, -6.6);
  addBox(g, 6.5, 1.6, 4.5, matConcrete, -4.5, roofY + 0.8, -2.0);
}

// =========================================================================
// 3. 新南大门（弧形大门 + 11面彩旗 + 4盏红灯笼 + “立德树人”校训巨石，还原 baike_1.jpg）
// =========================================================================
function buildSouthGate(
  g: THREE.Group,
  matStone: THREE.Material,
  matBlueGlass: THREE.Material,
  matRed: THREE.Material,
  matSilver: THREE.Material,
  flagMeshes: THREE.Mesh[],
): void {
  const matLightStone = new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.72 });
  const matDarkGranite = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.55 });
  const matBoulder = new THREE.MeshStandardMaterial({ color: 0xc2954e, roughness: 0.92 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.35, metalness: 0.5 });

  // Flat-centered grand lintel with gently angled outer wings (zero text clipping!)
  addBox(g, 14.4, 2.45, 1.85, matLightStone, 0, 7.65, 0);
  for (const side of [-1, 1]) {
    const wingBeam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.45, 1.85), matLightStone);
    wingBeam.position.set(side * 9.5, 7.65, 0.55);
    wingBeam.rotation.y = -side * 0.2;
    g.add(wingBeam);
  }

  // Red Calligraphy School Name "江西省遂川中學" cleanly mounted on front & back of central lintel!
  const gateTitle = makeSignTexture({
    lines: ['江西省遂川中學'],
    width: 768,
    height: 140,
    color: '#c4241e',
    strokeColor: '#ffffff',
    fontSize: 80,
    letterSpacing: 14,
    transparent: true,
  });
  addSignPlane(g, 12.6, 1.9, gateTitle, 0, 7.65, 1.02, 0, true);
  addSignPlane(g, 12.6, 1.9, gateTitle, 0, 7.65, -1.02, Math.PI, true);

  // Left & Right Curved Stone Wings + Blue Glass Guardhouses
  for (const side of [-1, 1]) {
    addBox(g, 5.4, 6.8, 3.2, matLightStone, side * 9.4, 3.4, 0.9);
    // Dark granite vertical frame + curved blue glass guard booth
    addBox(g, 1.3, 6.4, 2.8, matDarkGranite, side * 6.5, 3.2, 0.6);
    const booth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 6.2, 12), matBlueGlass);
    booth.position.set(side * 5.7, 3.1, 0.5);
    g.add(booth);

    // Tall inner grey columns wrapped with red festival couplet banners
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 6.6, 12), matStone);
    col.position.set(side * 3.8, 3.3, 0.2);
    g.add(col);
    addBox(g, 0.42, 4.8, 0.14, matRed, side * 3.8, 3.3, 0.72);
  }

  // 4 Hanging Red Lanterns beneath the main arch
  for (const lx of [-2.4, -0.8, 0.8, 2.4]) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), matRed);
    lantern.scale.set(1, 0.82, 1);
    lantern.position.set(lx, 6.0, 0.4);
    g.add(lantern);
    addBox(g, 0.08, 0.45, 0.08, matGold, lx, 5.5, 0.4);
  }

  // 11 Colorful Flags fluttering across the top of the curved arch (exact count from baike_1.jpg!)
  const flagPalette = [
    0xdc2626, 0x38bdf8, 0x22c55e, 0xf472b6, 0xfacc15, 0xdc2626,
    0xfacc15, 0xf472b6, 0x22c55e, 0x38bdf8, 0xdc2626,
  ];
  for (let i = 0; i < 11; i++) {
    const fx = -8.5 + i * 1.7;
    const fz = Math.abs((i - 5) / 5) * 0.9;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.8, 6), matSilver);
    pole.position.set(fx, 10.1, fz);
    g.add(pole);
    const fmat = new THREE.MeshStandardMaterial({
      color: flagPalette[i],
      side: THREE.DoubleSide,
      roughness: 0.6,
    });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.1, 4, 2), fmat);
    fl.position.set(fx + 0.44, 10.85, fz);
    fl.userData.isFlag = true;
    g.add(fl);
    flagMeshes.push(fl);
  }

  // Iconic Golden-Brown Natural Boulder Carved with "立德树人" in Front Plaza!
  addBox(g, 7.4, 0.48, 3.2, matLightStone, 0, 0.24, 7.8);
  const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(2.35, 1), matBoulder);
  boulder.scale.set(1.42, 0.85, 0.56);
  boulder.position.set(0, 1.85, 7.8);
  g.add(boulder);

  const lideTex = makeSignTexture({
    lines: ['立德树人'],
    width: 512,
    height: 160,
    color: '#b81d18',
    strokeColor: '#fae4ac',
    fontSize: 94,
    letterSpacing: 14,
    transparent: true,
  });
  addSignPlane(g, 4.9, 1.45, lideTex, 0, 1.85, 9.28, 0, true);
  addSignPlane(g, 4.9, 1.45, lideTex, 0, 1.85, 6.32, Math.PI, true);
}

// =========================================================================
// 4. 老校门（白条砖门额 + “江西省遂川中學” + “大展宏图” + 校风学风 + 银色伸缩门，还原 bili_030s）
// =========================================================================
function buildOldGate(
  g: THREE.Group,
  matWhiteTile: THREE.Material,
  matBurgundy: THREE.Material,
  matRed: THREE.Material,
  matSilver: THREE.Material,
): void {
  // Top white vertical mosaic lintel beam
  addBox(g, 19.2, 2.2, 3.4, matWhiteTile, 0, 6.7, 0);

  // Bronze-gold calligraphy "江西省遂川中學" on both sides
  const oldTitle = makeSignTexture({
    lines: ['江西省遂川中學'],
    width: 768,
    height: 140,
    color: '#3f3622',
    strokeColor: '#c9ad6a',
    fontSize: 82,
    letterSpacing: 18,
    transparent: true,
  });
  addSignPlane(g, 13.0, 1.85, oldTitle, 0, 6.7, 1.74, 0, true);
  addSignPlane(g, 13.0, 1.85, oldTitle, 0, 6.7, -1.74, Math.PI, true);

  // Red horizontal plaque "大展宏图" hanging under the lintel
  const dazhan = makeSignTexture({
    lines: ['大展宏图'],
    width: 320,
    height: 96,
    bg: '#c7261f',
    color: '#fde047',
    fontSize: 54,
    letterSpacing: 10,
  });
  addBox(g, 3.2, 0.95, 0.18, matRed, 0, 5.05, 0.8);
  addSignPlane(g, 3.1, 0.88, dazhan, 0, 5.05, 0.92, 0, false);
  addSignPlane(g, 3.1, 0.88, dazhan, 0, 5.05, -0.92, Math.PI, false);

  // Left & Right White Motto Wing Walls framed by Burgundy Marble Pilasters
  for (const side of [-1, 1]) {
    addBox(g, 4.8, 5.6, 2.6, matWhiteTile, side * 7.1, 2.8, 0);
    addBox(g, 0.9, 5.6, 2.9, matBurgundy, side * 4.5, 2.8, 0);
    addBox(g, 0.7, 5.6, 2.9, matBurgundy, side * 9.5, 2.8, 0);

    // Round white columns wrapped in red couplet scrolls
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 5.5, 12), matWhiteTile);
    col.position.set(side * 2.9, 2.75, 0.6);
    g.add(col);
    const scroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.47, 0.47, 4.1, 12, 1, true, -0.9, 1.8),
      matRed,
    );
    scroll.position.set(side * 2.9, 2.75, 0.6);
    g.add(scroll);
  }

  // Exact Motto Walls from bili_030s.jpg!
  const leftMotto = makeSignTexture({
    lines: ['校  风', '团结文明', '求实奋进'],
    width: 384,
    height: 360,
    bg: '#f2f4f7',
    color: '#1b2028',
    fontSize: 66,
  });
  const rightMotto = makeSignTexture({
    lines: ['学  风', '严格要求', '刻苦钻研'],
    width: 384,
    height: 360,
    bg: '#f2f4f7',
    color: '#1b2028',
    fontSize: 66,
  });
  addSignPlane(g, 3.9, 4.4, leftMotto, -7.1, 2.8, 1.34, 0, false);
  addSignPlane(g, 3.9, 4.4, rightMotto, 7.1, 2.8, 1.34, 0, false);
  addSignPlane(g, 3.9, 4.4, rightMotto, -7.1, 2.8, -1.34, Math.PI, false);
  addSignPlane(g, 3.9, 4.4, leftMotto, 7.1, 2.8, -1.34, Math.PI, false);

  // Silver Stainless-Steel Retractable Accordion Gate (half-open for walking!)
  for (let i = 0; i < 7; i++) {
    const gx = -2.4 + i * 0.42;
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.65, 0.08), matSilver);
    bar1.position.set(gx, 0.9, 0);
    bar1.rotation.z = 0.42;
    g.add(bar1);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.65, 0.08), matSilver);
    bar2.position.set(gx, 0.9, 0);
    bar2.rotation.z = -0.42;
    g.add(bar2);
  }
}

// =========================================================================
// 5. 综合楼（橙红大雨棚 + 红色阶梯饰柱 + 蓝绿玻璃中庭 + “综合楼”红字，还原 bili_046s & 054s）
// =========================================================================
function buildZongheBuilding(
  g: THREE.Group,
  matWhite: THREE.Material,
  matOrangeCanopy: THREE.Material,
  matRed: THREE.Material,
  matRedRoof: THREE.Material,
  matGlass: THREE.Material,
  matConcrete: THREE.Material,
  matWin: THREE.Material,
): void {
  // Main 5-story white tiled block
  addBox(g, 26, 15.6, 12.5, matWhite, 0, 7.8, 0);
  // Central recessed glass atrium
  addBox(g, 6.4, 9.6, 0.5, matGlass, 0, 8.6, 6.2);

  // Twin stepped decorative terracotta-red vertical piers flanking glass (signature of bili_054s!)
  for (const side of [-1, 1]) {
    addBox(g, 0.55, 10.0, 0.7, matRed, side * 3.4, 8.6, 6.35);
    for (let step = 0; step < 3; step++) {
      addBox(g, 1.4, 0.36, 0.65, matRed, side * 3.85, 5.8 + step * 2.5, 6.35);
    }
  }

  // Prominent Terracotta-Orange Cantilevered Entrance Canopy & Two Square Red Pillars
  addBox(g, 9.2, 1.45, 4.4, matOrangeCanopy, 0, 4.5, 7.8);
  addBox(g, 0.75, 4.0, 0.75, matRed, -3.2, 2.0, 9.2);
  addBox(g, 0.75, 4.0, 0.75, matRed, 3.2, 2.0, 9.2);

  // Bold Red 3D-style Sign "综 合 楼" sitting right atop the orange canopy!
  const zhSign = makeSignTexture({
    lines: ['综  合  楼'],
    width: 448,
    height: 128,
    color: '#c9221d',
    strokeColor: '#ffffff',
    fontSize: 80,
    transparent: true,
  });
  addSignPlane(g, 6.6, 1.75, zhSign, 0, 6.2, 6.65, 0, true);

  // Left & Right 4-floor classroom windows + AC compressor boxes!
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.x = side * 8.4;
    addWindowGrid(wing, 4, 4, 7.6, 3.0, 3.1, 1.4, 1.65, 6.28, matWin, matConcrete, 1);
    // Air conditioner outdoor units below windows (iconic detail from bili_054s!)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        addBox(wing, 0.72, 0.48, 0.34, matConcrete, -3.8 + c * 2.53, 1.9 + r * 3.1, 6.42);
      }
    }
    g.add(wing);
  }
  // Top floor penthouse band + red dormer triangles
  addBox(g, 15.6, 2.5, 11.2, matWhite, 0, 16.4, -0.3);
  addWindowGrid(g, 6, 1, 12.6, 16.4, 2.0, 1.4, 1.3, 5.36, matWin, matConcrete, 1);
  for (const dx of [-10.5, -8.2, 8.2, 10.5]) {
    const dormer = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.3, 4), matRedRoof);
    dormer.position.set(dx, 16.2, 5.4);
    dormer.rotation.y = Math.PI / 4;
    g.add(dormer);
  }
}

// =========================================================================
// 6. 科技艺术楼（粉紫红五层教学楼 + 红色攒尖屋顶，还原 huitu_3.jpg & bili_046s）
// =========================================================================
function buildPinkScienceBuilding(
  g: THREE.Group,
  matPink: THREE.Material,
  matRedRoof: THREE.Material,
  matWhite: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 20, 15.2, 12, matPink, 0, 7.6, 0);
  // White horizontal floor trim lines
  for (let fl = 1; fl <= 5; fl++) {
    addBox(g, 20.3, 0.25, 12.3, matWhite, 0, fl * 3.0, 0);
  }
  addWindowGrid(g, 7, 5, 16.8, 1.8, 3.0, 1.5, 1.5, 6.04, matWin, matWhite, 1);
  addWindowGrid(g, 7, 5, 16.8, 1.8, 3.0, 1.5, 1.5, -6.04, matWin, matWhite, -1);

  // Signature Red Pyramid Roof Pavilion
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3.2, 4), matRedRoof);
  roof.position.set(0, 16.8, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);

  const sign = makeSignTexture({
    lines: ['科技艺术楼'],
    width: 384,
    height: 96,
    bg: '#9d2b53',
    color: '#fff7ed',
    fontSize: 54,
  });
  addSignPlane(g, 5.6, 1.3, sign, 0, 14.3, 6.18, 0, false);
}

// =========================================================================
// 7. 书香楼（拱形顶层窗 + 双红四角攒尖顶 + “精神家园 书香校园 幸福乐园”，还原 bili_074s）
// =========================================================================
function buildShuxiangBuilding(
  g: THREE.Group,
  matWhite: THREE.Material,
  matRedRoof: THREE.Material,
  matConcrete: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 22, 12.6, 11, matWhite, 0, 6.3, 0);
  // Lower 3 floors rectangular windows
  addWindowGrid(g, 9, 3, 19.2, 2.0, 3.0, 1.35, 1.65, 5.54, matWin, matConcrete, 1);
  // Top floor arched windows (exact match to bili_074s!)
  for (let i = 0; i < 9; i++) {
    const wx = -9.6 + i * 2.4;
    addBox(g, 1.35, 1.25, 0.2, matWin, wx, 10.6, 5.56);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.22, 12), matWin);
    arch.rotation.x = Math.PI / 2;
    arch.position.set(wx, 11.2, 5.56);
    g.add(arch);
  }
  // Twin Bright Red Pyramid Corner Roof Pavilions!
  for (const rx of [-8.8, 8.8]) {
    addBox(g, 3.8, 1.5, 3.8, matWhite, rx, 13.35, 3.2);
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(3.1, 2.4, 4), matRedRoof);
    pyr.position.set(rx, 15.2, 3.2);
    pyr.rotation.y = Math.PI / 4;
    g.add(pyr);
  }
  // Iconic Rooftop Red Steel Slogan "精神家园 书香校园 幸福乐园"
  const slogan = makeSignTexture({
    lines: ['精神家园  书香校园  幸福乐园'],
    width: 768,
    height: 112,
    color: '#c9231d',
    strokeColor: '#ffffff',
    fontSize: 48,
    transparent: true,
  });
  addSignPlane(g, 15.2, 2.1, slogan, 0, 13.7, 5.2, 0, true);
}

// =========================================================================
// 8. 老礼堂（古樟林下的青砖怀旧老礼堂，还原 bili_194s）
// =========================================================================
function buildOldHall(
  g: THREE.Group,
  matGreyBrick: THREE.Material,
  matDarkRoof: THREE.Material,
  matDarkRed: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 18, 8.4, 11, matGreyBrick, 0, 4.2, 0);
  // Sloped historic tiled gable roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 3.4, 4), matDarkRoof);
  roof.scale.set(1.25, 1, 0.8);
  roof.position.set(0, 10.0, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  addWindowGrid(g, 6, 2, 14.5, 2.5, 3.4, 1.5, 2.0, 5.55, matWin, matDarkRed, 1);
  const sign = makeSignTexture({
    lines: ['遂中老礼堂'],
    width: 384,
    height: 96,
    bg: '#6d231e',
    color: '#fde68a',
    fontSize: 54,
  });
  addSignPlane(g, 5.2, 1.2, sign, 0, 7.6, 5.65, 0, false);
}

// =========================================================================
// 9. 第二教学楼 / 第三教学楼（醒目砖红山墙 + 白色长廊六层高楼，还原 huitu_3.jpg）
// =========================================================================
function buildRedGableTeachingBlock(
  g: THREE.Group,
  w: number,
  d: number,
  h: number,
  label: string,
  matWhite: THREE.Material,
  matRed: THREE.Material,
  matDarkRoof: THREE.Material,
  matWin: THREE.Material,
): void {
  // Core white classroom volume
  addBox(g, w - 0.6, h, d, matWhite, 0, h / 2, 0);
  // Signature Bright Terracotta-Red Gable End Walls (huitu_3.jpg foreground!)
  addBox(g, 0.65, h + 0.4, d + 0.3, matRed, -w / 2, h / 2 + 0.2, 0);
  addBox(g, 0.65, h + 0.4, d + 0.3, matRed, w / 2, h / 2 + 0.2, 0);
  // Red rooftop cornice accent
  addBox(g, w + 0.4, 0.65, d + 0.3, matRed, 0, h + 0.3, 0);
  addBox(g, w - 1.2, 0.3, d - 1.0, matDarkRoof, 0, h + 0.15, 0);

  // Open corridor railings & classroom windows across 6 floors
  const floors = 6;
  const cols = Math.floor(w / 2.9);
  addWindowGrid(g, cols, floors, w - 4.2, 1.9, 2.95, 1.7, 1.45, d / 2 + 0.04, matWin, matWhite, 1);
  addWindowGrid(g, cols, floors, w - 4.2, 1.9, 2.95, 1.7, 1.45, -d / 2 - 0.04, matWin, matWhite, -1);

  for (let fl = 1; fl < floors; fl++) {
    addBox(g, w - 1.4, 0.95, 0.3, matWhite, 0, fl * 2.95 + 0.5, d / 2 + 0.22);
  }

  const sign = makeSignTexture({
    lines: [label],
    width: 448,
    height: 112,
    bg: '#b92c23',
    color: '#ffffff',
    fontSize: 64,
    letterSpacing: 8,
  });
  addSignPlane(g, 6.8, 1.5, sign, 0, h - 1.1, d / 2 + 0.32, 0, false);
}

// =========================================================================
// 10. 实验楼（红白配四层综合实验楼，位于一教东侧，还原 huitu_2.jpg & huitu_3.jpg）
// =========================================================================
function buildLabBuilding(
  g: THREE.Group,
  matRed: THREE.Material,
  matCream: THREE.Material,
  matDarkRoof: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 22, 13.4, 12.6, matRed, 0, 6.7, 0);
  // White horizontal band balconies
  for (let fl = 0; fl < 4; fl++) {
    addBox(g, 22.3, 1.0, 12.9, matCream, 0, 1.2 + fl * 3.2, 0);
  }
  addBox(g, 21.4, 0.3, 12.0, matDarkRoof, 0, 13.55, 0);
  addWindowGrid(g, 7, 4, 18.2, 2.2, 3.2, 1.7, 1.5, 6.46, matWin, matCream, 1);
  addWindowGrid(g, 7, 4, 18.2, 2.2, 3.2, 1.7, 1.5, -6.46, matWin, matCream, -1);

  const sign = makeSignTexture({
    lines: ['实 验 楼'],
    width: 384,
    height: 112,
    bg: '#f5f2eb',
    color: '#b8251e',
    fontSize: 66,
  });
  addSignPlane(g, 5.6, 1.4, sign, 0, 12.3, 6.55, 0, false);
}

// =========================================================================
// 11. 学生大食堂（浅青蓝外墙 + 银色弧形门廊雨棚 + 红字“食 堂”，还原 bili_190s & huitu_3）
// =========================================================================
function buildCanteenBuilding(
  g: THREE.Group,
  matMint: THREE.Material,
  matDarkRoof: THREE.Material,
  matSilver: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 28, 9.6, 20, matMint, 0, 4.8, 0);
  // Dark flat industrial roof + light silver parapet rim
  addBox(g, 28.4, 0.85, 20.4, matSilver, 0, 9.8, 0);
  addBox(g, 27.6, 0.3, 19.6, matDarkRoof, 0, 10.1, 0);

  // Curved silver-panel entrance canopy (exact signature of bili_190s!)
  addBox(g, 9.6, 1.25, 3.6, matSilver, 0, 4.4, 11.2);
  // Stainless steel entrance doors frame
  addBox(g, 7.6, 3.8, 0.4, matSilver, 0, 1.9, 10.05);
  addBox(g, 2.0, 3.1, 0.45, matWin, -2.2, 1.6, 10.1);
  addBox(g, 2.0, 3.1, 0.45, matWin, 0, 1.6, 10.1);
  addBox(g, 2.0, 3.1, 0.45, matWin, 2.2, 1.6, 10.1);

  // Iconic Red Characters "食    堂" standing atop curved canopy!
  const canteenSign = makeSignTexture({
    lines: ['食   堂'],
    width: 384,
    height: 128,
    color: '#d42019',
    strokeColor: '#ffffff',
    fontSize: 88,
    transparent: true,
  });
  addSignPlane(g, 5.8, 1.9, canteenSign, 0, 5.95, 12.1, 0, true);

  // White grid windows flanking doorway (2 stories) with authentic vertical security bars (bili_190s!)
  const matWhiteFrame = new THREE.MeshStandardMaterial({ color: 0xf4f7f9, roughness: 0.68 });
  for (const side of [-1, 1]) {
    for (const wy of [2.4, 6.8]) {
      addBox(g, 6.2, 2.6, 0.25, matWhiteFrame, side * 9.0, wy, 10.06);
      addBox(g, 5.7, 2.15, 0.3, matWin, side * 9.0, wy, 10.1);
      // Crisp white security grille muntins
      for (let m = -2; m <= 2; m++) {
        addBox(g, 0.08, 2.15, 0.34, matWhiteFrame, side * 9.0 + m * 1.1, wy, 10.14);
      }
      addBox(g, 5.7, 0.08, 0.34, matWhiteFrame, side * 9.0, wy, 10.14);
    }
  }
  addWindowGrid(g, 6, 2, 22, 2.4, 4.4, 2.4, 1.9, -10.06, matWin, matWhiteFrame, -1);
}

// =========================================================================
// 12. 蓝黄体育看台（蓝黄相间阶梯座位 + “阳光体育 健康第一”三联展板，还原 bili_018s）
// =========================================================================
function buildStadiumGrandstand(g: THREE.Group, matConcrete: THREE.Material): void {
  const matBlueSeat = new THREE.MeshStandardMaterial({ color: 0x1d72c2, roughness: 0.6 });
  const matYellowSeat = new THREE.MeshStandardMaterial({ color: 0xf0be24, roughness: 0.6 });

  // Low front walkway plinth + rear concrete support wall behind the top tier (never obscures seats!)
  addBox(g, 44.4, 0.45, 10.2, matConcrete, 0, 0.22, 0);
  addBox(g, 44.2, 5.4, 1.8, matConcrete, 0, 2.7, -4.1);
  // Left & Right concrete retaining end cheeks
  addBox(g, 0.6, 5.2, 10.0, matConcrete, -22.0, 2.6, 0);
  addBox(g, 0.6, 5.2, 10.0, matConcrete, 22.0, 2.6, 0);

  // Alternating Royal Blue & Golden Yellow Tiered Seating Sections matching bili_018s.jpg!
  const sections: Array<{ x: number; w: number; mat: THREE.Material }> = [
    { x: -18.5, w: 6.8, mat: matBlueSeat },
    { x: -11.5, w: 7.0, mat: matYellowSeat },
    { x: -4.5, w: 7.0, mat: matBlueSeat },
    { x: 2.5, w: 7.0, mat: matYellowSeat },
    { x: 9.5, w: 7.0, mat: matBlueSeat },
    { x: 17.5, w: 8.8, mat: matYellowSeat },
  ];

  for (const sec of sections) {
    for (let step = 0; step < 8; step++) {
      const sy = 0.65 + step * 0.58;
      const sz = 4.4 - step * 0.96;
      // Stepped solid riser + colored seat deck
      addBox(g, sec.w - 0.14, sy, 0.92, matConcrete, sec.x, sy * 0.5, sz);
      addBox(g, sec.w - 0.08, 0.26, 0.98, sec.mat, sec.x, sy + 0.12, sz + 0.04);
    }
  }

  // White access stairways dividing bleacher sections
  for (const sx of [-15.0, -8.0, 6.0, 13.0]) {
    for (let step = 0; step < 8; step++) {
      addBox(g, 0.9, 0.3, 0.98, matConcrete, sx, 0.72 + step * 0.58, 4.4 - step * 0.96);
    }
  }

  // Back wall billboard carrying "阳光体育 健康第一" & "江西省遂川中学运动会"!
  addBox(g, 34.4, 3.3, 0.6, matConcrete, 0, 6.95, -4.1);
  const bannerTex = makeStadiumBannerTexture();
  addSignPlane(g, 33.8, 3.0, bannerTex, 0, 6.95, -3.72, 0, false);
  addSignPlane(g, 33.8, 3.0, bannerTex, 0, 6.95, -4.48, Math.PI, false);
}

// =========================================================================
// 13 & 14. 浅蓝宿舍楼 / 红砖宿舍楼（还原 huitu_1 & huitu_3 江畔长条宿舍群）
// =========================================================================
function buildDormBlock(
  g: THREE.Group,
  w: number,
  d: number,
  h: number,
  label: string,
  matBody: THREE.Material,
  matTrim: THREE.Material,
  matDarkRoof: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, w, h, d, matBody, 0, h / 2, 0);
  addBox(g, w + 0.3, 0.55, d + 0.3, matTrim, 0, h + 0.2, 0);
  addBox(g, w - 0.8, 0.25, d - 0.8, matDarkRoof, 0, h + 0.35, 0);

  const cols = Math.floor(w / 2.8);
  addWindowGrid(g, cols, 5, w - 3.6, 2.0, 2.9, 1.5, 1.45, d / 2 + 0.04, matWin, matTrim, 1);
  addWindowGrid(g, cols, 5, w - 3.6, 2.0, 2.9, 1.5, 1.45, -d / 2 - 0.04, matWin, matTrim, -1);

  // Horizontal balcony rails on front face
  for (let fl = 1; fl < 5; fl++) {
    addBox(g, w - 0.8, 0.85, 0.28, matTrim, 0, fl * 2.9 + 0.45, d / 2 + 0.24);
  }
  const sign = makeSignTexture({
    lines: [label],
    width: 448,
    height: 96,
    bg: '#1e3a5f',
    color: '#f8fafc',
    fontSize: 52,
  });
  addSignPlane(g, 6.2, 1.25, sign, 0, h - 0.9, d / 2 + 0.36, 0, false);
}

// =========================================================================
// 15. 老水塔与经典“洗衣房”（还原 huitu_1 老水塔 + bili_186s 洗衣房大喇叭彩蛋）
// =========================================================================
function buildWaterTowerAndLaundry(
  g: THREE.Group,
  matConcrete: THREE.Material,
  matDarkRoof: THREE.Material,
  matWhite: THREE.Material,
  matSilver: THREE.Material,
): void {
  // Ground-floor nostalgic Laundry House ("洗衣房" from bili_186s!)
  addBox(g, 8.6, 4.2, 7.6, matConcrete, 0, 2.1, 0);
  addBox(g, 8.8, 0.4, 7.8, matDarkRoof, 0, 4.3, 0);

  const laundryTex = makeSignTexture({
    lines: ['洗  衣  房'],
    width: 384,
    height: 140,
    bg: '#1c7ed6',
    color: '#ef4444',
    strokeColor: '#ffffff',
    borderColor: '#40c057',
    fontSize: 78,
  });
  addSignPlane(g, 4.4, 1.55, laundryTex, 0, 3.2, 3.86, 0, false);
  // Classic horn loudspeaker beside the sign
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.72, 12, 1, true), matSilver);
  horn.position.set(-2.8, 3.3, 4.05);
  horn.rotation.x = Math.PI / 2;
  g.add(horn);

  // Iconic Tall Concrete 4-Pillar Water Tower rising above (huitu_1 & huitu_2!)
  for (const [px, pz] of [
    [-2.0, -2.0],
    [2.0, -2.0],
    [-2.0, 2.0],
    [2.0, 2.0],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 13.5, 8), matConcrete);
    leg.position.set(px, 10.6, pz);
    g.add(leg);
  }
  // Cross bracing rings
  for (const ry of [7.5, 11.2, 14.8]) {
    addBox(g, 4.6, 0.32, 4.6, matConcrete, 0, ry, 0);
  }
  // Elevated cylindrical water tank
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.0, 4.4, 16), matWhite);
  tank.position.set(0, 18.6, 0);
  g.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.4, 16), matDarkRoof);
  cap.position.set(0, 21.4, 0);
  g.add(cap);
}

// =========================================================================
// Rubble Ruin Mound (shown when a building collapses)
// =========================================================================
function buildRubbleMound(spec: LandmarkSpec): THREE.Group {
  const rg = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x4b4744, roughness: 0.96 });
  const mound = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(spec.width, spec.depth) * 0.42, 2.6, 9),
    baseMat,
  );
  mound.scale.set(
    spec.width / Math.max(spec.width, spec.depth),
    1,
    spec.depth / Math.max(spec.width, spec.depth),
  );
  mound.position.y = 1.0;
  mound.receiveShadow = true;
  rg.add(mound);

  // Scattered colored rubble slabs matching this specific building's facade!
  const count = 24;
  for (let i = 0; i < count; i++) {
    const col = spec.rubbleColors[i % spec.rubbleColors.length];
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.88 });
    const rw = 0.8 + ((i * 19) % 10) * 0.18;
    const rh = 0.45 + ((i * 13) % 7) * 0.14;
    const rd = 0.7 + ((i * 23) % 9) * 0.16;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), mat);
    const a = (i / count) * Math.PI * 2 + i * 0.37;
    const dist = 0.12 + ((i * 29) % 100) / 135;
    slab.position.set(
      Math.cos(a) * spec.width * 0.42 * dist,
      0.35 + (1 - dist) * 1.4,
      Math.sin(a) * spec.depth * 0.42 * dist,
    );
    slab.rotation.set(i * 0.6, i * 1.1, i * 0.4);
    slab.castShadow = true;
    slab.receiveShadow = true;
    rg.add(slab);
  }
  return rg;
}

// =========================================================================
// Campus Ground, Plazas, Track, Basketball Courts, Camphor Forest, Statues, River & Skyline
// =========================================================================
function buildGroundAndSurroundings(
  g: THREE.Group,
  colliders: ColliderBox[],
  flagMeshes: THREE.Mesh[],
  lampBulbs: THREE.MeshStandardMaterial[],
  matConcrete: THREE.Material,
  matStone: THREE.Material,
  matSilver: THREE.Material,
): THREE.Mesh {
  void flagMeshes;
  const matGrass = new THREE.MeshStandardMaterial({ color: 0x4b8f42, roughness: 0.94 });
  const matRoad = new THREE.MeshStandardMaterial({ color: 0x626a73, roughness: 0.9 });
  const matPinkWalk = new THREE.MeshStandardMaterial({ color: 0xc28a92, roughness: 0.85 });
  const matRedAxis = new THREE.MeshStandardMaterial({ color: 0xb6544a, roughness: 0.86 });

  // Broad terrain base
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), matGrass);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  g.add(ground);

  // ===== Central Assembly Square (中心升旗广场) =====
  const plazaTex = makePlazaPaverTexture(14, 14);
  const matPlaza = new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.84 });
  const centralPlaza = new THREE.Mesh(new THREE.PlaneGeometry(42, 46), matPlaza);
  centralPlaza.rotation.x = -Math.PI / 2;
  centralPlaza.position.set(-4, 0.03, -2);
  centralPlaza.receiveShadow = true;
  g.add(centralPlaza);

  // Red brick central axial walkway leading straight to 第一教学楼 stairs (baike_4.jpg!)
  const redAxis = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.2), matRedAxis);
  redAxis.rotation.x = -Math.PI / 2;
  redAxis.position.set(-2, 0.05, -4);
  redAxis.receiveShadow = true;
  g.add(redAxis);

  // South Main Gate Plaza (新南大门广场)
  const southPlaza = new THREE.Mesh(new THREE.PlaneGeometry(48, 46), matPlaza);
  southPlaza.rotation.x = -Math.PI / 2;
  southPlaza.position.set(-26, 0.03, 56);
  southPlaza.receiveShadow = true;
  g.add(southPlaza);

  // Main Campus Asphalt Avenues connecting all zones
  const roads: Array<[number, number, number, number]> = [
    [-4, 18, 130, 8], // Main E-W boulevard across south-center
    [-38, -16, 86, 8], // Old Gate -> Zonghelou -> Central Plaza E-W road
    [42, -4, 9, 92], // East N-S road (Lab / Canteen / Dorms / T2 / T3)
    [-26, 12, 8, 92], // West N-S road (South Gate -> Library -> Art/Science -> Stadium)
    [16, -34, 118, 7], // Northern riverside avenue
  ];
  for (const [rx, rz, rw, rd] of roads) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), matRoad);
    r.rotation.x = -Math.PI / 2;
    r.position.set(rx, 0.025, rz);
    r.receiveShadow = true;
    g.add(r);
  }

  // ===== 400m Standard Track & Striped Green Football Pitch (操场, bili_018s & huitu_3) =====
  const stadiumTex = makeStadiumFieldTexture();
  const stadium = new THREE.Mesh(
    new THREE.PlaneGeometry(68, 34),
    new THREE.MeshStandardMaterial({ map: stadiumTex, roughness: 0.88 }),
  );
  stadium.rotation.x = -Math.PI / 2;
  stadium.position.set(-64, 0.04, -78);
  stadium.receiveShadow = true;
  g.add(stadium);

  // Football goals at east & west ends of pitch
  const matGoal = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  for (const gx of [-84.5, -43.5]) {
    addBox(g, 0.16, 2.4, 0.16, matGoal, gx, 1.2, -81.5);
    addBox(g, 0.16, 2.4, 0.16, matGoal, gx, 1.2, -74.5);
    addBox(g, 0.16, 0.16, 7.2, matGoal, gx, 2.4, -78);
  }

  // ===== Green & Red Plastic Basketball Courts (还原 baike_2.jpg & huitu_3) =====
  const bballTex = makeBasketballCourtTexture();
  const matBball = new THREE.MeshStandardMaterial({ map: bballTex, roughness: 0.82 });
  const courtSpots: Array<[number, number, number, number]> = [
    [-74, -40, 22, 13], // West court beside track & Zonghelou
    [4, 52, 22, 13], // South court beside T2 & T3 (huitu_3 foreground!)
  ];
  for (const [cx, cz, cw, cd] of courtSpots) {
    const cmesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, cd), matBball);
    cmesh.rotation.x = -Math.PI / 2;
    cmesh.position.set(cx, 0.04, cz);
    cmesh.receiveShadow = true;
    g.add(cmesh);
    // Basketball hoop stands
    for (const side of [-1, 1]) {
      const hx = cx + side * (cw * 0.44);
      addBox(g, 0.25, 3.2, 0.25, new THREE.MeshStandardMaterial({ color: 0x16a34a }), hx, 1.6, cz);
      addBox(g, 0.12, 1.15, 1.8, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), hx - side * 0.5, 3.05, cz);
    }
  }

  // ===== Zonghelou Front Circular Flowerbed + Twin Busts + "开放的遂川中学 欢迎您" (bili_038s, 046s, 198s) =====
  const fbX = -54;
  const fbZ = -19;
  const pinkApron = new THREE.Mesh(new THREE.CircleGeometry(6.2, 24), matPinkWalk);
  pinkApron.rotation.x = -Math.PI / 2;
  pinkApron.position.set(fbX, 0.045, fbZ);
  g.add(pinkApron);
  const flowerRim = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.9, 0.55, 24), matConcrete);
  flowerRim.position.set(fbX, 0.28, fbZ);
  g.add(flowerRim);
  const flowerBush = new THREE.Mesh(
    new THREE.CylinderGeometry(3.3, 3.5, 0.75, 20),
    new THREE.MeshStandardMaterial({ color: 0x5ca633, roughness: 0.9 }),
  );
  flowerBush.position.set(fbX, 0.65, fbZ);
  g.add(flowerBush);

  // Twin White Marble Busts (Confucius & Scholar on Pedestals from bili_046s & 198s!)
  const matMarble = new THREE.MeshStandardMaterial({ color: 0xf6f7f9, roughness: 0.45 });
  for (const bx of [fbX - 7.8, fbX + 7.8]) {
    addBox(g, 1.25, 1.25, 1.25, matStone, bx, 0.62, fbZ - 2.6);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.7, 10), matMarble);
    torso.position.set(bx, 1.6, fbZ - 2.6);
    g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), matMarble);
    head.position.set(bx, 2.2, fbZ - 2.6);
    g.add(head);
  }

  // Stainless-Steel Welcome Plaque "开放的遂川中学 欢迎您" on green lawn beside Zonghelou (bili_038s.jpg!)
  const welcomeTex = makeSignTexture({
    lines: ['开放的遂川中学', '欢  迎  您'],
    width: 512,
    height: 256,
    bg: '#dce1e5',
    color: '#9b1c1c',
    borderColor: '#b45309',
    fontSize: 58,
  });
  addBox(g, 0.14, 2.6, 0.14, matSilver, -69, 1.3, -24.5);
  addBox(g, 0.14, 2.6, 0.14, matSilver, -65.2, 1.3, -24.5);
  addSignPlane(g, 4.0, 2.1, welcomeTex, -67.1, 1.65, -24.5, 0, false);

  // ===== Camphor Forest Circular Statue Plaza (古樟林先贤立像广场, bili_078s & 082s!) =====
  const stX = -20;
  const stZ = -18;
  const statRing = new THREE.Mesh(new THREE.CircleGeometry(5.2, 24), matConcrete);
  statRing.rotation.x = -Math.PI / 2;
  statRing.position.set(stX, 0.04, stZ);
  g.add(statRing);
  const statPedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 1.1, 12), matStone);
  statPedestal.position.set(stX, 0.55, stZ);
  g.add(statPedestal);
  const statBody = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.68, 2.8, 10), matConcrete);
  statBody.position.set(stX, 2.5, stZ);
  g.add(statBody);
  const statHead = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), matConcrete);
  statHead.position.set(stX, 4.25, stZ);
  g.add(statHead);

  // Shuxianglou Front Rockery & Twin Orange-Roof Bulletin Boards (bili_070s.jpg!)
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.65, 1),
    new THREE.MeshStandardMaterial({ color: 0x4b4a44, roughness: 0.95 }),
  );
  rock.scale.set(0.95, 1.35, 0.85);
  rock.position.set(-6.5, 1.3, -36.5);
  g.add(rock);
  const matOrangeRoof = new THREE.MeshStandardMaterial({ color: 0xc2612b, roughness: 0.72 });
  for (const bx of [-1.2, 5.2]) {
    addBox(g, 3.6, 1.6, 0.16, matConcrete, bx, 1.3, -35.8);
    addBox(g, 4.0, 0.2, 1.1, matOrangeRoof, bx, 2.25, -35.8);
  }

  // ===== Instanced Ancient Camphor Trees (百年古樟林) & Trimmed Plaza Hedges =====
  buildTreesAndHedges(g);

  // ===== Campus Streetlights (matching friend's video plaza lamps + warm night glow!) =====
  buildStreetlights(g, lampBulbs);

  // ===== Scenic Quanjiang River + Quanjiang Bridge + Distant Suichuan Skyline + Luoxiao Mountains =====
  const riverMesh = buildRiverAndHorizon(g);

  // Perimeter Campus Fence Wall (soft non-intrusive visual boundary)
  const matFence = new THREE.MeshStandardMaterial({ color: 0xcfd4db, roughness: 0.85 });
  addBox(g, 206, 2.1, 0.5, matFence, 1, 1.05, -96);
  addBox(g, 0.5, 2.1, 184, matFence, 104, 1.05, -4);
  addBox(g, 0.5, 2.1, 184, matFence, -102, 1.05, -4);
  void colliders;

  return riverMesh;
}

function buildTreesAndHedges(g: THREE.Group): void {
  // Camphor tree positions carefully curated around campus (dense west-center forest + avenues, zero overlap with plazas/buildings)
  const treeCoords: Array<[number, number, number]> = [
    // Ancient Camphor Forest (百年古樟林 west-center)
    [-25, -10, 1.25], [-17, -11, 1.15], [-27, -23, 1.3], [-14, -26, 1.2],
    [-28, -4, 1.3], [-25, 8, 1.2], [-44, -8, 1.15], [-46, 5, 1.25],
    [-46, 16, 1.2], [-34, 18, 1.15], [-38, -24, 1.1], [-12, -16, 1.05],
    // Tree-lined avenues & riverside camphors (keeping gates & Library facades clear!)
    [-64, -27, 1.1], [-76, -2, 1.1], [-76, -29, 1.1], [-66, 6, 1.15],
    [-58, 22, 1.2], [-48, 34, 1.15], [-60, 44, 1.2], [-31, 36, 1.1],
    [-52, 70, 1.15], [-19, 70, 1.15], [-4, 66, 1.1], [28, 66, 1.1],
    // Riverside northern lush belt
    [-86, -48, 1.2], [-30, -56, 1.25], [-14, -60, 1.3], [4, -62, 1.25],
    [16, -64, 1.2], [44, -62, 1.25], [76, -58, 1.2], [90, -48, 1.2],
    // East campus green belt around canteen & teaching buildings
    [46, 6, 1.1], [46, 24, 1.1], [66, 34, 1.15], [88, 28, 1.2],
    [88, -6, 1.15], [38, -28, 1.1], [10, -28, 1.05], [36, 14, 1.05],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.5, 4.4, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4e39, roughness: 0.92 });
  const crownGeo = new THREE.DodecahedronGeometry(3.0, 1);
  const crownMat1 = new THREE.MeshStandardMaterial({ color: 0x358c3a, roughness: 0.85 });
  const crownMat2 = new THREE.MeshStandardMaterial({ color: 0x4ca647, roughness: 0.82 });
  const crownMat3 = new THREE.MeshStandardMaterial({ color: 0x2b7530, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crownsA = new THREE.InstancedMesh(crownGeo, crownMat1, treeCoords.length);
  const crownsB = new THREE.InstancedMesh(crownGeo, crownMat2, treeCoords.length);
  const crownsC = new THREE.InstancedMesh(crownGeo, crownMat3, treeCoords.length);
  trunks.castShadow = true;
  crownsA.castShadow = true;
  crownsA.receiveShadow = true;

  const dummy = new THREE.Object3D();
  treeCoords.forEach(([x, z, s], i) => {
    dummy.position.set(x, 2.2 * s, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 5.4 * s, z);
    dummy.scale.set(s * 1.12, s * 0.84, s * 1.12);
    dummy.updateMatrix();
    crownsA.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + 1.15 * s, 6.3 * s, z - 0.85 * s);
    dummy.scale.set(s * 0.8, s * 0.68, s * 0.8);
    dummy.updateMatrix();
    crownsB.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x - 1.1 * s, 5.9 * s, z + 0.9 * s);
    dummy.scale.set(s * 0.75, s * 0.65, s * 0.75);
    dummy.updateMatrix();
    crownsC.setMatrixAt(i, dummy.matrix);
  });
  g.add(trunks, crownsA, crownsB, crownsC);

  // Clipped low boxwood hedges lining the Central Square (just like friend's video!)
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2d6e2e, roughness: 0.9 });
  const hedges: Array<[number, number, number, number]> = [
    [6.5, -18, 1.6, 12],
    [6.5, 11, 1.6, 12],
    [-20, 12, 12, 1.6],
    [-20, -10, 10, 1.6],
    [4, 21, 20, 1.6],
    [-46, 48, 1.6, 14],
    [-26, 48, 1.6, 14],
  ];
  for (const [hx, hz, hw, hd] of hedges) {
    const hm = new THREE.Mesh(new THREE.BoxGeometry(hw, 1.05, hd), hedgeMat);
    hm.position.set(hx, 0.52, hz);
    hm.castShadow = true;
    hm.receiveShadow = true;
    g.add(hm);
  }
}

function buildStreetlights(
  g: THREE.Group,
  lampBulbs: THREE.MeshStandardMaterial[],
): void {
  const matPole = new THREE.MeshStandardMaterial({ color: 0x1f2630, roughness: 0.45, metalness: 0.6 });
  const matBulb = new THREE.MeshStandardMaterial({
    color: 0xfff8e1,
    emissive: new THREE.Color(0xffd27d),
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  lampBulbs.push(matBulb);

  const spots: Array<[number, number]> = [
    [6, -10], [6, 2], [-14, -10], [-14, 10], [4, 16], [24, 16],
    [-24, 42], [-46, 42], [-36, 52], [-44, -11], [-62, -10],
    [44, -6], [44, 2], [44, 28], [16, -32], [-12, -32],
  ];
  for (const [lx, lz] of spots) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 8), matPole);
    pole.position.set(lx, 2.6, lz);
    pole.castShadow = true;
    g.add(pole);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.22, 0.55, 8), matBulb);
    head.position.set(lx, 5.35, lz);
    g.add(head);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.25, 8), matPole);
    cap.position.set(lx, 5.72, lz);
    g.add(cap);
  }
}

function buildRiverAndHorizon(g: THREE.Group): THREE.Mesh {
  // ===== Quanjiang River (泉江河) flowing across the north edge =====
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x3b8ea5,
    roughness: 0.18,
    metalness: 0.32,
  });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(520, 44), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -0.4, -126);
  g.add(river);

  // Riverbank embankment walls
  const matBank = new THREE.MeshStandardMaterial({ color: 0xaab2ba, roughness: 0.9 });
  addBox(g, 520, 2.2, 3.2, matBank, 0, -0.3, -103);
  addBox(g, 520, 2.2, 3.2, matBank, 0, -0.3, -149);

  // Quanjiang Bridge (泉江大桥 / 老铁桥) spanning the river on the NW side (huitu_3 upper-left!)
  addBox(g, 11, 1.4, 52, matBank, -84, 2.8, -126);
  for (let p = 0; p < 4; p++) {
    addBox(g, 9, 4.0, 1.6, matBank, -84, 0.8, -142 + p * 11);
  }

  // Iconic Suichuan Riverfront High-Rise Apartment Towers (huitu_1, huitu_2, huitu_3 right skyline!)
  const matTower = new THREE.MeshStandardMaterial({ color: 0xb69c8e, roughness: 0.85 });
  const matTowerWin = new THREE.MeshStandardMaterial({ color: 0x36434f, roughness: 0.45 });
  const towers: Array<[number, number, number, number, number]> = [
    [118, -82, 22, 58, 12],
    [144, -76, 20, 66, 12],
    [82, -168, 24, 52, 14],
    [114, -166, 22, 60, 14],
    [148, -162, 20, 54, 14],
    [40, -172, 20, 44, 12],
    [-10, -174, 22, 36, 12],
    [-52, -170, 20, 32, 12],
    [-124, -46, 18, 28, 14],
    [122, 24, 18, 34, 14],
  ];
  for (const [tx, tz, tw, th, td] of towers) {
    addBox(g, tw, th, td, matTower, tx, th / 2, tz);
    addBox(g, tw - 1.5, th - 4, td + 0.2, matTowerWin, tx, th / 2, tz);
  }

  // Distant Luoxiao / Jinggangshan Mountain Range Silhouette (罗霄山青黛群峰, huitu_1 & bili_018s!)
  const matMountain = new THREE.MeshStandardMaterial({
    color: 0x4f7896,
    roughness: 0.96,
  });
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    const dist = 235 + (i % 3) * 18;
    const radius = 58 + (i % 4) * 16;
    const height = 34 + ((i * 17) % 34);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), matMountain);
    peak.position.set(Math.cos(angle) * dist, height * 0.42, Math.sin(angle) * dist);
    g.add(peak);
  }

  return river;
}
