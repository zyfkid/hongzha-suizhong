import * as THREE from 'three';
import type { BuildingRuntime, ColliderBox, LandmarkSpec } from '../types';
import {
  makeArtReliefTexture,
  makeAsphaltRoadTexture,
  makeBasketballCourtTexture,
  makeGlassCurtainTexture,
  makePlazaPaverTexture,
  makeRichWindowTexture,
  makeSignTexture,
  makeStadiumBannerTexture,
  makeStadiumFieldTexture,
  makeTileWallTexture,
  makeZebraCrossingTexture,
} from '../engine/textures';
import { CAMPUS_LANDMARKS, CAMPUS_RAMPS } from './campusData';

export interface BuiltCampus {
  buildings: BuildingRuntime[];
  colliders: ColliderBox[];
  flagMeshes: THREE.Mesh[];
  lampBulbs: THREE.MeshStandardMaterial[];
  foliageMats: THREE.MeshStandardMaterial[];
  groundGrassMat: THREE.MeshStandardMaterial;
  snowPropsGroup: THREE.Group;
  riverMesh: THREE.Mesh;
  groundGroup: THREE.Group;
  allHitTargets: THREE.Object3D[];
}

/**
 * 构建高精细度实景版《江西省遂川中学》3D 校园世界
 * 全面升级多格反光窗格、立面线脚柱廊、大理石升旗台、广场黄线与石球桩、飞车跳台、樱花/雪景季节系统
 */
export function buildSuichuanCampus(scene: THREE.Scene): BuiltCampus {
  const groundGroup = new THREE.Group();
  groundGroup.name = 'campus-ground';
  scene.add(groundGroup);

  const colliders: ColliderBox[] = [];
  const flagMeshes: THREE.Mesh[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  const foliageMats: THREE.MeshStandardMaterial[] = [];

  // ===== High-Craft Procedural Materials =====
  const whiteTileTex = makeTileWallTexture('#f5f6f8', '#d7dce3', 10, 20, 3, 3);
  const creamWallTex = makeTileWallTexture('#f2ead9', '#dad0b8', 8, 16, 3, 3);
  const redBrickTex = makeTileWallTexture('#c93d2d', '#982c20', 8, 16, 3, 3, true);
  const skyBlueTex = makeTileWallTexture('#a7daf0', '#84bed9', 10, 18, 3, 3);
  const mintCyanTex = makeTileWallTexture('#b5eaec', '#8accd0', 10, 14, 3, 2);
  const rosePinkTex = makeTileWallTexture('#cf7698', '#ab5979', 10, 18, 3, 3);
  const greyBrickTex = makeTileWallTexture('#8f969c', '#6c7278', 8, 16, 3, 2, true);
  const stonePlinthTex = makeTileWallTexture('#6d757e', '#4b525a', 6, 12, 4, 1);

  const emeraldGlassTex = makeGlassCurtainTexture('#247076', '#56b5af', 6, 8);
  const darkBlueGlassTex = makeGlassCurtainTexture('#1d4f7a', '#3f84bd', 5, 6);
  const richWindowTex = makeRichWindowTexture(3, 2, '#28313b', '#7db3d6', '#29485c');
  const richWindowWideTex = makeRichWindowTexture(4, 2, '#2d3742', '#82b9dc', '#2c4c60');
  const artReliefTex = makeArtReliefTexture();

  const matWhiteTile = new THREE.MeshStandardMaterial({ map: whiteTileTex, roughness: 0.72 });
  const matCream = new THREE.MeshStandardMaterial({ map: creamWallTex, roughness: 0.76 });
  const matRedBrick = new THREE.MeshStandardMaterial({ map: redBrickTex, roughness: 0.72 });
  const matDarkRed = new THREE.MeshStandardMaterial({ color: 0x82241f, roughness: 0.62 });
  const matOrangeCanopy = new THREE.MeshStandardMaterial({ color: 0xd65b36, roughness: 0.62 });
  const matSkyBlue = new THREE.MeshStandardMaterial({ map: skyBlueTex, roughness: 0.74 });
  const matMintCyan = new THREE.MeshStandardMaterial({ map: mintCyanTex, roughness: 0.72 });
  const matRosePink = new THREE.MeshStandardMaterial({ map: rosePinkTex, roughness: 0.74 });
  const matGreyBrick = new THREE.MeshStandardMaterial({ map: greyBrickTex, roughness: 0.86 });
  const matStonePlinth = new THREE.MeshStandardMaterial({ map: stonePlinthTex, roughness: 0.88 });
  const matConcrete = new THREE.MeshStandardMaterial({ color: 0xdce0e6, roughness: 0.78 });
  const matDarkRoof = new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.86 });
  const matRedRoof = new THREE.MeshStandardMaterial({ color: 0xd6362c, roughness: 0.6 });
  const matSilverMetal = new THREE.MeshStandardMaterial({
    color: 0xe8eff6,
    metalness: 0.58,
    roughness: 0.22,
  });
  const matEmeraldGlass = new THREE.MeshStandardMaterial({
    map: emeraldGlassTex,
    roughness: 0.14,
    metalness: 0.34,
  });
  const matBlueGlass = new THREE.MeshStandardMaterial({
    map: darkBlueGlassTex,
    roughness: 0.14,
    metalness: 0.4,
  });

  // ===== 1. Ground, Plazas, Yellow Grid Lines, Bollards, Ramps, Sports Field, Seasonal Props, River =====
  const env = buildGroundAndSurroundings(
    groundGroup,
    flagMeshes,
    lampBulbs,
    foliageMats,
    matConcrete,
    matStonePlinth,
    matSilverMetal,
  );

  // ===== 2. Build all 16 High-Detail Destructible Suichuan Landmarks =====
  const buildings: BuildingRuntime[] = [];
  const allHitTargets: THREE.Object3D[] = [];

  for (const spec of CAMPUS_LANDMARKS) {
    const windowMaterials: THREE.MeshStandardMaterial[] = [];
    const makeWindowMat = (wide = false) => {
      const m = new THREE.MeshStandardMaterial({
        map: wide ? richWindowWideTex : richWindowTex,
        roughness: 0.18,
        metalness: 0.28,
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
          makeWindowMat(false),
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
          makeWindowMat(false),
        );
        break;
      case 'south-gate':
        buildSouthGate(group, matConcrete, matBlueGlass, matRedBrick, matSilverMetal, flagMeshes);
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
          makeWindowMat(true),
        );
        break;
      case 'art-science':
        buildPinkScienceBuilding(
          group,
          matRosePink,
          matRedRoof,
          matWhiteTile,
          makeWindowMat(false),
        );
        break;
      case 'shuxianglou':
        buildShuxiangBuilding(
          group,
          matWhiteTile,
          matRedRoof,
          matConcrete,
          makeWindowMat(false),
        );
        break;
      case 'old-hall':
        buildOldHall(group, matGreyBrick, matDarkRoof, matDarkRed, makeWindowMat(false));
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
          makeWindowMat(true),
        );
        break;
      case 'lab-building':
        buildLabBuilding(group, matRedBrick, matCream, matDarkRoof, makeWindowMat(true));
        break;
      case 'canteen':
        buildCanteenBuilding(
          group,
          matMintCyan,
          matDarkRoof,
          matSilverMetal,
          makeWindowMat(true),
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
          makeWindowMat(false),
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
          makeWindowMat(false),
        );
        break;
      case 'water-tower':
        buildWaterTowerAndLaundry(group, matConcrete, matDarkRoof, matWhiteTile, matSilverMetal);
        break;
    }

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

    const rubbleGroup = buildRubbleMound(spec);
    rubbleGroup.position.set(spec.x, 0, spec.z);
    rubbleGroup.rotation.y = spec.rotY;
    rubbleGroup.visible = false;
    scene.add(rubbleGroup);

    const rotated = Math.abs(Math.sin(spec.rotY)) > 0.7;
    const halfX = (rotated ? spec.depth : spec.width) * 0.5;
    const halfZ = (rotated ? spec.width : spec.depth) * 0.5;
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
    foliageMats,
    groundGrassMat: env.grassMat,
    snowPropsGroup: env.snowPropsGroup,
    riverMesh: env.riverMesh,
    groundGroup,
    allHitTargets,
  };
}

// =========================================================================
// Architectural Primitives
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
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  parent.add(mesh);
  return mesh;
}

/**
 * 立体凹窗 + 窗台线脚 + 反光玻璃窗格绘制器
 */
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
      // Outer surround & protruding bottom concrete sill
      addBox(parent, winW + 0.24, winH + 0.2, 0.16, frameMat, wx, wy, zPos);
      addBox(parent, winW + 0.34, 0.12, 0.28, frameMat, wx, wy - winH / 2 - 0.08, zPos + facing * 0.06);
      // Reflective multi-pane window glass
      addBox(parent, winW, winH, 0.14, winMat, wx, wy, zPos + facing * 0.05);
    }
  }
}

// =========================================================================
// 1. 第一教学楼（高精版：中空门厅 + 球顶大理石升旗台 + 银色天文台圆顶 + 柱廊 + 标语）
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
  const matTerracottaTrim = new THREE.MeshStandardMaterial({ color: 0xbd4331, roughness: 0.68 });
  const matRedCarpet = new THREE.MeshStandardMaterial({ color: 0xa22e28, roughness: 0.82 });
  const matMarble = new THREE.MeshStandardMaterial({ color: 0xeaece9, roughness: 0.55 });

  // Split left/right elevated stone plinths so the central portal stays genuinely OPEN pass-through!
  addBox(g, 12.2, 2.2, 11.4, matStone, -10.4, 1.1, 6.2);
  addBox(g, 12.2, 2.2, 11.4, matStone, 10.4, 1.1, 6.2);
  addBox(g, 8.6, 2.2, 10.8, matMarble, 0, 1.1, 6.2); // Elevated central portal floor deck

  // Grand central red-carpet staircase leading up into open archway
  for (let s = 0; s < 8; s++) {
    const sy = 0.14 + s * 0.27;
    const sz = 15.8 - s * 0.5;
    addBox(g, 7.6, 0.27, 0.56, matMarble, 0, sy, sz);
    addBox(g, 3.2, 0.28, 0.57, matRedCarpet, 0, sy + 0.01, sz);
  }
  addBox(g, 0.45, 1.35, 4.4, matTerracottaTrim, -4.0, 1.55, 13.8);
  addBox(g, 0.45, 1.35, 4.4, matTerracottaTrim, 4.0, 1.55, 13.8);

  // Left & Right White Roman Arched Colonnades with crisp dark arch recesses
  const matArchShade = new THREE.MeshStandardMaterial({ color: 0x454f59, roughness: 0.92 });
  for (const side of [-1, 1]) {
    const cx = side * 10.5;
    addBox(g, 11.6, 0.65, 3.2, matWhite, cx, 5.25, 10.4);
    addBox(g, 11.8, 0.22, 3.5, matTerracottaTrim, cx, 5.65, 10.4);
    addBox(g, 11.6, 0.72, 0.28, matTerracottaTrim, cx, 2.6, 11.8);
    // Recessed corridor backdrop behind colonnade arches
    addBox(g, 11.2, 2.8, 0.3, matArchShade, cx, 3.6, 9.2);
    for (let i = 0; i < 6; i++) {
      const px = cx - 5.2 + i * 2.08;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.85, 12), matWhite);
      col.position.set(px, 3.62, 11.4);
      g.add(col);
      if (i < 5) {
        addBox(g, 1.85, 0.45, 0.34, matWhite, px + 1.04, 4.78, 11.4);
      }
    }
  }

  // Central Open-Through Portal Pillars & Curved Silver Canopy
  for (const px of [-3.5, 3.5]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 4.3, 14), matSilver);
    pillar.position.set(px, 4.35, 10.8);
    g.add(pillar);
    const rearPillar = pillar.clone();
    rearPillar.position.z = 5.4;
    g.add(rearPillar);
  }
  addBox(g, 11.0, 1.15, 4.5, matSilver, 0, 6.45, 10.6);
  const canopyBannerTex = makeSignTexture({
    lines: ['堂堂正正做人  踏踏实实做事'],
    width: 512,
    height: 64,
    bg: '#b9241e',
    color: '#ffe082',
    fontSize: 30,
  });
  addSignPlane(g, 7.8, 0.72, canopyBannerTex, 0, 6.38, 12.88, 0, false);

  const titleTex = makeSignTexture({
    lines: ['第一教学楼'],
    width: 512,
    height: 128,
    color: '#c9261d',
    strokeColor: '#fff5e0',
    fontSize: 84,
    letterSpacing: 14,
    transparent: true,
  });
  addSignPlane(g, 8.8, 1.85, titleTex, 0, 7.85, 12.45, 0, true);

  // Central 5-Story Tower Core (above the open ground-floor portal, y = 6.6..17.8)
  addBox(g, 10.4, 11.2, 6.4, matCream, 0, 12.2, 7.2);
  addBox(g, 11.0, 0.9, 6.8, matTerracottaTrim, 0, 17.4, 7.2);
  addBox(g, 11.2, 0.32, 7.0, matWhite, 0, 17.95, 7.2);

  // Fluted vertical pilasters on central tower
  for (const px of [-5.1, -2.9, 2.9, 5.1]) {
    addBox(g, 0.42, 11.2, 0.42, matWhite, px, 12.2, 10.35);
  }

  // Curved Emerald-Green Glass Curtain Wall Bay
  const bayGeo = new THREE.CylinderGeometry(3.4, 3.4, 4.7, 22, 1, false, -Math.PI * 0.36, Math.PI * 0.72);
  const bayMesh = new THREE.Mesh(bayGeo, matGlass);
  bayMesh.position.set(0, 13.7, 8.5);
  g.add(bayMesh);

  // Twin Red-and-White Art Relief Panels
  const matRelief = new THREE.MeshStandardMaterial({ map: artReliefTex, roughness: 0.55 });
  addBox(g, 2.05, 3.45, 0.28, matRelief, -4.1, 13.85, 10.38);
  addBox(g, 2.05, 3.45, 0.28, matRelief, 4.1, 13.85, 10.38);

  // Reflective Multi-Pane Windows on Central Tower
  addWindowGrid(g, 4, 2, 7.4, 8.6, 2.25, 1.35, 1.4, 10.36, matWin, matWhite, 1);
  addWindowGrid(g, 5, 1, 8.4, 16.35, 2.0, 1.2, 1.18, 10.36, matWin, matWhite, 1);

  // Symmetrical Curved Side Wings + Outer Slogan Pylons
  for (const side of [-1, 1]) {
    addBox(g, 6.2, 13.8, 6.4, matCream, side * 8.1, 9.1, 6.5);
    addBox(g, 5.8, 9.8, 0.38, matGlass, side * 8.1, 10.7, 9.76);
    for (let fl = 0; fl < 4; fl++) {
      addBox(g, 6.1, 0.28, 0.52, matTerracottaTrim, side * 8.1, 6.8 + fl * 2.6, 9.82);
    }

    addBox(g, 5.4, 14.2, 8.2, matCream, side * 13.8, 9.3, 7.4);
    addBox(g, 5.9, 0.55, 8.7, matWhite, side * 13.8, 16.5, 7.4);
    addBox(g, 5.8, 0.24, 8.6, matTerracottaTrim, side * 13.8, 16.1, 7.4);
    for (let fl = 0; fl < 4; fl++) {
      addBox(g, 1.35, 1.85, 0.4, matWin, side * 10.8, 7.0 + fl * 2.55, 11.45);
    }

    const sloganLines =
      side < 0
        ? ['少年智则国智', '少年富则国富', '少年强则国强', '少年独立则国独立', '少年自由则国自由']
        : ['播种一种行为', '收获一种习惯', '播种一种习惯', '收获一种性格', '收获一种命运'];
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

  // ===== Iconic Stepped Cupola + RIBBED SILVER OBSERVATORY DOME =====
  addBox(g, 7.4, 2.2, 5.2, matWhite, 0, 18.9, 7.2);
  addBox(g, 2.4, 1.35, 0.22, matWin, -1.75, 18.8, 9.84);
  addBox(g, 2.4, 1.35, 0.22, matWin, 1.75, 18.8, 9.84);
  const cupolaSignTex = makeSignTexture({
    lines: ['格   物'],
    width: 256,
    height: 96,
    color: '#d9ab38',
    strokeColor: '#5c410d',
    fontSize: 56,
    transparent: true,
  });
  addSignPlane(g, 4.8, 1.2, cupolaSignTex, 0, 19.75, 9.95, 0, true);

  addBox(g, 5.8, 0.85, 4.5, matCream, 0, 20.4, 7.2);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.28, 1.28, 24), matWhite);
  drum.position.set(0, 21.4, 7.2);
  g.add(drum);
  const redRing = new THREE.Mesh(new THREE.CylinderGeometry(2.26, 2.26, 0.22, 24), matRed);
  redRing.position.set(0, 21.95, 7.2);
  g.add(redRing);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.26, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
    matSilver,
  );
  dome.position.set(0, 22.0, 7.2);
  g.add(dome);
  const slit = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.18, 8, 24, Math.PI), matSilver);
  slit.position.set(0, 22.0, 7.2);
  slit.rotation.y = Math.PI / 2;
  g.add(slit);

  // Rear U-Shaped 5-Story Classroom Wings
  for (const side of [-1, 1]) {
    addBox(g, 8.6, 15.6, 17.5, matWhite, side * 12.0, 7.8, -4.5);
    addBox(g, 9.1, 0.5, 18.0, matConcreteStrip(), side * 12.0, 15.8, -4.5);
    for (let fl = 0; fl < 5; fl++) {
      for (let w = 0; w < 6; w++) {
        const wz = -11.5 + w * 2.8;
        const wy = 2.4 + fl * 2.9;
        addBox(g, 0.25, 1.75, 1.6, matWin, side * 16.35, wy, wz);
      }
    }
  }
  addBox(g, 15.4, 13.5, 5.2, matWhite, 0, 8.8, -10.5);

  // ===== Tiered Marble Flagpole Platform with Spherical-Finial Balustrades! =====
  const fpX = 7.4;
  const fpZ = 15.0;
  // 3 stepped marble tiers
  addBox(g, 5.4, 0.28, 4.6, matMarble, fpX, 0.14, fpZ);
  addBox(g, 4.8, 0.28, 4.0, matMarble, fpX, 0.42, fpZ);
  addBox(g, 4.2, 0.34, 3.4, matMarble, fpX, 0.72, fpZ);
  // Front stair approach with marble side cheek walls
  for (let s = 0; s < 3; s++) {
    addBox(g, 1.6, 0.28, 0.36, matMarble, fpX, 0.14 + s * 0.26, fpZ + 2.35 - s * 0.34);
  }
  // Balustrade parapet walls + iconic carved marble spheres on corner posts!
  addBox(g, 4.1, 0.62, 0.18, matMarble, fpX, 1.2, fpZ - 1.62);
  addBox(g, 0.18, 0.62, 3.3, matMarble, fpX - 2.02, 1.2, fpZ);
  addBox(g, 0.18, 0.62, 3.3, matMarble, fpX + 2.02, 1.2, fpZ);
  for (const [bx, bz] of [
    [-2.02, -1.62], [0, -1.62], [2.02, -1.62],
    [-2.02, 0], [2.02, 0], [-2.02, 1.62], [2.02, 1.62],
  ]) {
    addBox(g, 0.28, 0.74, 0.28, matMarble, fpX + bx, 1.26, fpZ + bz);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), matMarble);
    orb.position.set(fpX + bx, 1.76, fpZ + bz);
    g.add(orb);
  }

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 12.8, 12), matSilver);
  pole.position.set(fpX, 7.2, fpZ);
  g.add(pole);

  const flagTex = makeFlagTexture();
  const flagGeo = new THREE.PlaneGeometry(2.7, 1.78, 12, 4);
  const flagMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
    roughness: 0.62,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(fpX + 1.38, 12.6, fpZ);
  flagMesh.userData.isFlag = true;
  g.add(flagMesh);
  flagMeshes.push(flagMesh);
}

function matConcreteStrip(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x77808b, roughness: 0.88 });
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
// 2. 图书馆
// =========================================================================
function buildLibraryBuilding(
  g: THREE.Group,
  matWhite: THREE.Material,
  matRed: THREE.Material,
  matGlass: THREE.Material,
  matConcrete: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 24, 18.0, 14, matWhite, 0, 9.0, 0);
  // Crisp floor cornice stringcourses
  for (let fl = 1; fl <= 6; fl++) {
    addBox(g, 24.4, 0.24, 14.3, matWhite, 0, fl * 2.95, 0);
  }

  for (const dir of [-1, 1]) {
    const zf = dir * 7.05;
    addBox(g, 7.6, 16.4, 0.35, matRed, -7.2, 8.8, zf);
    addBox(g, 7.6, 16.4, 0.35, matRed, 7.2, 8.8, zf);
    addBox(g, 6.8, 13.8, 0.42, matGlass, 0, 7.8, zf);

    addBox(g, 7.2, 2.35, 0.48, matWhite, 0, 16.1, zf);
    const libSign = makeSignTexture({
      lines: ['图 书 馆'],
      width: 384,
      height: 112,
      color: '#b8251e',
      fontSize: 72,
      transparent: true,
    });
    addSignPlane(g, 6.2, 1.8, libSign, 0, 16.1, zf + dir * 0.28, dir < 0 ? Math.PI : 0, true);

    const rightPanel = new THREE.Group();
    rightPanel.position.x = 7.2;
    addWindowGrid(rightPanel, 3, 5, 5.2, 3.0, 2.9, 1.18, 1.62, zf + dir * 0.16, matWin, matWhite, dir);
    g.add(rightPanel);
    const leftPanel = new THREE.Group();
    leftPanel.position.x = -7.2;
    addWindowGrid(leftPanel, 3, 5, 5.2, 3.0, 2.9, 1.18, 1.62, zf + dir * 0.16, matWin, matWhite, dir);
    g.add(leftPanel);
  }

  // White Open Concrete Rooftop Pergola Frame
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
// 3. 新南大门
// =========================================================================
function buildSouthGate(
  g: THREE.Group,
  matStone: THREE.Material,
  matBlueGlass: THREE.Material,
  matRed: THREE.Material,
  matSilver: THREE.Material,
  flagMeshes: THREE.Mesh[],
): void {
  const matLightStone = new THREE.MeshStandardMaterial({ color: 0xe3e4e6, roughness: 0.7 });
  const matDarkGranite = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.52 });
  const matBoulder = new THREE.MeshStandardMaterial({ color: 0xc2954e, roughness: 0.9 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.32, metalness: 0.5 });

  addBox(g, 14.4, 2.45, 1.85, matLightStone, 0, 7.65, 0);
  addBox(g, 14.8, 0.28, 2.1, matStone, 0, 8.95, 0);
  for (const side of [-1, 1]) {
    const wingBeam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.45, 1.85), matLightStone);
    wingBeam.position.set(side * 9.5, 7.65, 0.55);
    wingBeam.rotation.y = -side * 0.2;
    g.add(wingBeam);
  }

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

  for (const side of [-1, 1]) {
    addBox(g, 5.4, 6.8, 3.2, matLightStone, side * 9.4, 3.4, 0.9);
    addBox(g, 1.3, 6.4, 2.8, matDarkGranite, side * 6.5, 3.2, 0.6);
    const booth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 6.2, 14), matBlueGlass);
    booth.position.set(side * 5.7, 3.1, 0.5);
    g.add(booth);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 6.6, 14), matStone);
    col.position.set(side * 3.8, 3.3, 0.2);
    g.add(col);
    addBox(g, 0.42, 4.8, 0.14, matRed, side * 3.8, 3.3, 0.72);
  }

  for (const lx of [-2.4, -0.8, 0.8, 2.4]) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), matRed);
    lantern.scale.set(1, 0.82, 1);
    lantern.position.set(lx, 6.0, 0.4);
    g.add(lantern);
    addBox(g, 0.08, 0.45, 0.08, matGold, lx, 5.5, 0.4);
  }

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

  // "立德树人" Landscape Boulder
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
// 4. 老校门
// =========================================================================
function buildOldGate(
  g: THREE.Group,
  matWhiteTile: THREE.Material,
  matBurgundy: THREE.Material,
  matRed: THREE.Material,
  matSilver: THREE.Material,
): void {
  addBox(g, 19.2, 2.2, 3.4, matWhiteTile, 0, 6.7, 0);
  addBox(g, 19.6, 0.24, 3.6, matBurgundy, 0, 7.9, 0);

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

  for (const side of [-1, 1]) {
    addBox(g, 4.8, 5.6, 2.6, matWhiteTile, side * 7.1, 2.8, 0);
    addBox(g, 0.9, 5.6, 2.9, matBurgundy, side * 4.5, 2.8, 0);
    addBox(g, 0.7, 5.6, 2.9, matBurgundy, side * 9.5, 2.8, 0);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 5.5, 14), matWhiteTile);
    col.position.set(side * 2.9, 2.75, 0.6);
    g.add(col);
    const scroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.47, 0.47, 4.1, 14, 1, true, -0.9, 1.8),
      matRed,
    );
    scroll.position.set(side * 2.9, 2.75, 0.6);
    g.add(scroll);
  }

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
// 5. 综合楼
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
  addBox(g, 26, 15.6, 12.5, matWhite, 0, 7.8, 0);
  addBox(g, 26.4, 0.35, 12.9, matConcrete, 0, 15.65, 0);
  addBox(g, 6.4, 9.6, 0.5, matGlass, 0, 8.6, 6.2);

  for (const side of [-1, 1]) {
    addBox(g, 0.55, 10.0, 0.7, matRed, side * 3.4, 8.6, 6.35);
    for (let step = 0; step < 3; step++) {
      addBox(g, 1.4, 0.36, 0.65, matRed, side * 3.85, 5.8 + step * 2.5, 6.35);
    }
  }

  addBox(g, 9.2, 1.45, 4.4, matOrangeCanopy, 0, 4.5, 7.8);
  addBox(g, 0.75, 4.0, 0.75, matRed, -3.2, 2.0, 9.2);
  addBox(g, 0.75, 4.0, 0.75, matRed, 3.2, 2.0, 9.2);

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

  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.x = side * 8.4;
    addWindowGrid(wing, 4, 4, 7.6, 3.0, 3.1, 1.42, 1.65, 6.28, matWin, matConcrete, 1);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        addBox(wing, 0.72, 0.48, 0.34, matConcrete, -3.8 + c * 2.53, 1.85 + r * 3.1, 6.42);
      }
    }
    g.add(wing);
  }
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
// 6. 科技艺术楼
// =========================================================================
function buildPinkScienceBuilding(
  g: THREE.Group,
  matPink: THREE.Material,
  matRedRoof: THREE.Material,
  matWhite: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 20, 15.2, 12, matPink, 0, 7.6, 0);
  for (let fl = 1; fl <= 5; fl++) {
    addBox(g, 20.4, 0.28, 12.4, matWhite, 0, fl * 3.0, 0);
  }
  addWindowGrid(g, 7, 5, 16.8, 1.8, 3.0, 1.5, 1.5, 6.04, matWin, matWhite, 1);
  addWindowGrid(g, 7, 5, 16.8, 1.8, 3.0, 1.5, 1.5, -6.04, matWin, matWhite, -1);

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
  addSignPlane(g, 5.6, 1.3, sign, 0, 14.3, 6.22, 0, false);
}

// =========================================================================
// 7. 书香楼
// =========================================================================
function buildShuxiangBuilding(
  g: THREE.Group,
  matWhite: THREE.Material,
  matRedRoof: THREE.Material,
  matConcrete: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 22, 12.6, 11, matWhite, 0, 6.3, 0);
  addBox(g, 22.5, 0.35, 11.4, matConcrete, 0, 12.65, 0);
  addWindowGrid(g, 9, 3, 19.2, 2.0, 3.0, 1.38, 1.65, 5.54, matWin, matConcrete, 1);
  for (let i = 0; i < 9; i++) {
    const wx = -9.6 + i * 2.4;
    addBox(g, 1.38, 1.25, 0.2, matWin, wx, 10.6, 5.56);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.69, 0.22, 12), matWin);
    arch.rotation.x = Math.PI / 2;
    arch.position.set(wx, 11.2, 5.56);
    g.add(arch);
  }
  for (const rx of [-8.8, 8.8]) {
    addBox(g, 3.8, 1.5, 3.8, matWhite, rx, 13.35, 3.2);
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(3.1, 2.4, 4), matRedRoof);
    pyr.position.set(rx, 15.2, 3.2);
    pyr.rotation.y = Math.PI / 4;
    g.add(pyr);
  }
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
// 8. 老礼堂
// =========================================================================
function buildOldHall(
  g: THREE.Group,
  matGreyBrick: THREE.Material,
  matDarkRoof: THREE.Material,
  matDarkRed: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 18, 8.4, 11, matGreyBrick, 0, 4.2, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 3.4, 4), matDarkRoof);
  roof.scale.set(1.25, 1, 0.8);
  roof.position.set(0, 10.0, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  addWindowGrid(g, 6, 2, 14.5, 2.5, 3.4, 1.55, 2.0, 5.55, matWin, matDarkRed, 1);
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
// 9. 第二教学楼 / 第三教学楼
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
  addBox(g, w - 0.6, h, d, matWhite, 0, h / 2, 0);
  addBox(g, 0.68, h + 0.4, d + 0.32, matRed, -w / 2, h / 2 + 0.2, 0);
  addBox(g, 0.68, h + 0.4, d + 0.32, matRed, w / 2, h / 2 + 0.2, 0);
  addBox(g, w + 0.4, 0.65, d + 0.35, matRed, 0, h + 0.3, 0);
  addBox(g, w - 1.2, 0.3, d - 1.0, matDarkRoof, 0, h + 0.15, 0);

  const floors = 6;
  const cols = Math.floor(w / 2.9);
  addWindowGrid(g, cols, floors, w - 4.2, 1.9, 2.95, 1.78, 1.5, d / 2 + 0.04, matWin, matWhite, 1);
  addWindowGrid(g, cols, floors, w - 4.2, 1.9, 2.95, 1.78, 1.5, -d / 2 - 0.04, matWin, matWhite, -1);

  for (let fl = 1; fl < floors; fl++) {
    addBox(g, w - 1.4, 0.92, 0.34, matWhite, 0, fl * 2.95 + 0.48, d / 2 + 0.24);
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
  addSignPlane(g, 6.8, 1.5, sign, 0, h - 1.1, d / 2 + 0.36, 0, false);
}

// =========================================================================
// 10. 实验楼
// =========================================================================
function buildLabBuilding(
  g: THREE.Group,
  matRed: THREE.Material,
  matCream: THREE.Material,
  matDarkRoof: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 22, 13.4, 12.6, matRed, 0, 6.7, 0);
  for (let fl = 0; fl < 4; fl++) {
    addBox(g, 22.4, 1.0, 13.0, matCream, 0, 1.2 + fl * 3.2, 0);
  }
  addBox(g, 21.4, 0.3, 12.0, matDarkRoof, 0, 13.55, 0);
  addWindowGrid(g, 7, 4, 18.2, 2.2, 3.2, 1.75, 1.55, 6.48, matWin, matCream, 1);
  addWindowGrid(g, 7, 4, 18.2, 2.2, 3.2, 1.75, 1.55, -6.48, matWin, matCream, -1);
  // Detailed end-wall windows on West/East gable sides (visible from Central Square!)
  for (const side of [-1, 1]) {
    for (let fl = 0; fl < 4; fl++) {
      for (const wz of [-3.2, 0, 3.2]) {
        addBox(g, 0.24, 1.55, 1.7, matWin, side * 11.12, 2.2 + fl * 3.2, wz);
      }
    }
  }

  const sign = makeSignTexture({
    lines: ['实 验 楼'],
    width: 384,
    height: 112,
    bg: '#f5f2eb',
    color: '#b8251e',
    fontSize: 66,
  });
  addSignPlane(g, 5.6, 1.4, sign, 0, 12.3, 6.58, 0, false);
}

// =========================================================================
// 11. 学生大食堂
// =========================================================================
function buildCanteenBuilding(
  g: THREE.Group,
  matMint: THREE.Material,
  matDarkRoof: THREE.Material,
  matSilver: THREE.Material,
  matWin: THREE.Material,
): void {
  addBox(g, 28, 9.6, 20, matMint, 0, 4.8, 0);
  addBox(g, 28.5, 0.85, 20.5, matSilver, 0, 9.8, 0);
  addBox(g, 27.6, 0.3, 19.6, matDarkRoof, 0, 10.1, 0);

  addBox(g, 9.6, 1.25, 3.6, matSilver, 0, 4.4, 11.2);
  addBox(g, 7.6, 3.8, 0.4, matSilver, 0, 1.9, 10.05);
  addBox(g, 2.0, 3.1, 0.45, matWin, -2.2, 1.6, 10.1);
  addBox(g, 2.0, 3.1, 0.45, matWin, 0, 1.6, 10.1);
  addBox(g, 2.0, 3.1, 0.45, matWin, 2.2, 1.6, 10.1);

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

  const matWhiteFrame = new THREE.MeshStandardMaterial({ color: 0xf4f7f9, roughness: 0.66 });
  for (const side of [-1, 1]) {
    for (const wy of [2.4, 6.8]) {
      addBox(g, 6.2, 2.6, 0.25, matWhiteFrame, side * 9.0, wy, 10.06);
      addBox(g, 5.7, 2.15, 0.3, matWin, side * 9.0, wy, 10.1);
      for (let m = -2; m <= 2; m++) {
        addBox(g, 0.08, 2.15, 0.34, matWhiteFrame, side * 9.0 + m * 1.1, wy, 10.14);
      }
      addBox(g, 5.7, 0.08, 0.34, matWhiteFrame, side * 9.0, wy, 10.14);
    }
  }
  addWindowGrid(g, 6, 2, 22, 2.4, 4.4, 2.4, 1.9, -10.06, matWin, matWhiteFrame, -1);
}

// =========================================================================
// 12. 蓝黄体育看台
// =========================================================================
function buildStadiumGrandstand(g: THREE.Group, matConcrete: THREE.Material): void {
  const matBlueSeat = new THREE.MeshStandardMaterial({ color: 0x1d72c2, roughness: 0.58 });
  const matYellowSeat = new THREE.MeshStandardMaterial({ color: 0xf0be24, roughness: 0.58 });

  addBox(g, 44.4, 0.45, 10.2, matConcrete, 0, 0.22, 0);
  addBox(g, 44.2, 5.4, 1.8, matConcrete, 0, 2.7, -4.1);
  addBox(g, 0.6, 5.2, 10.0, matConcrete, -22.0, 2.6, 0);
  addBox(g, 0.6, 5.2, 10.0, matConcrete, 22.0, 2.6, 0);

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
      addBox(g, sec.w - 0.14, sy, 0.92, matConcrete, sec.x, sy * 0.5, sz);
      addBox(g, sec.w - 0.08, 0.26, 0.98, sec.mat, sec.x, sy + 0.12, sz + 0.04);
    }
  }

  for (const sx of [-15.0, -8.0, 6.0, 13.0]) {
    for (let step = 0; step < 8; step++) {
      addBox(g, 0.9, 0.3, 0.98, matConcrete, sx, 0.72 + step * 0.58, 4.4 - step * 0.96);
    }
  }

  addBox(g, 34.4, 3.3, 0.6, matConcrete, 0, 6.95, -4.1);
  const bannerTex = makeStadiumBannerTexture();
  addSignPlane(g, 33.8, 3.0, bannerTex, 0, 6.95, -3.72, 0, false);
  addSignPlane(g, 33.8, 3.0, bannerTex, 0, 6.95, -4.48, Math.PI, false);
}

// =========================================================================
// 13 & 14. 宿舍楼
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
  addBox(g, w + 0.35, 0.55, d + 0.35, matTrim, 0, h + 0.2, 0);
  addBox(g, w - 0.8, 0.25, d - 0.8, matDarkRoof, 0, h + 0.35, 0);

  const cols = Math.floor(w / 2.8);
  addWindowGrid(g, cols, 5, w - 3.6, 2.0, 2.9, 1.55, 1.48, d / 2 + 0.04, matWin, matTrim, 1);
  addWindowGrid(g, cols, 5, w - 3.6, 2.0, 2.9, 1.55, 1.48, -d / 2 - 0.04, matWin, matTrim, -1);
  // End-wall stairwell windows so side silhouettes look authentic
  for (const side of [-1, 1]) {
    for (let fl = 0; fl < 5; fl++) {
      for (const wz of [-2.2, 2.2]) {
        addBox(g, 0.24, 1.45, 1.5, matWin, side * (w / 2 + 0.08), 2.0 + fl * 2.9, wz);
      }
    }
  }

  for (let fl = 1; fl < 5; fl++) {
    addBox(g, w - 0.8, 0.85, 0.3, matTrim, 0, fl * 2.9 + 0.45, d / 2 + 0.24);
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
// 15. 老水塔与洗衣房
// =========================================================================
function buildWaterTowerAndLaundry(
  g: THREE.Group,
  matConcrete: THREE.Material,
  matDarkRoof: THREE.Material,
  matWhite: THREE.Material,
  matSilver: THREE.Material,
): void {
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
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.72, 12, 1, true), matSilver);
  horn.position.set(-2.8, 3.3, 4.05);
  horn.rotation.x = Math.PI / 2;
  g.add(horn);

  for (const [px, pz] of [
    [-2.0, -2.0], [2.0, -2.0], [-2.0, 2.0], [2.0, 2.0],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 13.5, 10), matConcrete);
    leg.position.set(px, 10.6, pz);
    g.add(leg);
  }
  for (const ry of [7.5, 11.2, 14.8]) {
    addBox(g, 4.6, 0.32, 4.6, matConcrete, 0, ry, 0);
  }
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.0, 4.4, 18), matWhite);
  tank.position.set(0, 18.6, 0);
  g.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.4, 18), matDarkRoof);
  cap.position.set(0, 21.4, 0);
  g.add(cap);
}

// =========================================================================
// Rubble Mound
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
// Ground, Plazas, Yellow Courtyard Markings, Stone Bollards, Ramps, Seasonal Props, River
// =========================================================================
function buildGroundAndSurroundings(
  g: THREE.Group,
  flagMeshes: THREE.Mesh[],
  lampBulbs: THREE.MeshStandardMaterial[],
  foliageMats: THREE.MeshStandardMaterial[],
  matConcrete: THREE.Material,
  matStone: THREE.Material,
  matSilver: THREE.Material,
): { riverMesh: THREE.Mesh; grassMat: THREE.MeshStandardMaterial; snowPropsGroup: THREE.Group } {
  void flagMeshes;
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4b9444, roughness: 0.92 });
  const matPinkWalk = new THREE.MeshStandardMaterial({ color: 0xc28a92, roughness: 0.85 });
  const matRedAxis = new THREE.MeshStandardMaterial({ color: 0xb6544a, roughness: 0.86 });
  const matYellowLine = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(540, 540), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  g.add(ground);

  // Central Assembly Square with crisp stone pavers + yellow assembly guide lines & stone bollards!
  const plazaTex = makePlazaPaverTexture(16, 16);
  const matPlaza = new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.8 });
  const centralPlaza = new THREE.Mesh(new THREE.PlaneGeometry(44, 46), matPlaza);
  centralPlaza.rotation.x = -Math.PI / 2;
  centralPlaza.position.set(-4, 0.03, -2);
  centralPlaza.receiveShadow = true;
  g.add(centralPlaza);

  // Red brick central axial walkway
  const redAxis = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.2), matRedAxis);
  redAxis.rotation.x = -Math.PI / 2;
  redAxis.position.set(-2, 0.045, -4);
  redAxis.receiveShadow = true;
  g.add(redAxis);

  // Crisp yellow plaza assembly lines (inspired by final_step_114.png!)
  for (const lz of [-16, -9.5, 1.5, 8]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.16), matYellowLine);
    line.rotation.x = -Math.PI / 2;
    line.position.set(-5, 0.05, lz);
    g.add(line);
  }
  for (const lx of [-17, 7]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 24.2), matYellowLine);
    line.rotation.x = -Math.PI / 2;
    line.position.set(lx, 0.05, -4);
    g.add(line);
  }

  // Spherical granite bollards along plaza edge (石球挡车桩!)
  const bollardGeo = new THREE.SphereGeometry(0.32, 12, 10);
  const bollardSpots: Array<[number, number]> = [
    [-19, -14], [-19, -8], [-19, 0], [-19, 6],
    [-42, 54], [-38, 54], [-34, 54], [-30, 54],
  ];
  for (const [bx, bz] of bollardSpots) {
    const orb = new THREE.Mesh(bollardGeo, matConcrete);
    orb.position.set(bx, 0.3, bz);
    orb.castShadow = true;
    g.add(orb);
  }

  // South Main Gate Plaza
  const southPlaza = new THREE.Mesh(new THREE.PlaneGeometry(48, 46), matPlaza);
  southPlaza.rotation.x = -Math.PI / 2;
  southPlaza.position.set(-26, 0.03, 56);
  southPlaza.receiveShadow = true;
  g.add(southPlaza);

  // Asphalt Campus Avenues with realistic dashed yellow lane markings
  const roadTexH = makeAsphaltRoadTexture(14, 1);
  const roadTexV = makeAsphaltRoadTexture(10, 1);
  roadTexV.rotation = Math.PI / 2;
  roadTexV.center.set(0.5, 0.5);
  const matRoadH = new THREE.MeshStandardMaterial({ map: roadTexH, roughness: 0.88 });
  const matRoadV = new THREE.MeshStandardMaterial({ map: roadTexV, roughness: 0.88 });

  const horizRoads: Array<[number, number, number, number]> = [
    [-4, 18, 132, 8.2],
    [-38, -16, 86, 8.0],
    [16, -34, 118, 7.2],
  ];
  for (const [rx, rz, rw, rd] of horizRoads) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), matRoadH);
    r.rotation.x = -Math.PI / 2;
    r.position.set(rx, 0.025, rz);
    r.receiveShadow = true;
    g.add(r);
  }
  const vertRoads: Array<[number, number, number, number]> = [
    [42, -4, 8.5, 92],
    [-26, 12, 8.2, 92],
  ];
  for (const [rx, rz, rw, rd] of vertRoads) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), matRoadV);
    r.rotation.x = -Math.PI / 2;
    r.position.set(rx, 0.026, rz);
    r.receiveShadow = true;
    g.add(r);
  }

  // Zebra Crosswalks at key campus intersections & Campus Speed Limit Signs!
  const zebraTex = makeZebraCrossingTexture();
  const matZebra = new THREE.MeshStandardMaterial({ map: zebraTex, transparent: true, roughness: 0.85 });
  const zebraSpots: Array<[number, number, number]> = [
    [-26, 12.5, 0],
    [-26, 23.5, 0],
    [42, 12.5, 0],
    [42, 23.5, 0],
    [-20, 18, Math.PI / 2],
    [36, 18, Math.PI / 2],
    [-36, 54, 0],
    [-68, -16, Math.PI / 2],
  ];
  for (const [zx, zz, rot] of zebraSpots) {
    const zMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.8), matZebra);
    zMesh.rotation.x = -Math.PI / 2;
    zMesh.rotation.z = rot;
    zMesh.position.set(zx, 0.042, zz);
    g.add(zMesh);
  }

  const limitTex = makeSignTexture({
    lines: ['限速 20', '慢行避让'],
    width: 192,
    height: 192,
    bg: '#ffffff',
    color: '#dc2626',
    borderColor: '#dc2626',
    fontSize: 42,
    fontFamily: '"Microsoft YaHei", sans-serif',
  });
  const limitSpots: Array<[number, number, number]> = [
    [-21.2, 13.4, 0],
    [37.2, 13.4, 0],
    [-30.5, 53, 0],
    [-66, -11.5, Math.PI / 2],
  ];
  for (const [sx, sz, srot] of limitSpots) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8), matSilver);
    pole.position.set(sx, 1.35, sz);
    g.add(pole);
    addSignPlane(g, 0.85, 0.85, limitTex, sx, 2.75, sz, srot, false);
  }

  // ===== 4 Stunt Jump Ramps (校园飞车跳台!) =====
  buildJumpRamps(g);

  // ===== 400m Standard Track & Striped Green Football Pitch =====
  const stadiumTex = makeStadiumFieldTexture();
  const stadium = new THREE.Mesh(
    new THREE.PlaneGeometry(68, 34),
    new THREE.MeshStandardMaterial({ map: stadiumTex, roughness: 0.86 }),
  );
  stadium.rotation.x = -Math.PI / 2;
  stadium.position.set(-64, 0.04, -78);
  stadium.receiveShadow = true;
  g.add(stadium);

  const matGoal = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  for (const gx of [-84.5, -43.5]) {
    addBox(g, 0.16, 2.4, 0.16, matGoal, gx, 1.2, -81.5);
    addBox(g, 0.16, 2.4, 0.16, matGoal, gx, 1.2, -74.5);
    addBox(g, 0.16, 0.16, 7.2, matGoal, gx, 2.4, -78);
  }

  // Basketball Courts
  const bballTex = makeBasketballCourtTexture();
  const matBball = new THREE.MeshStandardMaterial({ map: bballTex, roughness: 0.8 });
  const courtSpots: Array<[number, number, number, number]> = [
    [-74, -40, 22, 13],
    [4, 52, 22, 13],
  ];
  for (const [cx, cz, cw, cd] of courtSpots) {
    const cmesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, cd), matBball);
    cmesh.rotation.x = -Math.PI / 2;
    cmesh.position.set(cx, 0.04, cz);
    cmesh.receiveShadow = true;
    g.add(cmesh);
    for (const side of [-1, 1]) {
      const hx = cx + side * (cw * 0.44);
      addBox(g, 0.25, 3.2, 0.25, new THREE.MeshStandardMaterial({ color: 0x16a34a }), hx, 1.6, cz);
      addBox(g, 0.12, 1.15, 1.8, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), hx - side * 0.5, 3.05, cz);
    }
  }

  // Zonghelou Circular Flowerbed, Twin Marble Busts, Welcome Sign
  const fbX = -54;
  const fbZ = -19;
  const pinkApron = new THREE.Mesh(new THREE.CircleGeometry(6.2, 24), matPinkWalk);
  pinkApron.rotation.x = -Math.PI / 2;
  pinkApron.position.set(fbX, 0.045, fbZ);
  g.add(pinkApron);
  const flowerRim = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.9, 0.55, 24), matConcrete);
  flowerRim.position.set(fbX, 0.28, fbZ);
  g.add(flowerRim);
  const flowerBushMat = new THREE.MeshStandardMaterial({ color: 0x5ca834, roughness: 0.88 });
  foliageMats.push(flowerBushMat);
  const flowerBush = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.75, 20), flowerBushMat);
  flowerBush.position.set(fbX, 0.65, fbZ);
  g.add(flowerBush);

  const matMarble = new THREE.MeshStandardMaterial({ color: 0xf6f7f9, roughness: 0.45 });
  for (const bx of [fbX - 7.8, fbX + 7.8]) {
    addBox(g, 1.25, 1.25, 1.25, matStone, bx, 0.62, fbZ - 2.6);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.7, 12), matMarble);
    torso.position.set(bx, 1.6, fbZ - 2.6);
    g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), matMarble);
    head.position.set(bx, 2.2, fbZ - 2.6);
    g.add(head);
  }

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

  // Camphor Forest Circular Statue Plaza
  const stX = -20;
  const stZ = -18;
  const statRing = new THREE.Mesh(new THREE.CircleGeometry(5.2, 24), matConcrete);
  statRing.rotation.x = -Math.PI / 2;
  statRing.position.set(stX, 0.04, stZ);
  g.add(statRing);
  const statPedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 1.1, 12), matStone);
  statPedestal.position.set(stX, 0.55, stZ);
  g.add(statPedestal);
  const statBody = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.68, 2.8, 12), matConcrete);
  statBody.position.set(stX, 2.5, stZ);
  g.add(statBody);
  const statHead = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), matConcrete);
  statHead.position.set(stX, 4.25, stZ);
  g.add(statHead);

  // Shuxianglou Rockery & Twin Bulletin Boards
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

  // ===== Seasonal Winter Snowman & Christmas Tree Props (shown in 'snow' theme!) =====
  const snowPropsGroup = buildSeasonalSnowProps();
  snowPropsGroup.visible = false;
  g.add(snowPropsGroup);

  // Lush Organic Camphor Trees & Clustered Hedges
  buildTreesAndHedges(g, foliageMats);

  // Streetlights
  buildStreetlights(g, lampBulbs);

  // River & Horizon
  const riverMesh = buildRiverAndHorizon(g);

  // Perimeter Campus Fence Wall
  const matFence = new THREE.MeshStandardMaterial({ color: 0xd3d8df, roughness: 0.85 });
  addBox(g, 206, 2.1, 0.5, matFence, 1, 1.05, -96);
  addBox(g, 0.5, 2.1, 184, matFence, 104, 1.05, -4);
  addBox(g, 0.5, 2.1, 184, matFence, -102, 1.05, -4);

  return { riverMesh, grassMat, snowPropsGroup };
}

function buildJumpRamps(g: THREE.Group): void {
  const rampDeckTex = makeSignTexture({
    lines: ['▲ ▲ ▲', '飞 跃 跳 台', '▲ ▲ ▲'],
    width: 256,
    height: 384,
    bg: '#1e293b',
    color: '#facc15',
    borderColor: '#f97316',
    fontSize: 44,
  });
  const matDeck = new THREE.MeshStandardMaterial({ map: rampDeckTex, roughness: 0.55 });
  const matSide = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.62 });

  for (const r of CAMPUS_RAMPS) {
    const rg = new THREE.Group();
    rg.position.set(r.x, 0, r.z);
    rg.rotation.y = r.rotY;

    const slopeAngle = Math.atan2(r.height, r.length);
    const hyp = Math.hypot(r.length, r.height);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.22, hyp), matDeck);
    deck.position.set(0, r.height * 0.5, 0);
    deck.rotation.x = slopeAngle;
    deck.castShadow = true;
    deck.receiveShadow = true;
    rg.add(deck);

    // Side safety rails
    for (const sx of [-r.width / 2 + 0.12, r.width / 2 - 0.12]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, hyp), matSide);
      rail.position.set(sx, r.height * 0.5 + 0.22, 0);
      rail.rotation.x = slopeAngle;
      rg.add(rail);
    }
    // Rear support pillars
    for (const sx of [-r.width / 2 + 0.35, r.width / 2 - 0.35]) {
      addBox(rg, 0.32, r.height, 0.32, matSide, sx, r.height / 2, -r.length / 2 + 0.25);
    }

    g.add(rg);
  }
}

function buildSeasonalSnowProps(): THREE.Group {
  const sg = new THREE.Group();
  const matSnow = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const matRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const matOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
  const matPine = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.82 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.5 });

  // Snowman with top hat, carrot nose & red scarf in Central Square!
  const sm = new THREE.Group();
  sm.position.set(0.5, 0, -11.2);
  sm.rotation.y = -Math.PI / 2;
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 14), matSnow);
  b1.position.y = 1.05;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 14), matSnow);
  b2.position.y = 2.4;
  const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 14), matSnow);
  b3.position.y = 3.45;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.14, 8, 16), matRed);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 3.0;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 8), matOrange);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 3.46, 0.68);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 16), matDark);
  hatBrim.position.y = 3.96;
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.72, 16), matDark);
  hatTop.position.y = 4.35;
  sm.add(b1, b2, b3, scarf, nose, hatBrim, hatTop);
  sg.add(sm);

  // Decorated Holiday Pine Tree + Gift Boxes on opposite side of plaza!
  const ct = new THREE.Group();
  ct.position.set(0.5, 0, 3.6);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.4, 10), new THREE.MeshStandardMaterial({ color: 0x6b4423 }));
  trunk.position.y = 0.7;
  ct.add(trunk);
  for (let i = 0; i < 4; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.5 - i * 0.48, 2.3, 12), matPine);
    cone.position.y = 2.1 + i * 1.45;
    ct.add(cone);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), matGold);
  star.position.y = 7.75;
  ct.add(star);
  // Colorful gift boxes around base
  const giftColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0xec4899];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.65, 0.75),
      new THREE.MeshStandardMaterial({ color: giftColors[i % giftColors.length], roughness: 0.55 }),
    );
    box.position.set(Math.cos(a) * 1.85, 0.34, Math.sin(a) * 1.85);
    box.rotation.y = a;
    ct.add(box);
  }
  sg.add(ct);
  return sg;
}

function buildTreesAndHedges(g: THREE.Group, foliageMats: THREE.MeshStandardMaterial[]): void {
  const treeCoords: Array<[number, number, number]> = [
    [-25, -10, 1.25], [-17, -11, 1.15], [-27, -23, 1.3], [-14, -26, 1.2],
    [-28, -4, 1.3], [-25, 8, 1.2], [-44, -8, 1.15], [-46, 5, 1.25],
    [-46, 16, 1.2], [-34, 18, 1.15], [-38, -24, 1.1], [-12, -16, 1.05],
    [-64, -27, 1.1], [-76, -2, 1.1], [-76, -29, 1.1], [-66, 6, 1.15],
    [-58, 22, 1.2], [-48, 34, 1.15], [-60, 44, 1.2], [-31, 36, 1.1],
    [-52, 70, 1.15], [-19, 70, 1.15], [-4, 66, 1.1], [28, 66, 1.1],
    [-86, -48, 1.2], [-30, -56, 1.25], [-14, -60, 1.3], [4, -62, 1.25],
    [16, -64, 1.2], [44, -62, 1.25], [76, -58, 1.2], [90, -48, 1.2],
    [46, 6, 1.1], [46, 24, 1.1], [66, 34, 1.15], [88, 28, 1.2],
    [88, -6, 1.15], [38, -28, 1.1], [10, -28, 1.05], [36, 14, 1.05],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 4.4, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d4f38, roughness: 0.92 });
  const crownGeo = new THREE.IcosahedronGeometry(2.6, 1);
  const crownMat1 = new THREE.MeshStandardMaterial({ color: 0x358c3a, roughness: 0.84 });
  const crownMat2 = new THREE.MeshStandardMaterial({ color: 0x52b046, roughness: 0.8 });
  const crownMat3 = new THREE.MeshStandardMaterial({ color: 0x2b7530, roughness: 0.86 });
  foliageMats.push(crownMat1, crownMat2, crownMat3);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crownsA = new THREE.InstancedMesh(crownGeo, crownMat1, treeCoords.length);
  const crownsB = new THREE.InstancedMesh(crownGeo, crownMat2, treeCoords.length);
  const crownsC = new THREE.InstancedMesh(crownGeo, crownMat3, treeCoords.length);
  const crownsD = new THREE.InstancedMesh(crownGeo, crownMat2, treeCoords.length);
  trunks.castShadow = true;
  crownsA.castShadow = true;
  crownsB.castShadow = true;

  const dummy = new THREE.Object3D();
  treeCoords.forEach(([x, z, s], i) => {
    dummy.position.set(x, 2.2 * s, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 5.2 * s, z);
    dummy.scale.set(s * 1.12, s * 0.82, s * 1.12);
    dummy.updateMatrix();
    crownsA.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + 1.3 * s, 6.1 * s, z - 0.9 * s);
    dummy.scale.set(s * 0.82, s * 0.7, s * 0.82);
    dummy.updateMatrix();
    crownsB.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x - 1.2 * s, 5.7 * s, z + 1.0 * s);
    dummy.scale.set(s * 0.78, s * 0.68, s * 0.78);
    dummy.updateMatrix();
    crownsC.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + 0.1 * s, 6.8 * s, z + 0.5 * s);
    dummy.scale.set(s * 0.7, s * 0.6, s * 0.7);
    dummy.updateMatrix();
    crownsD.setMatrixAt(i, dummy.matrix);
  });
  g.add(trunks, crownsA, crownsB, crownsC, crownsD);

  // Organic multi-bump hedges lining the Central Square
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x307a32, roughness: 0.88 });
  foliageMats.push(hedgeMat);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd0d5dc, roughness: 0.84 });
  const hedges: Array<[number, number, number, number]> = [
    [6.5, -18, 1.6, 12],
    [6.5, 11, 1.6, 12],
    [-20, 12, 12, 1.6],
    [-20, -10, 10, 1.6],
    [4, 21, 20, 1.6],
    [-46, 48, 1.6, 14],
    [-26, 48, 1.6, 14],
  ];
  const bushGeo = new THREE.DodecahedronGeometry(0.75, 1);
  for (const [hx, hz, hw, hd] of hedges) {
    // Low concrete planter curb
    const curb = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.3, 0.28, hd + 0.3), curbMat);
    curb.position.set(hx, 0.14, hz);
    g.add(curb);
    // Clustered organic shrubs along planter
    const steps = Math.max(3, Math.round(Math.max(hw, hd) / 1.4));
    for (let k = 0; k < steps; k++) {
      const t = steps > 1 ? k / (steps - 1) - 0.5 : 0;
      const bx = hw > hd ? hx + t * (hw - 1.1) : hx;
      const bz = hd >= hw ? hz + t * (hd - 1.1) : hz;
      const b = new THREE.Mesh(bushGeo, hedgeMat);
      b.position.set(bx, 0.72 + (k % 2) * 0.08, bz);
      b.scale.set(1.05, 0.82, 1.05);
      b.castShadow = true;
      b.receiveShadow = true;
      g.add(b);
    }
  }
}

function buildStreetlights(
  g: THREE.Group,
  lampBulbs: THREE.MeshStandardMaterial[],
): void {
  const matPole = new THREE.MeshStandardMaterial({ color: 0x202833, roughness: 0.42, metalness: 0.62 });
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
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x3b8ea5,
    roughness: 0.18,
    metalness: 0.34,
  });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(540, 44), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -0.4, -126);
  g.add(river);

  const matBank = new THREE.MeshStandardMaterial({ color: 0xb2bac2, roughness: 0.88 });
  addBox(g, 540, 2.2, 3.2, matBank, 0, -0.3, -103);
  addBox(g, 540, 2.2, 3.2, matBank, 0, -0.3, -149);

  addBox(g, 11, 1.4, 52, matBank, -84, 2.8, -126);
  for (let p = 0; p < 4; p++) {
    addBox(g, 9, 4.0, 1.6, matBank, -84, 0.8, -142 + p * 11);
  }

  const matTower = new THREE.MeshStandardMaterial({ color: 0xb69c8e, roughness: 0.85 });
  const matTowerWin = new THREE.MeshStandardMaterial({ color: 0x3a4a59, roughness: 0.45 });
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

  const matMountain = new THREE.MeshStandardMaterial({ color: 0x527d9c, roughness: 0.96 });
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    const dist = 238 + (i % 3) * 18;
    const radius = 58 + (i % 4) * 16;
    const height = 34 + ((i * 17) % 34);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), matMountain);
    peak.position.set(Math.cos(angle) * dist, height * 0.42, Math.sin(angle) * dist);
    g.add(peak);
  }

  return river;
}
