import * as THREE from 'three';
import type {
  AmmoMode,
  BuildingRuntime,
  CameraMode,
  GameStats,
  PersistentSave,
  PlayerMode,
  WeatherMode,
} from './types';
import { SoundEngine } from './engine/audio';
import { makeSkyTexture } from './engine/textures';
import { buildSuichuanCampus, type BuiltCampus } from './world/campusBuilder';
import { buildClassroomInterior, type ClassroomInterior } from './world/classroomBuilder';
import { CAMPUS_BOUNDS, CAMPUS_STARS, CAR_PAINTS, PLAYER_SPAWN } from './world/campusData';
import { PlayerAvatar } from './gameplay/player';
import { DestructionSystem } from './gameplay/destruction';
import { DronesAndNpcsSystem } from './gameplay/dronesAndNpcs';
import { VehicleSystem } from './gameplay/vehicles';
import { MissionsAndAtmosphereSystem } from './gameplay/missionsAndStars';
import { GameHud } from './ui/hud';

const SAVE_KEY = 'suichuan-campus-adventure-v2';

function loadSave(): PersistentSave {
  const defaults: PersistentSave = {
    coins: 0,
    collectedStars: [],
    unlockedPaints: [CAR_PAINTS[0].id],
    equippedPaint: CAR_PAINTS[0].id,
    engineLevel: 0,
    completedMissions: [],
    patrolEnabled: true,
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistentSave>;
    return {
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      collectedStars: Array.isArray(parsed.collectedStars) ? parsed.collectedStars : [],
      unlockedPaints: Array.isArray(parsed.unlockedPaints) && parsed.unlockedPaints.length > 0
        ? parsed.unlockedPaints
        : defaults.unlockedPaints,
      equippedPaint: typeof parsed.equippedPaint === 'string' ? parsed.equippedPaint : defaults.equippedPaint,
      engineLevel: typeof parsed.engineLevel === 'number' ? Math.min(3, Math.max(0, parsed.engineLevel)) : 0,
      completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
      patrolEnabled: typeof parsed.patrolEnabled === 'boolean' ? parsed.patrolEnabled : true,
    };
  } catch {
    return defaults;
  }
}

/**
 * 《遂中大冒险 · 轰炸遂川中学》v2.0 全功能主控制器
 * 涵盖高精细实景母校、跑车漂移与跳台、校园单车、可步入3D高三教室、5大任务、15金星收集、火箭爆破与四季主题、微信自动横屏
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
  private readonly playerPos = new THREE.Vector3(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
  private readonly savedOutdoorPos = new THREE.Vector3(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
  private savedOutdoorYaw = PLAYER_SPAWN.yaw;
  private playerVelY = 0;
  private grounded = true;
  private yaw = PLAYER_SPAWN.yaw;
  private pitch = 0.16;
  private cameraShake = 0;
  private snapCamera = true;

  // Gameplay controls & timers
  private weather: WeatherMode = 'day';
  private cameraMode: CameraMode = 'shoulder';
  private ammoMode: AmmoMode = 'rpg';
  private fireCooldown = 0;
  private empCooldown = 0;
  private nitroSoundCooldown = 0;
  private celebrationTimer = 0;
  private minimapTick = 0;

  private readonly keys = new Set<string>();
  private joyX = 0;
  private joyZ = 0;
  private mobileNitro = false;
  private mobileDrift = false;

  private dragActive = false;
  private dragPointerId: number | null = null;
  private dragLastX = 0;
  private dragLastY = 0;
  private dragDistance = 0;

  private readonly raycaster = new THREE.Raycaster();
  private aimedBuilding: BuildingRuntime | null = null;
  private aimWorldPoint = new THREE.Vector3();

  public readonly stats: GameStats;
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

    // 4-Season Seamless Sky Domes
    this.skyTextures = {
      day: makeSkyTexture('day'),
      sakura: makeSkyTexture('sakura'),
      snow: makeSkyTexture('snow'),
      night: makeSkyTexture('night'),
    };
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(340, 32, 20),
      new THREE.MeshBasicMaterial({ map: this.skyTextures.day, side: THREE.BackSide, fog: false }),
    );
    this.scene.add(this.skyMesh);

    // Crisp sunny South-West directional light + cool sky hemisphere fill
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

    // Build Campus & Walk-In 3D Classroom
    this.campus = buildSuichuanCampus(this.scene);
    this.classroom = buildClassroomInterior(this.scene);

    // Player Avatar (smooth capsule character!)
    this.player = new PlayerAvatar();
    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.yaw;
    this.scene.add(this.player.root);

    // Vehicles (Sports Car "泉江 GT" + Shared Campus Bicycle)
    this.vehicles = new VehicleSystem(this.scene);
    const paint = CAR_PAINTS.find((p) => p.id === this.save.equippedPaint) ?? CAR_PAINTS[0];
    this.vehicles.setPaint(paint.hex);
    this.vehicles.engineLevel = this.save.engineLevel;

    // 15 Golden Stars + 5 Campus Missions + Seasonal Snow/Sakura Particles
    this.missions = new MissionsAndAtmosphereSystem(this.scene, this.save.collectedStars);

    this.stats = {
      coins: this.save.coins,
      wantedLevel: 0,
      rocketsFired: 0,
      dronesStunned: 0,
      destroyedCount: 0,
      totalBuildings: this.campus.buildings.length,
      starsCollected: this.save.collectedStars.length,
      totalStars: CAMPUS_STARS.length,
      elapsedSeconds: 0,
      victoryShown: false,
    };

    // RPG Destruction System
    this.destruction = new DestructionSystem(
      this.scene,
      this.campus.buildings,
      this.campus.allHitTargets,
      this.sound,
      {
        onBuildingHit: (b) => {
          this.hud.showHitMarker();
          this.addCoins(25);
          if (this.save.patrolEnabled) {
            this.stats.wantedLevel = Math.min(5, Math.max(1, this.stats.wantedLevel));
            this.agents.activatePursuit(this.stats.wantedLevel, this.playerPos);
          }
          this.hud.updateStats(this.stats);
          if (this.aimedBuilding?.spec.id === b.spec.id) {
            this.hud.updateTargetCrosshair(b, this.player.weaponEquipped);
          }
        },
        onBuildingCollapsed: (b) => {
          this.addCoins(b.spec.rewardCoins);
          this.stats.destroyedCount = this.campus.buildings.filter(
            (x) => x.state === 'destroyed' || x.state === 'collapsing',
          ).length;
          if (this.save.patrolEnabled) {
            this.stats.wantedLevel = Math.min(5, Math.ceil(this.stats.destroyedCount / 3 + 1));
            this.agents.activatePursuit(this.stats.wantedLevel, this.playerPos);
          }
          this.hud.updateStats(this.stats);
          this.hud.showEventToast(`${b.spec.name} 已倒塌 · M 可重建`, 3.6);
          this.hud.showBroadcast(b.spec.collapseQuote, 5.2);
          this.hud.flashScreen('rgba(255, 165, 60, 0.22)', 0.18);
          this.refreshMenu();

          if (this.stats.destroyedCount >= this.stats.totalBuildings && !this.stats.victoryShown) {
            this.stats.victoryShown = true;
            this.celebrationTimer = 7.0;
            this.hud.showVictory(this.stats);
          }
        },
        onExplosion: (pos, radius, heavy) => {
          const dist = pos.distanceTo(this.playerPos);
          const intensity = Math.max(0.15, 1 - dist / 85) * (heavy ? 0.95 : 0.42);
          this.cameraShake = Math.min(1.3, this.cameraShake + intensity);
          this.agents.alertNpcsNear(pos, radius);
          const killedRobots = this.missions.damageRobotsNear(pos, radius + 4);
          if (killedRobots > 0) {
            this.addCoins(killedRobots * 60);
            this.hud.showEventToast(`火箭摧毁 ${killedRobots} 台暴走机器人 (+${killedRobots * 60} 金币)`, 2.2);
          }
        },
        onAllRebuilt: () => {
          this.stats.destroyedCount = 0;
          this.stats.wantedLevel = 0;
          this.stats.victoryShown = false;
          this.agents.resetPursuit();
          this.hud.updateStats(this.stats);
          this.hud.showEventToast('江西省遂川中学 已全部重建完成！', 2.8);
          this.refreshMenu();
        },
      },
    );

    this.agents = new DronesAndNpcsSystem(this.scene);

    // Redesigned Minimalist HUD + 3-Tab Menu
    this.hud = new GameHud({
      onCycleWeather: () => this.cycleWeather(),
      onCycleCamera: () => this.cycleCameraMode(),
      onToggleOrientation: () => this.toggleOrientationMode(),
      onToggleFullscreen: () => this.toggleFullscreenLandscape(),
      onToggleAudio: () => this.sound.toggle(),
      onSummonOrToggleCar: () => this.handleCarButton(),
      onToggleBike: () => this.toggleBike(),
      onToggleRpg: () => this.toggleWeaponEquipped(),
      onToggleAmmo: () => this.toggleAmmoMode(),
      onToggleClassroom: () => this.toggleClassroom(),
      onRebuildAll: () => this.rebuildCampus(),
      onTeleportTo: (id) => this.teleportToLandmark(id),
      onStartMission: (id) => this.startMission(id),
      onCancelMission: () => {
        this.missions.cancelMission();
        this.hud.showEventToast('已切回自由探索模式', 1.8);
        this.refreshMenu();
      },
      onSetWaypoint: (x, z) => {
        this.missions.setCustomWaypoint(x, z);
        this.hud.showEventToast('已在校园地图设定导航标点', 1.8);
      },
      onClearWaypoint: () => this.missions.clearCustomWaypoint(),
      onSelectPaint: (paintId) => this.selectOrBuyPaint(paintId),
      onUpgradeEngine: () => this.upgradeEngine(),
      onSetPatrolEnabled: (enabled) => {
        this.save.patrolEnabled = enabled;
        this.persistSave();
        if (!enabled) this.agents.resetPursuit();
      },
      onTogglePhotoMode: () => this.hud.setPhotoMode(!this.hud.photoMode),
      onResetSave: () => this.resetSave(),
      onMobileFire: () => this.tryFireRocket(),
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

    // Gentle onboarding toast on direct live-campus launch
    if (this.virtualLandscape) {
      this.hud.showEventToast('已自动切为横屏 · 横握手机畅玩遂中校园！', 3.2);
    } else {
      this.hud.showEventToast('欢迎回到江西省遂川中学 · 升旗广场', 3.2);
    }

    this.loop();
  }

  private persistSave(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      // Ignore storage quota / private mode
    }
  }

  private addCoins(amount: number): void {
    this.stats.coins += amount;
    this.save.coins = this.stats.coins;
    this.persistSave();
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
    this.vehicles.setPaint(CAR_PAINTS[0].hex);
    this.vehicles.engineLevel = 0;
    for (const s of this.missions.stars) {
      s.collected = false;
      s.mesh.visible = true;
    }
    this.hud.updateStats(this.stats);
    this.refreshMenu();
    this.hud.showEventToast('本地存档已重置', 2.0);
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
    this.hud.updateModeChips(
      this.playerMode,
      this.weather,
      this.cameraMode,
      this.player.weaponEquipped,
      this.ammoMode,
    );
  }

  // ===== Viewport & Mobile WeChat Horizontal Auto-Rotation =====
  private isMobileLikeDevice(): boolean {
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const minSide = Math.min(window.innerWidth, window.innerHeight);
    return coarse || minSide <= 600 || window.innerWidth <= 900;
  }

  public applyViewportLayout(): void {
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const isPortrait = winH > winW;
    const mobileLike = this.isMobileLikeDevice();

    if (this.orientationPref === 'landscape') this.virtualLandscape = isPortrait;
    else if (this.orientationPref === 'portrait') this.virtualLandscape = false;
    else this.virtualLandscape = mobileLike && isPortrait;

    this.stageWidth = this.virtualLandscape ? winH : winW;
    this.stageHeight = this.virtualLandscape ? winW : winH;

    this.appRoot.classList.toggle('virtual-landscape', this.virtualLandscape);
    const compact = this.virtualLandscape || this.stageHeight <= 520 || this.stageWidth <= 900;
    this.appRoot.classList.toggle('compact-ui', compact);

    this.camera.aspect = this.stageWidth / Math.max(1, this.stageHeight);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.stageWidth, this.stageHeight, false);
    this.hud.syncViewportState(this.virtualLandscape, mobileLike);
  }

  public toggleOrientationMode(): void {
    const isPortrait = window.innerHeight > window.innerWidth;
    if (this.virtualLandscape) this.orientationPref = 'portrait';
    else if (isPortrait) this.orientationPref = 'landscape';
    else {
      this.hud.showEventToast('当前已是横屏视野，直接畅玩即可！', 2.0);
      return;
    }
    this.applyViewportLayout();
    this.sound.playClick();
  }

  public toggleFullscreenLandscape(): void {
    this.sound.playClick();
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
    const rootEl = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => {});
      else if (doc.webkitExitFullscreen) void doc.webkitExitFullscreen();
      return;
    }
    const req = rootEl.requestFullscreen
      ? rootEl.requestFullscreen()
      : rootEl.webkitRequestFullscreen
        ? rootEl.webkitRequestFullscreen()
        : null;
    if (req && typeof req.then === 'function') {
      req
        .then(() => {
          const orient = screen.orientation as ScreenOrientation & { lock?: (m: string) => Promise<void> };
          if (orient && typeof orient.lock === 'function') void orient.lock('landscape').catch(() => {});
        })
        .catch(() => {});
    } else if (window.innerHeight > window.innerWidth) {
      this.orientationPref = 'landscape';
      this.applyViewportLayout();
    }
  }

  // ===== 4-Season Theme / Weather Switcher =====
  public setWeather(mode: WeatherMode): void {
    this.weather = mode;
    (this.skyMesh.material as THREE.MeshBasicMaterial).map = this.skyTextures[mode];
    (this.skyMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
    this.missions.setWeatherMode(mode);
    this.campus.snowPropsGroup.visible = mode === 'snow';

    // Update foliage & grass tint across seasons!
    const foliagePalette =
      mode === 'sakura'
        ? [0xf48fb1, 0xf8bbd0, 0xec6d98]
        : mode === 'snow'
          ? [0xdbe8f0, 0xedf4f8, 0xc3d6e2]
          : [0x358c3a, 0x52b046, 0x2b7530];
    this.campus.foliageMats.forEach((m, idx) => {
      m.color.setHex(foliagePalette[idx % foliagePalette.length]);
    });
    this.campus.groundGrassMat.color.setHex(
      mode === 'snow' ? 0xdde7ef : mode === 'sakura' ? 0x5ca650 : 0x4b9444,
    );

    const nightGlow = mode === 'night' ? 0.85 : 0;
    for (const b of this.campus.buildings) {
      for (const wm of b.windowMaterials) {
        wm.emissive.setHex(0xffd27d);
        wm.emissiveIntensity = nightGlow;
      }
    }
    for (const bulb of this.campus.lampBulbs) {
      bulb.emissiveIntensity = mode === 'night' ? 2.5 : mode === 'snow' ? 0.65 : 0.2;
    }

    if (mode === 'day') {
      this.sunLight.color.setHex(0xfff9ee);
      this.sunLight.intensity = 1.72;
      this.sunLight.position.set(-92, 118, 84);
      this.hemiLight.color.setHex(0xeef7ff);
      this.hemiLight.groundColor.setHex(0x628558);
      this.hemiLight.intensity = 1.05;
      this.scene.fog = new THREE.FogExp2(0xa4cdf0, 0.0019);
    } else if (mode === 'sakura') {
      this.sunLight.color.setHex(0xffeef4);
      this.sunLight.intensity = 1.58;
      this.sunLight.position.set(-80, 108, 90);
      this.hemiLight.color.setHex(0xfce7f3);
      this.hemiLight.groundColor.setHex(0x7aa374);
      this.hemiLight.intensity = 1.08;
      this.scene.fog = new THREE.FogExp2(0xf2d5e3, 0.0022);
    } else if (mode === 'snow') {
      this.sunLight.color.setHex(0xe8f2ff);
      this.sunLight.intensity = 1.38;
      this.sunLight.position.set(-60, 110, 70);
      this.hemiLight.color.setHex(0xdce8f4);
      this.hemiLight.groundColor.setHex(0xa8bac8);
      this.hemiLight.intensity = 1.12;
      this.scene.fog = new THREE.FogExp2(0xd0deeb, 0.0028);
    } else {
      this.sunLight.color.setHex(0x7ca6e8);
      this.sunLight.intensity = 0.6;
      this.sunLight.position.set(-60, 95, -50);
      this.hemiLight.color.setHex(0x304a78);
      this.hemiLight.groundColor.setHex(0x162030);
      this.hemiLight.intensity = 0.55;
      this.scene.fog = new THREE.FogExp2(0x121f38, 0.003);
    }

    this.syncChips();
  }

  public cycleWeather(): void {
    const order: WeatherMode[] = ['day', 'sakura', 'snow', 'night'];
    const next = order[(order.indexOf(this.weather) + 1) % order.length];
    this.setWeather(next);
    const names: Record<WeatherMode, string> = {
      day: '☀️ 晴空盛夏',
      sakura: '🌸 樱花春景（花瓣飘落！）',
      snow: '❄️ 瑞雪冬景（广场雪人与圣诞树出现！）',
      night: '🌙 晚自习夜景',
    };
    this.hud.showEventToast(`主题已切换：${names[next]}`, 2.4);
    this.sound.playClick();
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['shoulder', 'orbit', 'drone'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.syncChips();
    this.sound.playClick();
  }

  // ===== Vehicles, Classroom, Garage & Missions =====
  public handleCarButton(): void {
    if (this.playerMode === 'indoor') this.toggleClassroom();
    if (this.playerMode === 'car') {
      this.exitVehicle();
      return;
    }
    if (!this.vehicles.isNearCar(this.playerPos)) {
      this.vehicles.summonCarNear(this.playerPos, this.yaw);
    }
    this.enterCar();
  }

  public enterCar(): void {
    if (this.playerMode === 'indoor') this.toggleClassroom();
    this.playerMode = 'car';
    this.player.forceHolster();
    this.player.root.visible = false;
    this.snapCamera = true;
    this.sound.playCarHorn();
    this.syncChips();
    this.hud.showEventToast('驾驶「泉江 GT」· Shift 氮气加速 · Space 漂移 · F 下车', 2.8);
  }

  public toggleBike(): void {
    if (this.playerMode === 'indoor') this.toggleClassroom();
    if (this.playerMode === 'bike') {
      this.exitVehicle();
      return;
    }
    if (this.playerMode === 'car') {
      this.exitVehicle();
    }
    this.playerMode = 'bike';
    this.player.forceHolster();
    this.player.root.visible = true;
    this.vehicles.summonBikeAt(this.playerPos, this.yaw);
    this.snapCamera = true;
    this.sound.playClick();
    this.syncChips();
    this.hud.showEventToast('骑行校园单车 · Shift 加速 · Y 下车', 2.2);
  }

  public exitVehicle(): void {
    if (this.playerMode !== 'car' && this.playerMode !== 'bike') return;
    const basePos = this.playerMode === 'car' ? this.vehicles.carPos : this.vehicles.bikePos;
    const baseYaw = this.playerMode === 'car' ? this.vehicles.carYaw : this.vehicles.bikeYaw;
    const rightX = Math.cos(baseYaw);
    const rightZ = -Math.sin(baseYaw);
    this.playerPos.set(basePos.x + rightX * 2.1, 0, basePos.z + rightZ * 2.1);
    this.yaw = baseYaw;
    this.playerMode = 'foot';
    this.player.root.visible = true;
    this.snapCamera = true;
    this.syncChips();
    this.sound.playClick();
  }

  public toggleClassroom(): void {
    if (this.playerMode === 'indoor') {
      this.classroom.group.visible = false;
      this.playerMode = 'foot';
      this.playerPos.copy(this.savedOutdoorPos);
      this.yaw = this.savedOutdoorYaw;
      this.pitch = 0.12;
      this.player.root.visible = true;
      this.snapCamera = true;
      this.syncChips();
      this.hud.showEventToast('已走出第一教学楼，回到升旗广场', 2.0);
    } else {
      if (this.playerMode === 'car' || this.playerMode === 'bike') this.exitVehicle();
      this.savedOutdoorPos.copy(this.playerPos);
      this.savedOutdoorYaw = this.yaw;
      this.classroom.group.visible = true;
      this.playerMode = 'indoor';
      this.player.forceHolster();
      this.playerPos.copy(this.classroom.spawnPos);
      this.yaw = this.classroom.spawnYaw;
      this.pitch = -0.02;
      this.player.root.visible = true;
      this.snapCamera = true;
      this.syncChips();
      this.hud.showEventToast('已进入【第一教学楼 · 高三(1)班教室】· 按 L 走出教室', 3.2);
    }
    this.sound.playClick();
  }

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
    this.hud.showEventToast(`已解锁并装备：${opt.name}！`, 2.4);
  }

  public upgradeEngine(): void {
    if (this.save.engineLevel >= 3) return;
    if (this.save.coins < 200) {
      this.hud.showEventToast(`金币不足！升级引擎需要 200 金币`, 2.2);
      return;
    }
    this.addCoins(-200);
    this.save.engineLevel++;
    this.vehicles.engineLevel = this.save.engineLevel;
    this.persistSave();
    this.refreshMenu();
    this.sound.playMissionComplete();
    this.hud.showEventToast(`引擎已升级至 Lv.${this.save.engineLevel}！极速大幅提升！`, 2.6);
  }

  public startMission(missionId: string): void {
    if (this.playerMode === 'indoor') this.toggleClassroom();
    const spec = this.missions.startMission(missionId);
    if (!spec) return;
    const [sx, sy, sz] = spec.startPos;
    this.playerPos.set(sx, sy, sz);
    this.yaw = spec.startYaw;
    this.pitch = 0.08;
    if (spec.needCar) {
      this.vehicles.carPos.set(sx, sy, sz);
      this.vehicles.carYaw = spec.startYaw;
      this.vehicles.carSpeed = 0;
      this.vehicles.carGroup.position.set(sx, sy, sz);
      this.vehicles.carGroup.rotation.set(0, spec.startYaw, 0);
      this.enterCar();
    } else if (this.playerMode === 'car' || this.playerMode === 'bike') {
      this.exitVehicle();
    }
    if (spec.type === 'evade') {
      this.stats.wantedLevel = 3;
      this.agents.activatePursuit(3, this.playerPos);
      this.hud.updateStats(this.stats);
    } else if (spec.type === 'defend') {
      this.player.weaponEquipped = true;
      this.syncChips();
    }
    this.snapCamera = true;
    this.refreshMenu();
    this.hud.showEventToast(`任务开始：${spec.title}！`, 2.8);
    this.hud.showBroadcast(`🎯 ${spec.shortDesc}`, 5.2);
  }

  public toggleWeaponEquipped(): void {
    if (this.playerMode === 'indoor') {
      this.hud.showEventToast('教室里不能掏火箭筒哦，按 L 出去炸教学楼吧！', 2.4);
      return;
    }
    if (this.playerMode === 'car' || this.playerMode === 'bike') {
      this.exitVehicle();
    }
    this.player.weaponEquipped = !this.player.weaponEquipped;
    if (this.player.weaponEquipped) this.cameraMode = 'shoulder';
    this.syncChips();
    this.sound.playClick();
  }

  public toggleAmmoMode(): void {
    this.ammoMode = this.ammoMode === 'rpg' ? 'cluster' : 'rpg';
    this.syncChips();
    this.hud.showEventToast(
      this.ammoMode === 'cluster' ? '已切换：集束爆破弹（空中分裂4发！）' : '已切换：标准高爆火箭弹',
      2.0,
    );
    this.sound.playClick();
  }

  public teleportToLandmark(buildingId: string): void {
    if (this.playerMode === 'indoor') this.toggleClassroom();
    if (this.playerMode === 'car' || this.playerMode === 'bike') this.exitVehicle();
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
    this.hud.showEventToast(`已到达：${b.spec.name}`, 2.0);
    this.sound.playClick();
  }

  public rebuildCampus(): void {
    const count = this.destruction.rebuildAll();
    if (count === 0) {
      this.hud.showEventToast('全校建筑完好无损，按 2 掏出火箭筒开炸吧！', 2.2);
    }
  }

  public tryJump(): void {
    if (this.playerMode !== 'foot' && this.playerMode !== 'indoor') return;
    if (this.grounded) {
      this.playerVelY = 8.4;
      this.grounded = false;
    }
  }

  public tryFireRocket(): void {
    if (this.hud.modalOpen || this.fireCooldown > 0) return;
    if (this.playerMode === 'indoor') {
      this.hud.showEventToast('教室内禁止发射火箭，按 L 出去再炸！', 2.0);
      return;
    }
    if (this.playerMode === 'car' || this.playerMode === 'bike') {
      this.exitVehicle();
    }
    if (!this.player.weaponEquipped) {
      this.player.weaponEquipped = true;
      this.cameraMode = 'shoulder';
      this.syncChips();
    }

    this.fireCooldown = this.ammoMode === 'cluster' ? 0.72 : 0.42;
    this.stats.rocketsFired++;
    this.player.triggerRecoil();
    this.hud.flashCrosshairFire();
    this.cameraShake = Math.min(1.0, this.cameraShake + 0.18);

    const muzzle = this.player.getMuzzleWorldPosition();
    const dir = this.aimWorldPoint.clone().sub(muzzle).normalize();
    this.destruction.fireRocket(muzzle, dir, this.ammoMode);
  }

  public tryEmpPulse(): void {
    if (this.hud.modalOpen || this.empCooldown > 0 || this.playerMode === 'indoor') return;
    this.empCooldown = 1.8;
    this.sound.playEmpPulse();
    const center = this.playerMode === 'car' ? this.vehicles.carPos : this.playerMode === 'bike' ? this.vehicles.bikePos : this.playerPos;
    this.destruction.spawnEmpWave(center);
    this.hud.flashScreen('rgba(56, 189, 248, 0.28)', 0.24);
    this.cameraShake = Math.min(1.0, this.cameraShake + 0.22);

    const stunnedDrones = this.agents.triggerEmpPulse(center);
    const killedRobots = this.missions.damageRobotsNear(center, 36);
    if (stunnedDrones > 0 || killedRobots > 0) {
      const reward = stunnedDrones * 80 + killedRobots * 60;
      this.stats.dronesStunned += stunnedDrones;
      this.addCoins(reward);
      const parts: string[] = [];
      if (stunnedDrones > 0) parts.push(`瘫痪 ${stunnedDrones} 架巡逻机`);
      if (killedRobots > 0) parts.push(`击毁 ${killedRobots} 台机器人`);
      this.hud.showEventToast(`EMP 脉冲命中！${parts.join('、')} (+${reward} 金币)`, 2.5);
    } else {
      this.hud.showEventToast('EMP 脉冲已释放！', 1.4);
    }
  }

  // ===== Inputs =====
  private bindInputs(): void {
    window.addEventListener('resize', () => this.applyViewportLayout());
    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => this.applyViewportLayout(), 120);
    });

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
          // If holding RPG & buildings destroyed, M rebuilds immediately just like friend's video!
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
        this.tryFireRocket();
      } else if (code === 'KeyJ') {
        this.tryEmpPulse();
      } else if (code === 'Digit2') {
        this.toggleWeaponEquipped();
      } else if (code === 'Digit3') {
        this.toggleAmmoMode();
      } else if (code === 'KeyF') {
        if (this.playerMode === 'car' || this.playerMode === 'bike') this.exitVehicle();
        else if (this.vehicles.isNearCar(this.playerPos)) this.enterCar();
        else this.hud.showEventToast('附近没有跑车，按 R 键可一键召唤「泉江 GT」！', 2.0);
      } else if (code === 'KeyR') {
        this.handleCarButton();
      } else if (code === 'KeyY') {
        this.toggleBike();
      } else if (code === 'KeyL') {
        this.toggleClassroom();
      } else if (code === 'KeyT') {
        this.cycleWeather();
      } else if (code === 'KeyV' || code === 'KeyG') {
        this.cycleCameraMode();
      } else if (code === 'KeyB') {
        this.sound.toggle();
      } else if (code === 'KeyN') {
        this.save.patrolEnabled = !this.save.patrolEnabled;
        this.persistSave();
        if (!this.save.patrolEnabled) this.agents.resetPursuit();
        this.hud.showEventToast(this.save.patrolEnabled ? '已开启教导处巡逻追踪' : '已暂停教导处巡逻追踪', 2.0);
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
      if (wasClick && this.player.weaponEquipped && this.playerMode === 'foot') {
        this.tryFireRocket();
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ===== Frame Updates =====
  private updateMovement(dt: number): void {
    if (this.keys.has('KeyI')) this.pitch = Math.min(0.85, this.pitch + 1.15 * dt);
    if (this.keys.has('KeyO')) this.pitch = Math.max(-0.55, this.pitch - 1.15 * dt);
    if (this.keys.has('KeyQ')) this.yaw += 1.65 * dt;
    if (this.keys.has('KeyE')) this.yaw -= 1.65 * dt;

    let fwdIn = 0;
    let rightIn = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwdIn += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwdIn -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rightIn += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rightIn -= 1;
    rightIn += this.joyX;
    fwdIn -= this.joyZ;

    if (this.playerMode === 'car') {
      const nitro = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileNitro;
      const drift = this.keys.has('Space') || this.mobileDrift;
      const { speedKmh, nitroActive } = this.vehicles.updateCarDriving(
        dt,
        THREE.MathUtils.clamp(fwdIn, -1, 1),
        THREE.MathUtils.clamp(rightIn, -1, 1),
        nitro,
        drift,
        this.campus.colliders,
        () => {
          this.addCoins(60);
          this.sound.playStarCollect();
          this.hud.showEventToast('🔥 飞跃校园跳台！特技奖励 +60 金币！', 2.4);
        },
      );
      if (nitroActive && this.nitroSoundCooldown <= 0) {
        this.nitroSoundCooldown = 0.45;
        this.sound.playNitroWhoosh();
      }
      this.playerPos.copy(this.vehicles.carPos);
      // Smoothly follow car heading when not actively dragging camera
      if (!this.dragActive) {
        const diff = Math.atan2(
          Math.sin(this.vehicles.carYaw - this.yaw),
          Math.cos(this.vehicles.carYaw - this.yaw),
        );
        this.yaw += diff * Math.min(1, dt * 5.2);
      }
      this.hud.updateEnergyAndSpeed(this.vehicles.energy, speedKmh);
      return;
    }

    if (this.playerMode === 'bike') {
      const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileNitro;
      const brake = this.keys.has('Space') || this.mobileDrift;
      const { speedKmh } = this.vehicles.updateBikeRiding(
        dt,
        THREE.MathUtils.clamp(fwdIn, -1, 1),
        THREE.MathUtils.clamp(rightIn, -1, 1),
        sprint,
        brake,
        this.campus.colliders,
      );
      this.playerPos.copy(this.vehicles.bikePos);
      this.player.root.position.set(this.vehicles.bikePos.x, 0.35, this.vehicles.bikePos.z);
      this.player.root.rotation.y = this.vehicles.bikeYaw;
      this.player.update(dt, Math.abs(this.vehicles.bikeSpeed) * 0.6, 0, true);
      if (!this.dragActive) {
        const diff = Math.atan2(
          Math.sin(this.vehicles.bikeYaw - this.yaw),
          Math.cos(this.vehicles.bikeYaw - this.yaw),
        );
        this.yaw += diff * Math.min(1, dt * 5.0);
      }
      this.hud.updateEnergyAndSpeed(this.vehicles.energy, speedKmh);
      return;
    }

    // Foot / Indoor walking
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
        const b = this.classroom.bounds;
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
  }

  private collidesBuilding(x: number, z: number): boolean {
    const pad = 0.65;
    for (const c of this.campus.colliders) {
      if (!c.active) continue;
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) {
        return true;
      }
    }
    return false;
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
    } else if (this.playerMode === 'car') {
      dist = 8.4;
      pivotH = 2.55;
    } else if (this.playerMode === 'bike') {
      dist = 5.8;
      pivotH = 2.05;
    } else if (this.player.weaponEquipped) {
      dist = 4.6;
      rightOff = 1.15;
      pivotH = 1.82;
    } else if (this.cameraMode === 'orbit') {
      dist = 8.8;
      pivotH = 2.2;
    }

    const pivot = new THREE.Vector3(
      this.playerPos.x,
      this.playerPos.y + pivotH,
      this.playerPos.z,
    ).addScaledVector(right, rightOff);
    const desiredCamPos = pivot.clone().addScaledVector(fwd, -dist);
    const minCamY = this.playerMode === 'indoor' ? -59.0 : 1.15;
    desiredCamPos.y = Math.max(minCamY, desiredCamPos.y) + shakeY;
    desiredCamPos.x += shakeX;
    if (this.playerMode === 'indoor') {
      const b = this.classroom.bounds;
      desiredCamPos.x = THREE.MathUtils.clamp(desiredCamPos.x, b.minX + 0.12, b.maxX - 0.12);
      desiredCamPos.z = THREE.MathUtils.clamp(desiredCamPos.z, b.minZ + 0.12, b.maxZ - 0.12);
      desiredCamPos.y = THREE.MathUtils.clamp(desiredCamPos.y, -59.0, -56.25);
    }

    if (this.snapCamera) {
      this.camera.position.copy(desiredCamPos);
      this.snapCamera = false;
    } else {
      this.camera.position.lerp(desiredCamPos, Math.min(1, dt * 15));
    }
    this.camera.lookAt(pivot.clone().addScaledVector(fwd, 55));

    // Aim Raycast when holding RPG outdoors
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

  private updateAmbientCampus(elapsed: number): void {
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
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const elapsed = now * 0.001;

    if (!this.hud.modalOpen) {
      this.stats.elapsedSeconds += dt;
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      this.empCooldown = Math.max(0, this.empCooldown - dt);
      this.nitroSoundCooldown = Math.max(0, this.nitroSoundCooldown - dt);
      this.updateMovement(dt);
    }

    this.vehicles.updateIdlePrompt(this.playerPos, this.playerMode === 'foot');
    this.destruction.update(dt);

    const activePos = this.playerMode === 'indoor' ? this.savedOutdoorPos : this.playerPos;
    const missionView = this.missions.update(dt, activePos, {
      onStarCollected: (starId, label, count) => {
        this.save.collectedStars.push(starId);
        this.stats.starsCollected = count;
        this.addCoins(50);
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
        this.addCoins(m.reward);
        this.sound.playMissionComplete();
        this.celebrationTimer = 3.5;
        this.hud.showEventToast(`🏆 任务完成：${m.title} (+${m.reward} 金币)！`, 4.0);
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
      this.agents.update(
        dt,
        this.playerPos,
        () => {
          const penalty = Math.min(this.stats.coins, 50);
          this.addCoins(-penalty);
          if (this.playerMode === 'car' || this.playerMode === 'bike') this.exitVehicle();
          this.playerPos.set(-36, 0, 76);
          this.yaw = 0;
          this.snapCamera = true;
          this.hud.showEventToast(`被教导处巡逻机拦停，返回新南大门（-${penalty} 金币）`, 3.4);
          this.hud.flashScreen('rgba(239, 68, 68, 0.34)', 0.32);
        },
        () => this.sound.playDroneAlert(),
      );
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

    this.updateCameraAndTargeting(dt);
    this.updateAmbientCampus(elapsed);
    this.hud.update(dt);
    this.hud.updateDroneBar(this.agents.isPursuing, this.agents.pursuitProgress);

    this.minimapTick += dt;
    if (this.minimapTick >= 0.06) {
      this.minimapTick = 0;
      this.hud.drawMaps(
        activePos,
        this.yaw,
        this.playerMode,
        this.campus.buildings,
        this.vehicles.carPos,
        this.vehicles.bikePos,
        this.missions.stars,
        missionView.waypoint,
        this.agents.drones.map((d) => ({ pos: d.pos, active: d.active, stunned: d.stunTimer > 0 })),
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
      toggleRpg: () => this.toggleWeaponEquipped(),
      enterCar: () => this.handleCarButton(),
      toggleBike: () => this.toggleBike(),
      toggleClassroom: () => this.toggleClassroom(),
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
        if (this.playerMode === 'bike') {
          this.vehicles.bikePos.set(x, 0, z);
          this.vehicles.bikeYaw = yaw;
          this.vehicles.bikeGroup.position.set(x, 0, z);
          this.vehicles.bikeGroup.rotation.y = yaw;
        } else if (this.playerMode === 'car') {
          this.vehicles.carPos.set(x, 0, z);
          this.vehicles.carYaw = yaw;
          this.vehicles.carGroup.position.set(x, 0, z);
          this.vehicles.carGroup.rotation.set(0, yaw, 0);
        }
        this.snapCamera = true;
      },
      fire: () => {
        this.fireCooldown = 0;
        this.tryFireRocket();
      },
      pulse: () => {
        this.empCooldown = 0;
        this.tryEmpPulse();
      },
      rebuild: () => this.rebuildCampus(),
      getState: () => ({
        mode: this.playerMode,
        weather: this.weather,
        cameraMode: this.cameraMode,
        weaponEquipped: this.player.weaponEquipped,
        virtualLandscape: this.virtualLandscape,
        stageWidth: this.stageWidth,
        stageHeight: this.stageHeight,
        yaw: this.yaw,
        pitch: this.pitch,
        playerPos: { x: this.playerPos.x, z: this.playerPos.z },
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
