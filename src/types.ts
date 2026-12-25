import type * as THREE from 'three';

export type WeatherMode = 'day' | 'sakura' | 'snow' | 'night';
export type CameraMode = 'shoulder' | 'orbit' | 'drone';
export type AmmoMode = 'rpg' | 'cluster';
export type PlayerMode = 'foot' | 'car' | 'bike' | 'indoor';

export interface LandmarkSpec {
  id: string;
  name: string;
  shortName: string;
  category: 'teaching' | 'landmark' | 'gate' | 'dorm' | 'sports' | 'life';
  description: string;
  x: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
  height: number;
  maxHp: number;
  rewardCoins: number;
  rubbleColors: number[];
  minimapColor: string;
  teleportPos: [number, number, number];
  teleportYaw: number;
  collapseQuote: string;
}

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
  active: boolean;
}

export interface JumpRampSpec {
  id: string;
  x: number;
  z: number;
  rotY: number;
  width: number;
  length: number;
  height: number;
}

export interface BuildingRuntime {
  spec: LandmarkSpec;
  group: THREE.Group;
  rubbleGroup: THREE.Group;
  craters: THREE.Object3D[];
  hp: number;
  maxHp: number;
  state: 'intact' | 'collapsing' | 'destroyed' | 'rebuilding';
  animTime: number;
  baseY: number;
  tiltAxisX: number;
  tiltAxisZ: number;
  collider: ColliderBox;
  hitMeshes: THREE.Object3D[];
  windowMaterials: THREE.MeshStandardMaterial[];
}

export interface CarPaintOption {
  id: string;
  name: string;
  hex: number;
  cssColor: string;
  price: number;
}

export interface MissionCheckpoint {
  x: number;
  z: number;
  label?: string;
}

export interface MissionSpec {
  id: string;
  title: string;
  shortDesc: string;
  reward: number;
  type: 'drive_rings' | 'time_trial' | 'delivery' | 'evade' | 'defend';
  timeLimit?: number;
  startPos: [number, number, number];
  startYaw: number;
  needCar?: boolean;
  checkpoints?: MissionCheckpoint[];
}

export interface PersistentSave {
  coins: number;
  collectedStars: string[];
  unlockedPaints: string[];
  equippedPaint: string;
  engineLevel: number; // 0..3
  completedMissions: string[];
  patrolEnabled: boolean;
}

export interface GameStats {
  coins: number;
  wantedLevel: number;
  rocketsFired: number;
  dronesStunned: number;
  destroyedCount: number;
  totalBuildings: number;
  starsCollected: number;
  totalStars: number;
  elapsedSeconds: number;
  victoryShown: boolean;
}
