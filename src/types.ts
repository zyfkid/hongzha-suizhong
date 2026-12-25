import type * as THREE from 'three';

export type WeatherMode = 'day' | 'sunset' | 'night';
export type CameraMode = 'shoulder' | 'orbit' | 'drone';
export type AmmoMode = 'rpg' | 'cluster';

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

export interface GameStats {
  coins: number;
  wantedLevel: number;
  rocketsFired: number;
  dronesStunned: number;
  destroyedCount: number;
  totalBuildings: number;
  elapsedSeconds: number;
  victoryShown: boolean;
}
