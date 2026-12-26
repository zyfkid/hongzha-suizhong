import type * as THREE from 'three';

export type WeatherMode = 'day' | 'sakura' | 'sunset' | 'snow' | 'night';
export type CameraMode = 'shoulder' | 'orbit' | 'drone';
export type WeaponId = 'fist' | 'rpg' | 'cluster' | 'firework' | 'railgun';
export type AmmoMode = 'rpg' | 'cluster' | 'firework' | 'railgun';
export type VehicleKind = 'sports' | 'patrol' | 'bus' | 'scooter' | 'bike';
export type IndoorZone = 'classroom' | 'canteen';
export type PlayerMode = 'foot' | 'vehicle' | 'indoor';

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

export interface NeonOption {
  id: string;
  name: string;
  hex: number;
  cssColor: string;
  price: number;
}

export interface WeaponSpec {
  id: WeaponId;
  key: string;
  name: string;
  shortName: string;
  icon: string;
  desc: string;
  cooldown: number;
}

export interface RadioStationSpec {
  id: string;
  freq: string;
  name: string;
  track: string;
  bpm: number;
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
  type: 'drive_rings' | 'time_trial' | 'delivery' | 'evade' | 'defend' | 'bus_run' | 'rampage' | 'soccer';
  timeLimit?: number;
  startPos: [number, number, number];
  startYaw: number;
  triggerPos: [number, number];
  triggerColor: number;
  needVehicle?: VehicleKind;
  checkpoints?: MissionCheckpoint[];
  targetCount?: number;
}

export interface PersistentSave {
  coins: number;
  collectedStars: string[];
  unlockedPaints: string[];
  equippedPaint: string;
  unlockedNeons: string[];
  equippedNeon: string;
  engineLevel: number; // 0..3
  completedMissions: string[];
  patrolEnabled: boolean;
}

export interface GameStats {
  coins: number;
  hp: number;
  maxHp: number;
  wantedLevel: number;
  wantedCooling: boolean;
  rocketsFired: number;
  dronesStunned: number;
  propsSmashed: number;
  goalsScored: number;
  destroyedCount: number;
  totalBuildings: number;
  starsCollected: number;
  totalStars: number;
  elapsedSeconds: number;
  victoryShown: boolean;
}
