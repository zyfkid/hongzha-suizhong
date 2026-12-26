import * as THREE from 'three';
import type {
  CameraMode,
  GameStats,
  IndoorZone,
  PersistentSave,
  PlayerMode,
  VehicleKind,
  WeaponId,
  WeatherMode,
} from './types';
import {
  CAMPUS_BOUNDS,
  CAMPUS_STARS,
  CAR_PAINTS,
  NEON_OPTIONS,
  PLAYER_SPAWN,
  RADIO_STATIONS,
  WEAPON_SPECS,
} from './world/campusData';
import { buildSuichuanCampus, type BuiltCampus } from './world/campusBuilder';
import { buildClassroomInterior, type ClassroomInterior } from './world/classroomBuilder';
import { buildCanteenInterior, type CanteenInterior } from './world/canteenBuilder';
import { SandboxPropsSystem } from './world/sandboxProps';
import { makeSkyTexture } from './engine/textures';
import { SoundEngine } from './engine/audio';
import { PlayerAvatar } from './gameplay/player';
import { VehicleSystem } from './gameplay/vehicles';
import { MissionsAndAtmosphereSystem } from './gameplay/missionsAndStars';
import { DestructionSystem } from './gameplay/destruction';
import { DronesAndNpcsSystem } from './gameplay/dronesAndNpcs';
import { GameHud } from './ui/hud';

const SAVE_KEY = 'suichuan_campus_v3_gta_save';

function loadSave(): PersistentSave {
  const defaults: PersistentSave = {
    coins: 0,
    collectedStars: [],
    unlockedPaints: [CAR_PAINTS[0].id],
    equippedPaint: CAR_PAINTS[0].id,
    unlockedNeons: [NEON_OPTIONS[0].id],
    equippedNeon: NEON_OPTIONS[0].id,
    engineLevel: 0,
    completedMissions: [],
    patrolEnabled: true,
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw) as Partial<PersistentSave>;
    return {
      coins: typeof p.coins === 'number' ? p.coins : defaults.coins,
      collectedStars: Array.isArray(p.collectedStars) ? p.collectedStars : [],
      unlockedPaints:
        Array.isArray(p.unlockedPaints) && p.unlockedPaints.length > 0
          ? p.unlockedPaints
          : defaults.unlockedPaints,
      equippedPaint: typeof p.equippedPaint === 'string' ? p.equippedPaint : defaults.equippedPaint,
      unlockedNeons:
        Array.isArray(p.unlockedNeons) && p.unlockedNeons.length > 0
          ? p.unlockedNeons
          : defaults.unlockedNeons,
      equippedNeon: typeof p.equippedNeon === 'string' ? p.equippedNeon : defaults.equippedNeon,
      engineLevel: typeof p.engineLevel === 'number' ? Math.max(0, Math.min(3, p.engineLevel)) : 0,
      completedMissions: Array.isArray(p.completedMissions) ? p.completedMissions : [],
      patrolEnabled: typeof p.patrolEnabled === 'boolean' ? p.patrolEnabled : true,
    };
  } catch {
    return defaults;
  }
}

/**
 * 《遂中大冒险 · 校园小 GTA》v3.0 全功能主控制器
 * 涵盖 5 款多载具自由抢车与环校 AI 校巴、5 武器轮盘、1-5 星警车追捕与甩星/被捕演出、
 * 可步入高三教室与学生大食堂、48 件可撞飞路障与可踢物理足球、Pay'n'Spray 霓虹改车行、
 * 3 频道车载校园广播 FM、8 大任务实地光圈、五季天色与微信自动横屏！
 */
export class SuichuanGame {
  private readonly appRoot: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sound = new SoundEngine();

  private readonly campus: BuiltCampus;
  private readonly classroom: ClassroomInterior;
  private readonly canteen: CanteenInterior;
  private readonly sandbox: SandboxPropsSystem;
  private readonly player: PlayerAvatar;
  private readonly vehicles: VehicleSystem;
  private readonly missions: MissionsAndAtmosphereSystem;
  private readonly destruction: DestructionSystem;
  private readonly agents: DronesAndNpcsSystem;
  private readonly hud: GameHud;
  private save: PersistentSave;

  // Lighting & Sky
  private readonly skyMesh: THREE.Mesh;
  private readonly skyTextures: Record<WeatherMode, THREE.CanvasTexture>;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;

  // Viewport / WeChat Virtual Landscape
  private orientationPref: 'auto' | 'landscape' | 'portrait' = 'auto';
  private virtualLandscape = false;
  private stageWidth = window.innerWidth;
  private stageHeight = window.innerHeight;

  // Player kinematic & mode state
  private playerMode: PlayerMode = 'foot';
  private indoorZone: IndoorZone | null = null;
  private readonly playerPos = new THREE.Vector3(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
  private readonly savedOutdoorPos = new THREE.Vector3(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
  private savedOutdoorYaw = PLAYER_SPAWN.yaw;
  private playerVelY = 0;
  private grounded = true;
  private yaw = PLAYER_SPAWN.yaw;
  private pitch = 0.16;
  private cameraShake = 0;
  private snapCamera = true;
  private bustedFreezeTimer = 0;

  // Gameplay controls & timers
  private weather: WeatherMode = 'day';
  private cameraMode: CameraMode = 'shoulder';
  private weaponId: WeaponId = 'fist';
  private radioIdx = 0; // default FM 93.8 when entering vehicle!
  private fireCooldown = 0;
  private empCooldown = 0;
  private nitroSoundCooldown = 0;
  private driftSoundCooldown = 0;
  private celebrationTimer = 0;
  private minimapTick = 0;
  private interactAction: (() => void) | null = null;

  private readonly keys = new Set<string>();
  private joyX = 0;
  private joyZ = 0;
  private mobileNitro = false;
  private mobileDrift = false;

  // Camera drag state
  private dragActive = false;
  private dragPointerId: number | null = null;
  private dragLastX = 0;
  private dragLastY = 0;
  private dragDistance = 0;

  // Targeting
  private readonly raycaster = new THREE.Raycaster();
  private aimedBuilding: BuiltCampus['buildings'][number] | null = null;
  private readonly aimWorldPoint = new THREE.Vector3(0, 5, 0);

  private readonly stats: GameStats;
  private lastTime = performance.now();
  private rafId = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.appRoot = document.getElementById('app')!;
    this.save = loadSave();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xa4cdf0, 0.0019);
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 620);

    // 5-Season Seamless Sky Domes (Day / Sakura / Sunset Vice City / Snow / Night)
    this.skyTextures = {
      day: makeSkyTexture('day'),
      sakura: makeSkyTexture('sakura'),
      sunset: makeSkyTexture('sunset'),
      snow: makeSkyTexture('snow'),
      night: makeSkyTexture('night'),
    };
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(340, 32, 20),
      new THREE.MeshBasicMaterial({ map: this.skyTextures.day, side: THREE.BackSide, fog: false }),
    );
    this.scene.add(this.skyMesh);

    this.hemiLight = new THREE.HemisphereLight(0xeef7ff, 0x628558, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff9ee, 1.72);
    this.sunLight.position.set(-92, 118, 84);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    const d = 128;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00055;
    this.scene.add(this.sunLight);

    // Build Campus, 2 Walk-In Interiors (Classroom + Canteen) & Sandbox Street Props
    this.campus = buildSuichuanCampus(this.scene);
    this.classroom = buildClassroomInterior(this.scene);
    this.canteen = buildCanteenInterior(this.scene);
    this.sandbox = new SandboxPropsSystem(this.scene);

    // Player Avatar (5-weapon smooth capsule character)
    this.player = new PlayerAvatar();
    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.yaw;
    this.scene.add(this.player.root);

    // 5-Vehicle GTA Fleet + AI Cruising School Bus
    this.vehicles = new VehicleSystem(this.scene);
    const paint = CAR_PAINTS.find((p) => p.id === this.save.equippedPaint) ?? CAR_PAINTS[0];
    this.vehicles.setPaint(paint.hex);
    this.vehicles.setNeon(this.save.equippedNeon);
    this.vehicles.engineLevel = this.save.engineLevel;
    this.sound.setRadioStation(RADIO_STATIONS[this.radioIdx].id);

    // 15 Golden Stars + 8 GTA Missions + On-Campus Triggers + Seasonal Particles
    this.missions = new MissionsAndAtmosphereSystem(this.scene, this.save.collectedStars);

    this.stats = {
      coins: this.save.coins,
      hp: 100,
      maxHp: 100,
      wantedLevel: 0,
      wantedCooling: false,
      rocketsFired: 0,
      dronesStunned: 0,
      propsSmashed: 0,
      goalsScored: 0,
      destroyedCount: 0,
      totalBuildings: this.campus.buildings.length,
      starsCollected: this.save.collectedStars.length,
      totalStars: CAMPUS_STARS.length,
      elapsedSeconds: 0,
      victoryShown: false,
    };

    // Destruction System (RPG / Cluster / Firework / Railgun)
    this.destruction = new DestructionSystem(
      this.scene,
      this.campus.buildings,
      this.campus.allHitTargets,
      this.sound,
      {
        onBuildingHit: (b) => {
          this.hud.showHitMarker();
          this.addCoins(25, '+25 🪙');
          if (this.save.patrolEnabled) {
            this.raiseWanted(Math.max(1, this.stats.wantedLevel));
          }
          if (this.aimedBuilding?.spec.id === b.spec.id) {
            this.hud.updateTargetCrosshair(b, this.player.weaponEquipped);
          }
        },
        onBuildingCollapsed: (b) => {
          this.addCoins(b.spec.rewardCoins, `💥 +${b.spec.rewardCoins} 🪙`);
          this.missions.notifyBuildingCollapsed();
          this.stats.destroyedCount = this.campus.buildings.filter(
            (x) => x.state === 'destroyed' || x.state === 'collapsing',
          ).length;
          if (this.save.patrolEnabled) {
            this.raiseWanted(Math.min(5, Math.ceil(this.stats.destroyedCount / 2.5 + 1)));
          }
          this.hud.updateStats(this.stats);
          this.hud.showEventToast(`${b.spec.name} 已倒塌 · 随时可一键重建`, 3.4);
          this.hud.showBroadcast(b.spec.collapseQuote, 5.2);
          this.hud.flashScreen('rgba(255, 165, 60, 0.22)', 0.18);
          this.refreshMenu();

          if (this.stats.destroyedCount >= this.stats.totalBuildings && !this.stats.victoryShown) {
            this.stats.victoryShown = true;
            this.celebrationTimer = 7;
            this.hud.showVictory(this.stats);
          }
        },
        onExplosion: (pos, radius, heavy) => {
          this.agents.alertNpcsNear(pos, radius);
          this.sandbox.applyBlastImpulse(pos, radius, heavy ? 1.5 : 1.0, () => this.onPropSmashed());
          const killedRobots = this.missions.damageRobotsNear(pos, radius);
          if (killedRobots > 0) {
            this.addCoins(killedRobots * 60, `🤖 +${killedRobots * 60} 🪙`);
          }
          if (this.weaponId === 'railgun') {
            const stunned = this.agents.triggerEmpPulse(pos, 20);
            if (stunned > 0) {
              this.stats.dronesStunned += stunned;
              this.addCoins(stunned * 80, `⚡ 电磁瘫痪 +${stunned * 80} 🪙`);
            }
          }
          const dist = pos.distanceTo(this.playerPos);
          if (dist < radius * 2.1) {
            const amp = (heavy ? 0.85 : 0.42) * Math.max(0.15, 1 - dist / (radius * 2.1));
            this.cameraShake = Math.min(1.0, this.cameraShake + amp);
          }
        },
        onAllRebuilt: () => {
          this.stats.destroyedCount = 0;
          this.stats.victoryShown = false;
          this.stats.wantedLevel = 0;
          this.stats.wantedCooling = false;
          this.agents.resetPursuit();
          this.sandbox.resetAllProps();
          this.vehicles.repairActiveVehicle();
          this.hud.updateStats(this.stats);
          this.refreshMenu();
          this.hud.showEventToast('✨ 全校 16 栋地标与街头设施已焕然一新！', 3.0);
        },
      },
    );

    this.agents = new DronesAndNpcsSystem(this.scene);

    this.hud = new GameHud({
      onCycleWeather: () => this.cycleWeather(),
      onCycleCamera: () => this.cycleCameraMode(),
      onToggleOrientation: () => this.toggleMobileOrientation(),
      onToggleFullscreen: () => void this.toggleFullscreenLandscape(),
      onToggleAudio: () => this.sound.toggle(),
      onCarAction: () => this.handleVehicleInteract(),
      onToggleBike: () => this.toggleBike(),
      onSelectWeapon: (id) => this.selectWeapon(id),
      onCycleWeapon: () => this.cycleWeapon(),
      onToggleIndoor: (zone) => this.toggleIndoor(zone),
      onRebuildAll: () => this.rebuildCampus(),
      onInteract: () => this.triggerContextInteract(),
      onCycleRadio: () => this.cycleRadio(),
      onSpawnVehicle: (kind) => this.spawnAndEnterVehicle(kind),
      onTeleportTo: (id) => this.teleportToLandmark(id),
      onTeleportCoords: (x, z, label) => this.teleportToCoords(x, z, label),
      onStartMission: (id) => this.startMission(id),
      onCancelMission: () => {
        this.missions.cancelMission();
        this.refreshMenu();
        this.hud.showEventToast('已切回自由探索模式', 2.0);
      },
      onSetWaypoint: (x, z) => {
        this.missions.setCustomWaypoint(x, z);
        this.hud.showEventToast('已在校园地图设定导航标点', 1.8);
      },
      onClearWaypoint: () => this.missions.clearCustomWaypoint(),
      onSelectPaint: (paintId) => this.selectOrBuyPaint(paintId),
      onSelectNeon: (neonId) => this.selectOrBuyNeon(neonId),
      onUpgradeEngine: () => this.upgradeEngine(),
      onSetPatrolEnabled: (enabled) => {
        this.save.patrolEnabled = enabled;
        this.persistSave();
        if (!enabled) {
          this.stats.wantedLevel = 0;
          this.stats.wantedCooling = false;
          this.agents.resetPursuit();
          this.hud.updateStats(this.stats);
        }
      },
      onTogglePhotoMode: () => this.hud.setPhotoMode(!this.hud.photoMode),
      onResetSave: () => this.resetSave(),
      onMobileFire: () => this.tryFirePrimary(),
      onMobilePulse: () => this.tryEmpPulse(),
      onMobileJump: () => this.tryJump(),
      onMobileNitro: (active) => { this.mobileNitro = active; },
      onMobileDrift: (active) => { this.mobileDrift = active; },
      onMobileExitVehicle: () => this.exitVehicle(),
      onMobileJoystick: (dx, dz) => {
        this.joyX = dx;
        this.joyZ = dz;
      },
    });

    this.hud.updateStats(this.stats);
    this.syncChips();
    this.refreshMenu();
    this.applyViewportLayout();
    this.bindInputs();
    this.exposeAutomationBridge();

    if (this.virtualLandscape) {
      this.hud.showEventToast('已自动切为横屏 · 遂中校园小 GTA 畅玩！', 3.0);
    } else {
      this.hud.showEventToast('欢迎回到江西省遂川中学 · 校园小 GTA', 3.2);
    }

    this.loop();
  }

  private persistSave(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      // ignore private storage mode
    }
  }

  private addCoins(amount: number, popupText?: string): void {
    this.stats.coins = Math.max(0, this.stats.coins + amount);
    this.save.coins = this.stats.coins;
    this.persistSave();
    this.hud.updateStats(this.stats);
    if (popupText) {
      this.hud.showFloatingPopup(popupText, amount >= 0 ? '#fde047' : '#fca5a5');
    }
  }

  private raiseWanted(level: number): void {
    if (!this.save.patrolEnabled) return;
    this.stats.wantedLevel = Math.max(this.stats.wantedLevel, Math.min(5, level));
    this.stats.wantedCooling = false;
    this.agents.activatePursuit(this.stats.wantedLevel, this.playerPos);
    this.hud.updateStats(this.stats);
  }

  private onPropSmashed(): void {
    this.stats.propsSmashed++;
    this.sound.playPropSmash();
    this.addCoins(5, '+5 🪙 撞飞路障');
  }

  private damagePlayer(amount: number, reason: string): void {
    if (this.bustedFreezeTimer > 0 || this.playerMode === 'indoor') return;
    this.stats.hp = Math.max(0, this.stats.hp - amount);
    this.cameraShake = Math.min(1.0, this.cameraShake + 0.35);
    this.hud.flashScreen('rgba(239, 68, 68, 0.35)', 0.28);
    this.hud.updateStats(this.stats);
    if (this.stats.hp <= 0) {
      this.triggerBustedOrWasted('wasted', reason);
    }
  }

  private triggerBustedOrWasted(kind: 'busted' | 'wasted', note: string): void {
    if (this.bustedFreezeTimer > 0) return;
    this.bustedFreezeTimer = 2.3;
    const fine = Math.min(this.stats.coins, 50);
    this.addCoins(-fine);
    this.stats.hp = this.stats.maxHp;
    this.stats.wantedLevel = 0;
    this.stats.wantedCooling = false;
    this.agents.resetPursuit();
    if (this.playerMode === 'vehicle') this.exitVehicle();
    this.sound.playWastedDrop();
    this.hud.showBustedOrWasted(
      kind,
      `${note} · 暂扣 ${fine} 金币 · 已送回新南大门并清空通缉`,
    );
    this.playerPos.set(-36, 0, 74);
    this.yaw = 0;
    this.pitch = 0.1;
    this.snapCamera = true;
    this.hud.updateStats(this.stats);
  }

  private resetSave(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.save = loadSave();
    this.stats.coins = 0;
    this.stats.starsCollected = 0;
    this.stats.propsSmashed = 0;
    this.stats.hp = 100;
    this.vehicles.setPaint(CAR_PAINTS[0].hex);
    this.vehicles.setNeon('none');
    this.vehicles.engineLevel = 0;
    for (const s of this.missions.stars) {
      s.collected = false;
      s.mesh.visible = true;
    }
    this.hud.updateStats(this.stats);
    this.refreshMenu();
    this.hud.showEventToast('已重置本地进度与车库存档', 2.4);
  }

  private refreshMenu(): void {
    this.hud.refreshMenuContents(
      this.campus.buildings,
      this.save,
      this.missions.activeMission?.id ?? null,
      this.stats,
    );
  }

  private syncChips(): void {
    const v = this.vehicles.activeVehicle;
    this.hud.updateModeChips(
      this.playerMode,
      v?.kind ?? null,
      v?.name ?? null,
      this.indoorZone,
      this.weather,
      this.cameraMode,
      this.weaponId,
      RADIO_STATIONS[this.radioIdx],
    );
  }

  // ===== Mobile / WeChat Automatic Landscape Layout =====
  private isMobileLikeViewport(): boolean {
    const minSide = Math.min(window.innerWidth, window.innerHeight);
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const mobileUa = /Android|iPhone|iPad|iPod|Mobile|MicroMessenger/i.test(navigator.userAgent);
    return (coarse && minSide <= 900) || (mobileUa && minSide <= 900) || minSide <= 600;
  }

  private applyViewportLayout(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isPortrait = vh > vw;
    const isMobile = this.isMobileLikeViewport();

    let useVirtual = false;
    if (isPortrait) {
      if (this.orientationPref === 'landscape') useVirtual = true;
      else if (this.orientationPref === 'auto' && isMobile) useVirtual = true;
    }

    this.virtualLandscape = useVirtual;
    this.stageWidth = useVirtual ? vh : vw;
    this.stageHeight = useVirtual ? vw : vh;

    this.appRoot.classList.toggle('virtual-landscape', useVirtual);
    this.appRoot.classList.toggle('compact-ui', isMobile || this.stageHeight <= 500 || this.stageWidth <= 920);
    this.hud.syncViewportState(useVirtual, isMobile);

    this.camera.aspect = this.stageWidth / Math.max(1, this.stageHeight);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.stageWidth, this.stageHeight, false);
  }

  public toggleMobileOrientation(): void {
    if (this.virtualLandscape) {
      this.orientationPref = 'portrait';
      this.hud.showEventToast('已切回竖屏模式（随时点 🔄 恢复横屏）', 2.2);
    } else {
      this.orientationPref = 'landscape';
      this.hud.showEventToast('已开启横屏宽视野！', 2.2);
    }
    this.applyViewportLayout();
  }

  public async toggleFullscreenLandscape(): Promise<void> {
    try {
      const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
      const active = doc.fullscreenElement ?? doc.webkitFullscreenElement;
      if (!active) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
        const scr = screen as Screen & { orientation?: { lock?: (o: string) => Promise<void> } };
        if (scr.orientation?.lock) {
          try { await scr.orientation.lock('landscape'); } catch { /* fallback virtual landscape */ }
        }
      } else if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } catch {
      this.toggleMobileOrientation();
    }
    this.applyViewportLayout();
  }

  // ===== 5-Season Weather & Lighting (Day / Sakura / Sunset Vice City / Snow / Night) =====
  public setWeather(mode: WeatherMode): void {
    this.weather = mode;
    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    skyMat.map = this.skyTextures[mode];
    skyMat.needsUpdate = true;

    this.missions.setWeatherMode(mode);
    this.campus.snowPropsGroup.visible = mode === 'snow';
    this.vehicles.setNightMode(mode === 'night' || mode === 'sunset');

    const grassColor = mode === 'snow' ? 0xeef4f9 : mode === 'sakura' ? 0x6ea96b : mode === 'sunset' ? 0x5c8044 : 0x569648;
    this.campus.groundGrassMat.color.setHex(grassColor);

    this.campus.foliageMats.forEach((m, i) => {
      if (mode === 'sakura') {
        m.color.setHex([0xf6a8c6, 0xfbc4d8, 0xe88ab0, 0xf2a1c0][i % 4]);
      } else if (mode === 'snow') {
        m.color.setHex([0xd8e6f2, 0xeef5fc, 0xc3d6e8, 0xdbe8f4][i % 4]);
      } else if (mode === 'sunset') {
        m.color.setHex([0x4d7c38, 0x739c3b, 0x3b662b, 0x456e32][i % 4]);
      } else {
        m.color.setHex([0x358c3a, 0x52b046, 0x2b7530, 0x307a32][i % 4]);
      }
    });

    if (mode === 'day') {
      this.scene.fog = new THREE.FogExp2(0xa4cdf0, 0.0019);
      this.sunLight.color.setHex(0xfff9ee);
      this.sunLight.intensity = 1.72;
      this.sunLight.position.set(-92, 118, 84);
      this.hemiLight.color.setHex(0xeef7ff);
      this.hemiLight.groundColor.setHex(0x628558);
      this.hemiLight.intensity = 1.05;
      this.renderer.toneMappingExposure = 1.1;
    } else if (mode === 'sakura') {
      this.scene.fog = new THREE.FogExp2(0xf6dae4, 0.0022);
      this.sunLight.color.setHex(0xfff0f3);
      this.sunLight.intensity = 1.55;
      this.sunLight.position.set(-80, 108, 92);
      this.hemiLight.color.setHex(0xffe6f0);
      this.hemiLight.groundColor.setHex(0x88727c);
      this.hemiLight.intensity = 1.08;
      this.renderer.toneMappingExposure = 1.12;
    } else if (mode === 'sunset') {
      this.scene.fog = new THREE.FogExp2(0xd97d68, 0.0024);
      this.sunLight.color.setHex(0xff944d);
      this.sunLight.intensity = 1.85;
      this.sunLight.position.set(-140, 42, 76);
      this.hemiLight.color.setHex(0xffb48c);
      this.hemiLight.groundColor.setHex(0x4a2f4d);
      this.hemiLight.intensity = 0.92;
      this.renderer.toneMappingExposure = 1.08;
    } else if (mode === 'snow') {
      this.scene.fog = new THREE.FogExp2(0xd8e4f0, 0.0028);
      this.sunLight.color.setHex(0xf0f6ff);
      this.sunLight.intensity = 1.4;
      this.sunLight.position.set(-70, 96, 80);
      this.hemiLight.color.setHex(0xe2edf8);
      this.hemiLight.groundColor.setHex(0xa8b8c8);
      this.hemiLight.intensity = 1.15;
      this.renderer.toneMappingExposure = 1.08;
    } else {
      this.scene.fog = new THREE.FogExp2(0x12223d, 0.003);
      this.sunLight.color.setHex(0x8bb5ff);
      this.sunLight.intensity = 0.72;
      this.sunLight.position.set(70, 90, -60);
      this.hemiLight.color.setHex(0x4b70a8);
      this.hemiLight.groundColor.setHex(0x162033);
      this.hemiLight.intensity = 0.74;
      this.renderer.toneMappingExposure = 1.02;
    }

    const winEmissive = mode === 'night' ? 0.85 : mode === 'sunset' ? 0.35 : 0.0;
    const lampEmissive = mode === 'night' ? 2.4 : mode === 'sunset' ? 1.1 : 0.25;
    for (const b of this.campus.buildings) {
      for (const m of b.windowMaterials) {
        m.emissive.setHex(mode === 'night' ? 0xffe49e : 0xffc875);
        m.emissiveIntensity = winEmissive;
      }
    }
    for (const b of this.campus.lampBulbs) {
      b.emissiveIntensity = lampEmissive;
    }
    this.syncChips();
  }

  public cycleWeather(): void {
    const order: WeatherMode[] = ['day', 'sakura', 'sunset', 'snow', 'night'];
    const next = order[(order.indexOf(this.weather) + 1) % order.length];
    this.setWeather(next);
    const names: Record<WeatherMode, string> = {
      day: '☀️ 晴空盛夏',
      sakura: '🌸 樱花春景（花瓣飘落！）',
      sunset: '🌅 罪恶都市晚霞（霓虹与车灯点亮！）',
      snow: '❄️ 瑞雪冬景（广场雪人与圣诞树登场！）',
      night: '🌙 晚自习夜景（远光灯与底盘霓虹拉满！）',
    };
    this.hud.showEventToast(`天色切换：${names[next]}`, 2.4);
    this.sound.playClick();
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['shoulder', 'orbit', 'drone'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.syncChips();
    this.sound.playClick();
  }

  public cycleRadio(): void {
    this.radioIdx = (this.radioIdx + 1) % RADIO_STATIONS.length;
    const st = RADIO_STATIONS[this.radioIdx];
    this.sound.setRadioStation(st.id);
    this.syncChips();
    this.hud.showEventToast(`📻 车载电台：${st.freq} · ${st.name}`, 2.0);
    this.sound.playClick();
  }

  // ===== 5-Weapon Selection =====
  public selectWeapon(id: WeaponId): void {
    if (this.playerMode === 'indoor' && id !== 'fist') {
      this.hud.showEventToast('室内禁止掏重武器，按 L/G 回到室外再开火！', 2.2);
      return;
    }
    if (this.playerMode === 'vehicle' && id !== 'fist') {
      this.exitVehicle();
    }
    this.weaponId = id;
    this.player.setWeapon(id);
    if (id !== 'fist') this.cameraMode = 'shoulder';
    this.syncChips();
    this.sound.playClick();
    const spec = WEAPON_SPECS.find((w) => w.id === id);
    if (spec) this.hud.showEventToast(`已装备：${spec.icon} ${spec.name}`, 1.8);
  }

  public cycleWeapon(): void {
    const idx = WEAPON_SPECS.findIndex((w) => w.id === this.weaponId);
    const next = WEAPON_SPECS[(idx + 1) % WEAPON_SPECS.length];
    this.selectWeapon(next.id);
  }

  // ===== Multi-Vehicle GTA Hijack / Spawn / Exit =====
  public handleVehicleInteract(): void {
    if (this.playerMode === 'indoor') this.exitIndoor();
    if (this.playerMode === 'vehicle') {
      this.exitVehicle();
      return;
    }
    const near = this.vehicles.findNearestVehicle(this.playerPos, 5.8);
    if (near) {
      this.enterVehicle(near.kind);
    } else {
      this.spawnAndEnterVehicle('sports');
    }
  }

  public spawnAndEnterVehicle(kind: VehicleKind): void {
    if (this.playerMode === 'indoor') this.exitIndoor();
    if (this.playerMode === 'vehicle') this.exitVehicle();
    this.vehicles.summonVehicleNear(kind, this.playerPos, this.yaw);
    this.enterVehicle(kind);
  }

  public enterVehicle(kind: VehicleKind): void {
    if (this.playerMode === 'indoor') this.exitIndoor();
    const v = this.vehicles.vehicles[kind];
    this.vehicles.activeKind = kind;
    this.playerMode = 'vehicle';
    this.weaponId = 'fist';
    this.player.forceHolster();
    this.player.root.visible = v.riderVisible;
    this.playerPos.copy(v.pos);
    this.yaw = v.yaw;
    this.snapCamera = true;
    this.vehicles.sirenActive = kind === 'patrol';
    this.sound.playCarHorn();
    this.syncChips();
    const extra = kind === 'patrol' ? ' · X 警笛' : ' · C 电台';
    this.hud.showEventToast(`已驾驶【${v.name}】· Shift 氮气 · Space 漂移${extra}`, 2.6);
  }

  public toggleBike(): void {
    if (this.vehicles.activeKind === 'bike') {
      this.exitVehicle();
      return;
    }
    this.spawnAndEnterVehicle('bike');
  }

  public exitVehicle(): void {
    const v = this.vehicles.activeVehicle;
    if (!v) return;
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);
    const off = v.kind === 'bus' ? 2.6 : 2.1;
    this.playerPos.set(v.pos.x + rightX * off, 0, v.pos.z + rightZ * off);
    this.yaw = v.yaw;
    this.vehicles.activeKind = null;
    this.vehicles.sirenActive = false;
    this.playerMode = 'foot';
    this.player.root.visible = true;
    this.snapCamera = true;
    this.syncChips();
    this.sound.playClick();
  }

  // ===== Walk-In 3D Interiors (Classroom & Canteen) =====
  public toggleIndoor(zone: IndoorZone): void {
    if (this.playerMode === 'indoor' && this.indoorZone === zone) {
      this.exitIndoor();
      return;
    }
    if (this.playerMode === 'vehicle') this.exitVehicle();
    if (this.playerMode !== 'indoor') {
      this.savedOutdoorPos.copy(this.playerPos);
      this.savedOutdoorYaw = this.yaw;
    }
    this.classroom.group.visible = zone === 'classroom';
    this.canteen.group.visible = zone === 'canteen';
    this.indoorZone = zone;
    this.playerMode = 'indoor';
    this.weaponId = 'fist';
    this.player.forceHolster();
    const target = zone === 'classroom' ? this.classroom : this.canteen;
    this.playerPos.copy(target.spawnPos);
    this.yaw = target.spawnYaw;
    this.pitch = -0.02;
    this.player.root.visible = true;
    this.snapCamera = true;
    this.syncChips();
    this.sound.playClick();
    if (zone === 'canteen') {
      this.hud.showEventToast('已进入【学生大食堂】· 走到打饭窗口按 E 买遂川板鸭饭回血！', 3.4);
    } else {
      this.hud.showEventToast('已进入【第一教学楼 · 高三(1)班教室】· 按 L 走出教室', 3.2);
    }
  }

  private exitIndoor(): void {
    this.classroom.group.visible = false;
    this.canteen.group.visible = false;
    const prev = this.indoorZone;
    this.indoorZone = null;
    this.playerMode = 'foot';
    this.playerPos.copy(this.savedOutdoorPos);
    this.yaw = this.savedOutdoorYaw;
    this.pitch = 0.14;
    this.player.root.visible = true;
    this.snapCamera = true;
    this.syncChips();
    this.sound.playClick();
    this.hud.showEventToast(prev === 'canteen' ? '已走出学生大食堂' : '已走出高三(1)班教室', 2.0);
  }

  private triggerContextInteract(): void {
    if (this.interactAction) {
      this.interactAction();
    }
  }

  private buyCanteenMeal(): void {
    if (this.stats.coins < 20) {
      this.hud.showEventToast(`金币不足！板鸭套餐需要 20 金币（撞飞路障或捡金星就能赚）`, 2.4);
      return;
    }
    this.addCoins(-20, '-20 🪙 遂川板鸭套餐');
    this.stats.hp = this.stats.maxHp;
    this.vehicles.energy = 100;
    if (this.stats.wantedLevel > 0) {
      this.stats.wantedLevel = Math.max(0, this.stats.wantedLevel - 1);
      if (this.stats.wantedLevel === 0) this.agents.resetPursuit();
    }
    this.hud.updateStats(this.stats);
    this.sound.playStarCollect();
    this.hud.showEventToast('🍗 干了一碗香酥遂川板鸭饭！生命与氮气全满，通缉 -1 星！', 3.0);
  }

  private buyVendingDrink(): void {
    if (this.stats.coins < 15) {
      this.hud.showEventToast('金币不足！狗牯脑冰红茶需要 15 金币', 2.0);
      return;
    }
    this.addCoins(-15, '-15 🪙 狗牯脑冰红茶');
    this.stats.hp = this.stats.maxHp;
    this.vehicles.energy = 100;
    this.hud.updateStats(this.stats);
    this.sound.playStarCollect();
    this.hud.showEventToast('🧋 吨吨吨喝完狗牯脑冰红茶！满血满体力！', 2.4);
  }

  // ===== Garage Paints, Neon Underglow & Engine =====
  public selectOrBuyPaint(paintId: string): void {
    const opt = CAR_PAINTS.find((p) => p.id === paintId);
    if (!opt) return;
    if (this.save.unlockedPaints.includes(paintId)) {
      this.save.equippedPaint = paintId;
      this.vehicles.setPaint(opt.hex);
      this.persistSave();
      this.refreshMenu();
      this.sound.playClick();
      this.hud.showEventToast(`已换装车漆：${opt.name}`, 2.0);
      return;
    }
    if (this.save.coins < opt.price) {
      this.hud.showEventToast(`金币不足！还差 ${opt.price - this.save.coins} 金币`, 2.2);
      return;
    }
    this.addCoins(-opt.price);
    this.save.unlockedPaints.push(paintId);
    this.save.equippedPaint = paintId;
    this.vehicles.setPaint(opt.hex);
    this.persistSave();
    this.refreshMenu();
    this.sound.playStarCollect();
    this.hud.showEventToast(`已解锁并装备车漆：${opt.name}！`, 2.4);
  }

  public selectOrBuyNeon(neonId: string): void {
    const opt = NEON_OPTIONS.find((n) => n.id === neonId);
    if (!opt) return;
    if (this.save.unlockedNeons.includes(neonId)) {
      this.save.equippedNeon = neonId;
      this.vehicles.setNeon(neonId);
      this.persistSave();
      this.refreshMenu();
      this.sound.playClick();
      this.hud.showEventToast(`底盘霓虹已切换：${opt.name}`, 2.0);
      return;
    }
    if (this.save.coins < opt.price) {
      this.hud.showEventToast(`金币不足！解锁霓虹需要 ${opt.price} 金币`, 2.2);
      return;
    }
    this.addCoins(-opt.price);
    this.save.unlockedNeons.push(neonId);
    this.save.equippedNeon = neonId;
    this.vehicles.setNeon(neonId);
    this.persistSave();
    this.refreshMenu();
    this.sound.playStarCollect();
    this.hud.showEventToast(`🌈 已解锁并点亮底盘霓虹：${opt.name}！`, 2.5);
  }

  public upgradeEngine(): void {
    if (this.save.engineLevel >= 3) return;
    if (this.save.coins < 200) {
      this.hud.showEventToast('金币不足！升级引擎需要 200 金币', 2.2);
      return;
    }
    this.addCoins(-200);
    this.save.engineLevel++;
    this.vehicles.engineLevel = this.save.engineLevel;
    this.persistSave();
    this.refreshMenu();
    this.sound.playMissionComplete();
    this.hud.showEventToast(`引擎已升级至 Lv.${this.save.engineLevel}！极速飙升！`, 2.6);
  }

  public startMission(missionId: string): void {
    if (this.playerMode === 'indoor') this.exitIndoor();
    const spec = this.missions.startMission(missionId);
    if (!spec) return;
    const [sx, sy, sz] = spec.startPos;
    if (this.playerMode === 'vehicle') this.exitVehicle();
    this.playerPos.set(sx, sy, sz);
    this.yaw = spec.startYaw;
    this.pitch = 0.08;

    if (spec.needVehicle) {
      const v = this.vehicles.vehicles[spec.needVehicle];
      v.pos.set(sx, sy, sz);
      v.yaw = spec.startYaw;
      v.speed = 0;
      v.hp = 100;
      v.group.position.set(sx, sy, sz);
      v.group.rotation.set(0, spec.startYaw, 0);
      this.enterVehicle(spec.needVehicle);
    }

    if (spec.type === 'evade') {
      this.raiseWanted(3);
    } else if (spec.type === 'defend') {
      this.selectWeapon('railgun');
    } else if (spec.type === 'rampage') {
      this.selectWeapon('cluster');
    } else if (spec.type === 'soccer') {
      this.sandbox.resetSoccerBall();
    }

    this.snapCamera = true;
    this.refreshMenu();
    this.hud.showEventToast(`🎯 任务开始：${spec.title}！`, 2.8);
    this.hud.showBroadcast(`🎯 ${spec.shortDesc}`, 5.2);
  }

  public teleportToLandmark(buildingId: string): void {
    if (this.playerMode === 'indoor') this.exitIndoor();
    if (this.playerMode === 'vehicle') this.exitVehicle();
    const b = this.destruction.getBuildingById(buildingId);
    if (!b) return;
    const [tx, ty, tz] = b.spec.teleportPos;
    this.playerPos.set(tx, ty, tz);
    this.playerVelY = 0;
    this.yaw = b.spec.teleportYaw;
    this.pitch = 0.12;
    this.snapCamera = true;
    if (this.cameraMode === 'drone') this.cameraMode = 'shoulder';
    this.syncChips();
    this.hud.showEventToast(`已传送至：${b.spec.name}`, 2.0);
    this.sound.playClick();
  }

  public teleportToCoords(x: number, z: number, label: string): void {
    if (this.playerMode === 'indoor') this.exitIndoor();
    if (this.playerMode === 'vehicle') this.exitVehicle();
    this.playerPos.set(x, 0, z);
    this.yaw = 0;
    this.pitch = 0.1;
    this.snapCamera = true;
    this.hud.showEventToast(`已到达：${label}`, 2.0);
    this.sound.playClick();
  }

  public rebuildCampus(): void {
    const count = this.destruction.rebuildAll();
    this.sandbox.resetAllProps();
    this.vehicles.repairActiveVehicle();
    if (count === 0) {
      this.hud.showEventToast('全校建筑与街头道具已复位，按 2-5 切换重武器开炸吧！', 2.4);
    }
  }

  public tryJump(): void {
    if (this.playerMode !== 'foot' && this.playerMode !== 'indoor') return;
    if (this.grounded) {
      this.playerVelY = 8.4;
      this.grounded = false;
    }
  }

  public tryFirePrimary(): void {
    if (this.hud.modalOpen || this.fireCooldown > 0 || this.bustedFreezeTimer > 0) return;
    if (this.playerMode === 'indoor') {
      this.hud.showEventToast('室内禁止开火，按 L/G 出去再炸！', 2.0);
      return;
    }
    if (this.playerMode === 'vehicle') {
      this.sound.playCarHorn();
      return;
    }

    // Fist punch / kick nearby props & soccer ball!
    if (this.weaponId === 'fist') {
      this.fireCooldown = 0.3;
      this.player.triggerPunch();
      const punchCenter = this.playerPos
        .clone()
        .add(new THREE.Vector3(-Math.sin(this.yaw) * 2.1, 0.8, -Math.cos(this.yaw) * 2.1));
      this.sandbox.applyBlastImpulse(punchCenter, 3.6, 0.9, () => this.onPropSmashed());
      this.sound.playClick();
      return;
    }

    const spec = WEAPON_SPECS.find((w) => w.id === this.weaponId)!;
    this.fireCooldown = spec.cooldown;
    this.stats.rocketsFired++;
    this.player.triggerRecoil();
    this.hud.flashCrosshairFire();
    this.cameraShake = Math.min(1.0, this.cameraShake + (this.weaponId === 'firework' ? 0.1 : 0.18));

    const muzzle = this.player.getMuzzleWorldPosition();
    const dir = this.aimWorldPoint.clone().sub(muzzle).normalize();
    this.destruction.fireRocket(muzzle, dir, this.weaponId);
  }

  public tryEmpPulse(): void {
    if (this.hud.modalOpen || this.empCooldown > 0 || this.playerMode === 'indoor') return;
    this.empCooldown = 1.8;
    this.sound.playEmpPulse();
    const center = this.vehicles.activeVehicle ? this.vehicles.activeVehicle.pos : this.playerPos;
    this.destruction.spawnEmpWave(center);
    this.sandbox.applyBlastImpulse(center, 18, 1.1, () => this.onPropSmashed());
    this.hud.flashScreen('rgba(56, 189, 248, 0.28)', 0.24);
    this.cameraShake = Math.min(1.0, this.cameraShake + 0.22);

    const stunnedUnits = this.agents.triggerEmpPulse(center);
    const killedRobots = this.missions.damageRobotsNear(center, 36);
    if (stunnedUnits > 0 || killedRobots > 0) {
      const reward = stunnedUnits * 80 + killedRobots * 60;
      this.stats.dronesStunned += stunnedUnits;
      this.addCoins(reward, `⚡ EMP 命中 +${reward} 🪙`);
      this.hud.showEventToast(`EMP 脉冲瘫痪 ${stunnedUnits} 台追捕单位、击毁 ${killedRobots} 台机器人！`, 2.5);
    } else {
      this.hud.showEventToast('⚡ EMP 电磁脉冲已释放！', 1.4);
    }
  }

  // ===== Inputs =====
  private bindInputs(): void {
    window.addEventListener('resize', () => this.applyViewportLayout());
    window.addEventListener('orientationchange', () => window.setTimeout(() => this.applyViewportLayout(), 120));

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);
      this.sound.unlock();

      if (code === 'Escape') {
        if (this.hud.photoMode) {
          this.hud.setPhotoMode(false);
          return;
        }
        this.hud.toggleMenu();
        this.refreshMenu();
        return;
      }
      if (code === 'KeyH') {
        this.hud.setPhotoMode(!this.hud.photoMode);
        return;
      }
      if (code === 'KeyM' || code === 'Tab') {
        e.preventDefault();
        if (code === 'KeyM' && !this.hud.modalOpen && this.stats.destroyedCount > 0 && this.player.weaponEquipped) {
          this.rebuildCampus();
          return;
        }
        this.hud.toggleMenu();
        this.refreshMenu();
        return;
      }
      if (this.hud.modalOpen) return;

      if (code === 'Space' && (this.playerMode === 'foot' || this.playerMode === 'indoor')) {
        e.preventDefault();
        this.tryJump();
      } else if (code === 'KeyK') {
        this.tryFirePrimary();
      } else if (code === 'KeyJ') {
        this.tryEmpPulse();
      } else if (code === 'Digit1') {
        this.selectWeapon('fist');
      } else if (code === 'Digit2') {
        this.selectWeapon('rpg');
      } else if (code === 'Digit3') {
        this.selectWeapon('cluster');
      } else if (code === 'Digit4') {
        this.selectWeapon('firework');
      } else if (code === 'Digit5') {
        this.selectWeapon('railgun');
      } else if (code === 'KeyE') {
        this.triggerContextInteract();
      } else if (code === 'KeyF') {
        this.handleVehicleInteract();
      } else if (code === 'KeyR') {
        this.spawnAndEnterVehicle('sports');
      } else if (code === 'KeyY') {
        this.toggleBike();
      } else if (code === 'KeyC') {
        this.cycleRadio();
      } else if (code === 'KeyX' && this.vehicles.activeKind === 'patrol') {
        this.vehicles.sirenActive = !this.vehicles.sirenActive;
        if (this.vehicles.sirenActive) this.sound.playSirenChirp();
        this.hud.showEventToast(this.vehicles.sirenActive ? '🚨 巡逻车警笛已开启！' : '巡逻车警笛已关闭', 1.8);
      } else if (code === 'KeyL') {
        this.toggleIndoor('classroom');
      } else if (code === 'KeyG') {
        this.toggleIndoor('canteen');
      } else if (code === 'KeyT') {
        this.cycleWeather();
      } else if (code === 'KeyV') {
        this.cycleCameraMode();
      } else if (code === 'KeyB') {
        this.sound.toggle();
      } else if (code === 'KeyN') {
        this.save.patrolEnabled = !this.save.patrolEnabled;
        this.persistSave();
        if (!this.save.patrolEnabled) {
          this.stats.wantedLevel = 0;
          this.agents.resetPursuit();
          this.hud.updateStats(this.stats);
        }
        this.hud.showEventToast(this.save.patrolEnabled ? '🚨 已开启警车巡逻追捕' : '已暂停警车巡逻追捕', 2.0);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.hud.modalOpen) return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      this.sound.unlock();
      this.dragActive = true;
      this.dragPointerId = e.pointerId;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      this.dragDistance = 0;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragActive || e.pointerId !== this.dragPointerId) return;
      const rawDx = e.clientX - this.dragLastX;
      const rawDy = e.clientY - this.dragLastY;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      const dx = this.virtualLandscape ? rawDy : rawDx;
      const dy = this.virtualLandscape ? -rawDx : rawDy;
      this.dragDistance += Math.hypot(dx, dy);

      const sensitivity = e.pointerType === 'touch' ? 0.0055 : 0.0038;
      this.yaw -= dx * sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity, -0.55, 0.85);
    });

    const endDrag = (e: PointerEvent) => {
      if (!this.dragActive || e.pointerId !== this.dragPointerId) return;
      const wasClick = this.dragDistance < 7 && e.button === 0 && e.pointerType !== 'touch';
      this.dragActive = false;
      this.dragPointerId = null;
      if (wasClick && this.playerMode === 'foot') {
        this.tryFirePrimary();
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ===== Frame Updates =====
  private updateMovement(dt: number): number {
    if (this.keys.has('KeyI')) this.pitch = Math.min(0.85, this.pitch + 1.15 * dt);
    if (this.keys.has('KeyO')) this.pitch = Math.max(-0.55, this.pitch - 1.15 * dt);
    if (this.keys.has('KeyQ')) this.yaw += 1.65 * dt;

    let fwdIn = 0;
    let rightIn = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwdIn += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwdIn -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rightIn += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rightIn -= 1;
    rightIn += this.joyX;
    fwdIn -= this.joyZ;

    if (this.playerMode === 'vehicle' && this.vehicles.activeVehicle) {
      const v = this.vehicles.activeVehicle;
      const nitro = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileNitro;
      const drift = this.keys.has('Space') || this.mobileDrift;
      const { speedKmh, nitroActive } = this.vehicles.updateActiveDriving(
        dt,
        THREE.MathUtils.clamp(fwdIn, -1, 1),
        THREE.MathUtils.clamp(rightIn, -1, 1),
        nitro,
        drift,
        this.campus.colliders,
        {
          onRampJump: () => {
            this.addCoins(60, '🔥 飞跃跳台 +60 🪙');
            this.sound.playStarCollect();
            this.hud.showEventToast('🔥 飞跃校园跳台！特技奖励 +60 金币！', 2.4);
          },
          onDriftScreech: () => {
            if (this.driftSoundCooldown <= 0) {
              this.driftSoundCooldown = 0.25;
              this.sound.playTireScreech();
            }
          },
        },
      );
      if (nitroActive && this.nitroSoundCooldown <= 0) {
        this.nitroSoundCooldown = 0.45;
        this.sound.playNitroWhoosh();
      }
      // Dynamic GTA Speed FOV Rush!
      const targetFov = nitroActive ? 67 : 56 + Math.min(7, speedKmh * 0.055);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 7));
        this.camera.updateProjectionMatrix();
      }

      this.playerPos.copy(v.pos);
      if (v.riderVisible) {
        this.player.root.position.set(v.pos.x, v.pos.y + v.riderSeatY, v.pos.z);
        this.player.root.rotation.y = v.yaw;
        this.player.update(dt, Math.abs(v.speed) * 0.55, 0, true);
      }
      if (!this.dragActive) {
        const diff = Math.atan2(Math.sin(v.yaw - this.yaw), Math.cos(v.yaw - this.yaw));
        this.yaw += diff * Math.min(1, dt * 5.4);
      }
      this.hud.updateEnergyAndSpeed(this.vehicles.energy, speedKmh);
      return Math.abs(v.speed);
    }

    // Restore base FOV on foot
    if (Math.abs(this.camera.fov - 56) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 56, Math.min(1, dt * 6));
      this.camera.updateProjectionMatrix();
    }

    const len = Math.hypot(fwdIn, rightIn);
    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && this.vehicles.energy > 4;
    if (sprinting && len > 0.1) this.vehicles.energy = Math.max(0, this.vehicles.energy - 18 * dt);
    else this.vehicles.energy = Math.min(100, this.vehicles.energy + 16 * dt);
    this.hud.updateEnergyAndSpeed(this.vehicles.energy, 0);

    const baseSpd = this.playerMode === 'indoor' ? 5.8 : sprinting ? 17.5 : 10.8;
    const moveSpeed = baseSpd * (this.cameraMode === 'drone' ? 1.9 : 1.0);
    let actualSpeed = 0;

    if (len > 0.05) {
      const f = fwdIn / Math.max(1, len);
      const r = rightIn / Math.max(1, len);
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      const dx = (fwdX * f + rightX * r) * moveSpeed * dt;
      const dz = (fwdZ * f + rightZ * r) * moveSpeed * dt;

      if (this.playerMode === 'indoor') {
        const b = this.indoorZone === 'canteen' ? this.canteen.bounds : this.classroom.bounds;
        this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + dx, b.minX, b.maxX);
        this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + dz, b.minZ, b.maxZ);
      } else {
        const nx = THREE.MathUtils.clamp(this.playerPos.x + dx, CAMPUS_BOUNDS.minX + 2, CAMPUS_BOUNDS.maxX - 2);
        const nz = THREE.MathUtils.clamp(this.playerPos.z + dz, CAMPUS_BOUNDS.minZ + 2, CAMPUS_BOUNDS.maxZ - 2);
        if (!this.collidesBuilding(nx, this.playerPos.z)) this.playerPos.x = nx;
        if (!this.collidesBuilding(this.playerPos.x, nz)) this.playerPos.z = nz;
      }
      actualSpeed = moveSpeed * Math.min(1, len);
    }

    const floorY = this.playerMode === 'indoor' ? -60 : 0;
    this.playerVelY -= 22 * dt;
    this.playerPos.y += this.playerVelY * dt;
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVelY = 0;
      this.grounded = true;
    }

    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.yaw;
    this.player.update(dt, actualSpeed, this.pitch, this.grounded);
    return actualSpeed;
  }

  private collidesBuilding(x: number, z: number): boolean {
    const pad = 0.65;
    for (const c of this.campus.colliders) {
      if (!c.active) continue;
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) return true;
    }
    return false;
  }

  private updateContextPrompts(): void {
    this.interactAction = null;
    if (this.playerMode === 'indoor') {
      if (
        this.indoorZone === 'canteen' &&
        this.playerPos.distanceTo(this.canteen.counterPos) < 3.6
      ) {
        this.interactAction = () => this.buyCanteenMeal();
        this.hud.updateInteractPrompt('E 购买【遂川板鸭套餐】(-20🪙 满血+消1星)');
        return;
      }
      this.hud.updateInteractPrompt(null);
      return;
    }

    if (this.playerMode === 'foot') {
      const mTrig = this.missions.getNearbyMissionTrigger(this.playerPos);
      if (mTrig) {
        this.interactAction = () => this.startMission(mTrig.id);
        this.hud.updateInteractPrompt(`E 接取任务：${mTrig.title} (+${mTrig.reward}🪙)`);
        return;
      }
      const nearObj = this.sandbox.getNearbyInteraction(this.playerPos, true);
      if (nearObj) {
        this.interactAction = () => {
          if (nearObj.kind === 'classroom') this.toggleIndoor('classroom');
          else if (nearObj.kind === 'canteen') this.toggleIndoor('canteen');
          else this.buyVendingDrink();
        };
        this.hud.updateInteractPrompt(nearObj.label);
        return;
      }
      const nearVeh = this.vehicles.findNearestVehicle(this.playerPos, 5.2);
      if (nearVeh) {
        this.interactAction = () => this.enterVehicle(nearVeh.kind);
        this.hud.updateInteractPrompt(`F 驾驶 / 抢车：${nearVeh.name}`);
        return;
      }
    }
    this.hud.updateInteractPrompt(null);
  }

  private updateCameraAndTargeting(dt: number): void {
    this.skyMesh.position.set(this.playerPos.x, Math.max(0, this.playerPos.y), this.playerPos.z);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.72;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.72;

    const fwd = new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    if (this.cameraMode === 'drone' && this.playerMode !== 'indoor') {
      const camPos = new THREE.Vector3(
        this.playerPos.x - fwd.x * 46,
        Math.max(26, this.playerPos.y + 38),
        this.playerPos.z - fwd.z * 46,
      );
      if (this.snapCamera) {
        this.camera.position.copy(camPos);
        this.snapCamera = false;
      } else {
        this.camera.position.lerp(camPos, Math.min(1, dt * 6));
      }
      this.camera.lookAt(this.playerPos.x + fwd.x * 20, 4, this.playerPos.z + fwd.z * 20);
      this.hud.updateTargetCrosshair(null, false);
      return;
    }

    let dist = 5.4;
    let rightOff = 0;
    let pivotH = 1.85;
    if (this.playerMode === 'indoor') {
      dist = 2.15;
      rightOff = 0.55;
      pivotH = 1.66;
    } else if (this.playerMode === 'vehicle' && this.vehicles.activeVehicle) {
      dist = this.vehicles.activeVehicle.camDist;
      pivotH = this.vehicles.activeVehicle.camHeight;
    } else if (this.player.weaponEquipped) {
      dist = 4.6;
      rightOff = 1.15;
      pivotH = 1.82;
    } else if (this.cameraMode === 'orbit') {
      dist = 8.8;
      pivotH = 2.2;
    }

    const pivot = new THREE.Vector3(this.playerPos.x, this.playerPos.y + pivotH, this.playerPos.z).addScaledVector(
      right,
      rightOff,
    );
    const desiredCamPos = pivot.clone().addScaledVector(fwd, -dist);
    const minCamY = this.playerMode === 'indoor' ? -59.0 : 1.15;
    desiredCamPos.y = Math.max(minCamY, desiredCamPos.y) + shakeY;
    desiredCamPos.x += shakeX;
    if (this.playerMode === 'indoor') {
      const b = this.indoorZone === 'canteen' ? this.canteen.bounds : this.classroom.bounds;
      desiredCamPos.x = THREE.MathUtils.clamp(desiredCamPos.x, b.minX + 0.12, b.maxX - 0.12);
      desiredCamPos.z = THREE.MathUtils.clamp(desiredCamPos.z, b.minZ + 0.12, b.maxZ - 0.12);
      desiredCamPos.y = THREE.MathUtils.clamp(desiredCamPos.y, -59.0, -56.0);
    }

    if (this.snapCamera) {
      this.camera.position.copy(desiredCamPos);
      this.snapCamera = false;
    } else {
      this.camera.position.lerp(desiredCamPos, Math.min(1, dt * 15));
    }
    this.camera.lookAt(pivot.clone().addScaledVector(fwd, 55));

    if (this.player.weaponEquipped && this.playerMode === 'foot') {
      this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
      this.raycaster.near = 1.0;
      this.raycaster.far = 175;
      const intactMeshes = this.campus.allHitTargets.filter((m) => {
        const b = this.destruction.getBuildingById(m.userData.buildingId);
        return b && b.state === 'intact';
      });
      const hits = this.raycaster.intersectObjects(intactMeshes, false);
      if (hits.length > 0) {
        this.aimedBuilding = this.destruction.getBuildingById(hits[0].object.userData.buildingId) ?? null;
        this.aimWorldPoint.copy(hits[0].point);
      } else {
        this.aimedBuilding = null;
        this.raycaster.ray.at(95, this.aimWorldPoint);
      }
      this.hud.updateTargetCrosshair(this.aimedBuilding, true);
    } else {
      this.aimedBuilding = null;
      this.hud.updateTargetCrosshair(null, false);
    }
  }

  private updateAmbientCampus(elapsed: number, dt: number): void {
    for (let f = 0; f < this.campus.flagMeshes.length; f++) {
      const mesh = this.campus.flagMeshes[f];
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const wave = Math.sin(vx * 3.2 + elapsed * 5.2 + f * 0.7) * 0.14 * Math.max(0, vx + 1.2);
        pos.setZ(i, wave);
      }
      pos.needsUpdate = true;
    }
    const riverMat = this.campus.riverMesh.material as THREE.MeshStandardMaterial;
    riverMat.color.setHSL(0.54, 0.48, 0.42 + Math.sin(elapsed * 1.4) * 0.025);
    if (this.canteen.group.visible) {
      for (const fan of this.canteen.fans) fan.rotation.y += dt * 4.2;
    }
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const elapsed = now * 0.001;

    let playerMoveSpeed = 0;
    if (!this.hud.modalOpen) {
      this.stats.elapsedSeconds += dt;
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      this.empCooldown = Math.max(0, this.empCooldown - dt);
      this.nitroSoundCooldown = Math.max(0, this.nitroSoundCooldown - dt);
      this.driftSoundCooldown = Math.max(0, this.driftSoundCooldown - dt);
      this.bustedFreezeTimer = Math.max(0, this.bustedFreezeTimer - dt);

      if (this.bustedFreezeTimer <= 0) {
        playerMoveSpeed = this.updateMovement(dt);
      }
      // Gentle passive HP regen when safe
      if (!this.agents.isPursuing && this.stats.hp < this.stats.maxHp) {
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 2.2 * dt);
        this.hud.updateStats(this.stats);
      }
    }

    // Car Radio FM step synthesizer!
    this.sound.updateRadio(dt, this.playerMode === 'vehicle' && this.vehicles.activeKind !== 'bike');

    const activePos = this.playerMode === 'indoor' ? this.savedOutdoorPos : this.playerPos;
    this.vehicles.updateAmbient(dt, activePos, this.playerMode === 'foot', this.campus.colliders);
    this.destruction.update(dt);

    // Update Smashable Street Props, Soccer Ball & Pay 'n' Spray!
    const movers: Array<{ pos: THREE.Vector3; speed: number; radius: number; isVehicle: boolean }> = [];
    if (this.playerMode === 'vehicle' && this.vehicles.activeVehicle) {
      const av = this.vehicles.activeVehicle;
      movers.push({
        pos: av.pos,
        speed: Math.abs(av.speed),
        radius: av.kind === 'bus' ? 2.4 : av.riderVisible ? 0.9 : 1.6,
        isVehicle: true,
      });
    } else if (this.playerMode === 'foot') {
      movers.push({ pos: this.playerPos, speed: playerMoveSpeed, radius: 0.75, isVehicle: false });
    }
    if (this.vehicles.activeKind !== 'bus') {
      const bus = this.vehicles.vehicles.bus;
      movers.push({ pos: bus.pos, speed: Math.abs(bus.speed), radius: 2.2, isVehicle: false });
    }

    this.sandbox.update(dt, movers, {
      onPropSmashed: () => this.onPropSmashed(),
      onGoalScored: () => {
        this.stats.goalsScored++;
        this.missions.notifySoccerGoal();
        this.addCoins(100, '⚽ 破门得分 +100 🪙');
        this.sound.playGoalCheer();
        this.destruction.spawnCelebrationFirework(new THREE.Vector3(-64, 10, -78));
        this.hud.showEventToast(`⚽ 漂亮！400 米球场精彩破门！(+100 金币)`, 3.2);
      },
      onPayNSprayTriggered: () => {
        this.vehicles.repairActiveVehicle();
        this.stats.wantedLevel = 0;
        this.stats.wantedCooling = false;
        this.agents.resetPursuit();
        const randPaint = CAR_PAINTS[Math.floor(Math.random() * CAR_PAINTS.length)];
        this.vehicles.setPaint(randPaint.hex);
        this.sound.playPayNSpray();
        this.hud.flashScreen('rgba(34, 211, 238, 0.35)', 0.45);
        this.hud.updateStats(this.stats);
        this.hud.showFloatingPopup('🔧 改车行翻新 · 通缉清空！', '#67e8f9');
        this.hud.showEventToast(`🔧 遂中改车行 Pay'n'Spray：车辆焕新（${randPaint.name}）· 通缉星已全部清除！`, 3.4);
      },
    });

    const missionView = this.missions.update(dt, activePos, {
      onStarCollected: (starId, label, count) => {
        this.save.collectedStars.push(starId);
        this.stats.starsCollected = count;
        this.addCoins(50, `★ 金星 +50 🪙`);
        this.sound.playStarCollect();
        this.hud.showEventToast(`★ 收集金星：${label} (${count}/${this.stats.totalStars}) +50 金币`, 2.8);
      },
      onCheckpointReached: (label, idx, total) => {
        this.sound.playCheckpoint();
        this.hud.showEventToast(`✓ 通过 ${label} (${idx}/${total})`, 1.8);
      },
      onMissionCompleted: (m) => {
        if (!this.save.completedMissions.includes(m.id)) {
          this.save.completedMissions.push(m.id);
        }
        this.addCoins(m.reward, `🏆 +${m.reward} 🪙`);
        this.sound.playMissionComplete();
        this.celebrationTimer = 3.5;
        this.hud.showMissionPassed(m.title, m.reward);
        this.refreshMenu();
      },
      onMissionFailed: (m, reason) => {
        this.hud.showEventToast(`任务失败：${m.title}（${reason}）`, 3.2);
      },
      onWaveSpawned: (wave) => {
        this.sound.playDroneAlert();
        this.hud.showEventToast(`⚠️ 第 ${wave}/3 波失控机器人逼近第一教学楼！`, 2.6);
      },
    });
    this.hud.updateMissionHud(missionView);

    if (this.playerMode !== 'indoor' && this.save.patrolEnabled) {
      this.agents.update(dt, this.playerPos, this.stats.wantedLevel, this.campus.colliders, {
        onCaughtByPatrol: () => this.triggerBustedOrWasted('busted', '被教导处巡逻车与无人机团团围住'),
        onPlayerDamaged: (amt, reason) => this.damagePlayer(amt, reason),
        onWantedCleared: () => {
          this.stats.wantedLevel = 0;
          this.stats.wantedCooling = false;
          this.addCoins(120, '⭐ 成功甩星 +120 🪙');
          this.sound.playMissionComplete();
          this.hud.showEventToast('⭐ 成功甩掉教导处追捕！通缉已清除 (+120 金币)', 3.2);
        },
        onDroneAlertPing: () => this.sound.playDroneAlert(),
        onSirenChirp: () => this.sound.playSirenChirp(),
      });
      if (this.stats.wantedCooling !== this.agents.wantedCooling) {
        this.stats.wantedCooling = this.agents.wantedCooling;
        this.hud.updateStats(this.stats);
      }
    }

    if (this.celebrationTimer > 0) {
      this.celebrationTimer -= dt;
      if (Math.random() < dt * 3.2) {
        this.destruction.spawnCelebrationFirework(
          new THREE.Vector3(
            activePos.x + (Math.random() - 0.5) * 38,
            18 + Math.random() * 14,
            activePos.z + (Math.random() - 0.5) * 38,
          ),
        );
      }
    }

    this.updateContextPrompts();
    this.updateCameraAndTargeting(dt);
    this.updateAmbientCampus(elapsed, dt);
    this.hud.update(dt);
    this.hud.updateDroneBar(this.agents.isPursuing, this.agents.pursuitProgress, this.agents.wantedCooling);

    this.minimapTick += dt;
    if (this.minimapTick >= 0.06) {
      this.minimapTick = 0;
      this.hud.drawMaps(
        activePos,
        this.yaw,
        this.playerMode,
        this.indoorZone,
        this.campus.buildings,
        this.vehicles.carPos,
        this.vehicles.vehicles.bus.pos,
        this.missions.stars,
        missionView.waypoint,
        this.agents.drones.map((d) => ({ pos: d.pos, active: d.active, stunned: d.stunTimer > 0 })),
        this.agents.getActivePatrolPositions(),
        this.missions.getAliveRobotPositions(),
      );
    }

    this.renderer.render(this.scene, this.camera);
  };

  private exposeAutomationBridge(): void {
    (window as unknown as Record<string, unknown>).__SUICHUAN_GAME__ = {
      setWeather: (w: WeatherMode) => this.setWeather(w),
      setCameraMode: (m: CameraMode) => {
        this.cameraMode = m;
        this.snapCamera = true;
        this.syncChips();
      },
      selectWeapon: (w: WeaponId) => this.selectWeapon(w),
      toggleRpg: () => this.selectWeapon(this.weaponId === 'rpg' ? 'fist' : 'rpg'),
      enterCar: () => this.spawnAndEnterVehicle('sports'),
      enterVehicle: (k: VehicleKind) => this.spawnAndEnterVehicle(k),
      exitVehicle: () => this.exitVehicle(),
      toggleBike: () => this.toggleBike(),
      toggleClassroom: () => this.toggleIndoor('classroom'),
      toggleCanteen: () => this.toggleIndoor('canteen'),
      buyMeal: () => this.buyCanteenMeal(),
      setNeon: (id: string) => {
        this.vehicles.setNeon(id);
        this.save.equippedNeon = id;
      },
      cycleRadio: () => this.cycleRadio(),
      setWanted: (lvl: number) => this.raiseWanted(lvl),
      triggerBusted: () => this.triggerBustedOrWasted('busted', '测试警车追捕演出'),
      startMission: (id: string) => this.startMission(id),
      openMenu: (tab: 'map' | 'garage' | 'guide' = 'map') => {
        this.refreshMenu();
        this.hud.openMenu(tab);
      },
      closeMenu: () => this.hud.setModalOpen(false),
      teleport: (id: string) => this.teleportToLandmark(id),
      setPose: (x: number, z: number, yaw: number, pitch = 0.12) => {
        this.playerPos.set(x, this.playerMode === 'indoor' ? -60 : 0, z);
        this.yaw = yaw;
        this.pitch = pitch;
        if (this.playerMode === 'vehicle' && this.vehicles.activeVehicle) {
          const av = this.vehicles.activeVehicle;
          av.pos.set(x, 0, z);
          av.yaw = yaw;
          av.group.position.set(x, 0, z);
          av.group.rotation.set(0, yaw, 0);
        }
        this.snapCamera = true;
      },
      fire: () => {
        this.fireCooldown = 0;
        this.tryFirePrimary();
      },
      pulse: () => {
        this.empCooldown = 0;
        this.tryEmpPulse();
      },
      rebuild: () => this.rebuildCampus(),
      getState: () => ({
        mode: this.playerMode,
        vehicleKind: this.vehicles.activeKind,
        indoorZone: this.indoorZone,
        weather: this.weather,
        weaponId: this.weaponId,
        radio: RADIO_STATIONS[this.radioIdx].freq,
        cameraMode: this.cameraMode,
        weaponEquipped: this.player.weaponEquipped,
        virtualLandscape: this.virtualLandscape,
        stageWidth: this.stageWidth,
        stageHeight: this.stageHeight,
        yaw: this.yaw,
        pitch: this.pitch,
        playerPos: { x: this.playerPos.x, z: this.playerPos.z },
        busPos: { x: this.vehicles.vehicles.bus.pos.x, z: this.vehicles.vehicles.bus.pos.z },
        ballPos: { x: this.sandbox.ballPos.x, z: this.sandbox.ballPos.z },
        activePatrolCars: this.agents.getActivePatrolPositions().length,
        aimed: this.aimedBuilding?.spec.name ?? null,
        aimedHp: this.aimedBuilding?.hp ?? null,
        activeMission: this.missions.activeMission?.title ?? null,
        stats: { ...this.stats },
      }),
    };
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.renderer.dispose();
  }
}
