import * as THREE from 'three';
import type { AmmoMode, BuildingRuntime, CameraMode, GameStats, WeatherMode } from './types';
import { SoundEngine } from './engine/audio';
import { makeSkyTexture } from './engine/textures';
import { buildSuichuanCampus, type BuiltCampus } from './world/campusBuilder';
import { CAMPUS_BOUNDS, PLAYER_SPAWN } from './world/campusData';
import { PlayerAvatar } from './gameplay/player';
import { DestructionSystem } from './gameplay/destruction';
import { DronesAndNpcsSystem } from './gameplay/dronesAndNpcs';
import { GameHud } from './ui/hud';

/**
 * 《轰炸遂中 · 江西省遂川中学 3D 校园大冒险》主游戏控制器
 */
export class SuichuanGame {
  private readonly appRoot: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sound = new SoundEngine();

  private readonly campus: BuiltCampus;
  private readonly player: PlayerAvatar;
  private readonly destruction: DestructionSystem;
  private readonly agents: DronesAndNpcsSystem;
  private readonly hud: GameHud;

  // Responsive mobile virtual landscape state
  private orientationPref: 'auto' | 'landscape' | 'portrait' = 'auto';
  private virtualLandscape = false;
  private stageWidth = window.innerWidth;
  private stageHeight = window.innerHeight;

  // Lighting & Sky
  private readonly skyMesh: THREE.Mesh;
  private readonly skyTextures: Record<WeatherMode, THREE.CanvasTexture>;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;

  // Player kinematic & aiming state
  private readonly playerPos = new THREE.Vector3(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
  private playerVelY = 0;
  private grounded = true;
  private yaw = PLAYER_SPAWN.yaw;
  private pitch = 0.14; // Showcase entire 第一教学楼 + Silver Observatory Dome on first frame!
  private cameraShake = 0;
  private snapCamera = true;

  // Mode & input state
  private started = false;
  private weather: WeatherMode = 'day';
  private cameraMode: CameraMode = 'shoulder';
  private ammoMode: AmmoMode = 'rpg';
  private fireCooldown = 0;
  private empCooldown = 0;
  private celebrationTimer = 0;
  private minimapTick = 0;

  private readonly keys = new Set<string>();
  private joyX = 0;
  private joyZ = 0;
  private dragActive = false;
  private dragPointerId: number | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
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

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x9bc5e8, 0.0024);

    this.camera = new THREE.PerspectiveCamera(
      56,
      window.innerWidth / window.innerHeight,
      0.2,
      620,
    );

    // Sky dome with procedural clouds
    this.skyTextures = {
      day: makeSkyTexture('day'),
      sunset: makeSkyTexture('sunset'),
      night: makeSkyTexture('night'),
    };
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(340, 32, 20),
      new THREE.MeshBasicMaterial({ map: this.skyTextures.day, side: THREE.BackSide, fog: false }),
    );
    this.scene.add(this.skyMesh);

    // Bright sunny South-West daytime lighting illuminating 第一教学楼, 图书馆, 新南大门, 综合楼 & 大食堂!
    this.hemiLight = new THREE.HemisphereLight(0xeef7ff, 0x628558, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff9ee, 1.72);
    this.sunLight.position.set(-92, 116, 84);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    const d = 128;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);

    // Build 江西省遂川中学 Campus!
    this.campus = buildSuichuanCampus(this.scene);

    // Build Player Avatar
    this.player = new PlayerAvatar();
    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.yaw;
    this.scene.add(this.player.root);

    this.stats = {
      coins: 0,
      wantedLevel: 0,
      rocketsFired: 0,
      dronesStunned: 0,
      destroyedCount: 0,
      totalBuildings: this.campus.buildings.length,
      elapsedSeconds: 0,
      victoryShown: false,
    };

    // Destruction System
    this.destruction = new DestructionSystem(
      this.scene,
      this.campus.buildings,
      this.campus.allHitTargets,
      this.sound,
      {
        onBuildingHit: (b) => {
          this.hud.showHitMarker();
          this.stats.coins += 25;
          this.stats.wantedLevel = Math.min(5, Math.max(1, this.stats.wantedLevel));
          this.agents.activatePursuit(this.stats.wantedLevel, this.playerPos);
          this.hud.updateStats(this.stats);
          if (this.aimedBuilding?.spec.id === b.spec.id) {
            this.hud.updateTargetCrosshair(b, this.player.weaponEquipped);
          }
        },
        onBuildingCollapsed: (b) => {
          this.stats.coins += b.spec.rewardCoins;
          this.stats.destroyedCount = this.campus.buildings.filter(
            (x) => x.state === 'destroyed' || x.state === 'collapsing',
          ).length;
          this.stats.wantedLevel = Math.min(5, Math.ceil((this.stats.destroyedCount / 3) + 1));
          this.agents.activatePursuit(this.stats.wantedLevel, this.playerPos);

          this.hud.updateStats(this.stats);
          this.hud.showEventToast(`${b.spec.name} 已倒塌 · M 可重建`, 3.6);
          this.hud.showBroadcast(b.spec.collapseQuote, 5.2);
          this.hud.flashScreen('rgba(255, 165, 60, 0.22)', 0.18);
          this.hud.refreshLandmarkDirectory(this.campus.buildings);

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
        },
        onAllRebuilt: () => {
          this.stats.destroyedCount = 0;
          this.stats.wantedLevel = 0;
          this.stats.victoryShown = false;
          this.agents.resetPursuit();
          this.hud.updateStats(this.stats);
          this.hud.showEventToast('江西省遂川中学 已全部重建完成！', 2.8);
          this.hud.refreshLandmarkDirectory(this.campus.buildings);
        },
      },
    );

    // Patrol Drones & Campus NPCs
    this.agents = new DronesAndNpcsSystem(this.scene);

    // HUD & Controls
    this.hud = new GameHud({
      onStartPlay: () => this.startGame('shoulder'),
      onStartTour: () => this.startGame('drone'),
      onCycleWeather: () => this.cycleWeather(),
      onCycleCamera: () => this.cycleCameraMode(),
      onToggleOrientation: () => this.toggleOrientationMode(),
      onToggleFullscreen: () => this.toggleFullscreenLandscape(),
      onToggleAudio: () => this.sound.toggle(),
      onRebuildAll: () => this.rebuildCampus(),
      onTeleportTo: (id) => this.teleportToLandmark(id),
      onMobileFire: () => this.tryFireRocket(),
      onMobilePulse: () => this.tryEmpPulse(),
      onMobileToggleAmmo: () => this.toggleAmmoMode(),
      onMobileJump: () => this.tryJump(),
      onMobileToggleWeapon: () => this.toggleWeaponEquipped(),
      onMobileJoystick: (dx, dz) => {
        this.joyX = dx;
        this.joyZ = dz;
      },
    });
    this.hud.refreshLandmarkDirectory(this.campus.buildings);
    this.hud.updateStats(this.stats);
    this.hud.updateModeLabels(this.weather, this.cameraMode, this.player.weaponEquipped, this.ammoMode);

    this.applyViewportLayout();
    this.bindInputs();
    this.exposeAutomationBridge();
    this.loop();
  }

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

    // Auto-rotate to full horizontal landscape on phones/WeChat when held in portrait!
    if (this.orientationPref === 'landscape') {
      this.virtualLandscape = isPortrait;
    } else if (this.orientationPref === 'portrait') {
      this.virtualLandscape = false;
    } else {
      this.virtualLandscape = mobileLike && isPortrait;
    }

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
    if (this.virtualLandscape) {
      this.orientationPref = 'portrait';
    } else if (isPortrait) {
      this.orientationPref = 'landscape';
    } else {
      this.hud.showEventToast('当前已是横屏视野，直接畅玩即可！', 2.0);
      return;
    }
    this.applyViewportLayout();
    this.sound.playClick();
    this.hud.showEventToast(
      this.virtualLandscape ? '已切换：横屏游玩模式（横握手机体验更佳）' : '已切换：竖屏模式',
      2.2,
    );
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
          if (orient && typeof orient.lock === 'function') {
            void orient.lock('landscape').catch(() => {});
          }
        })
        .catch(() => {});
    } else if (window.innerHeight > window.innerWidth) {
      // WeChat / iOS Safari fallback: guarantee virtual landscape!
      this.orientationPref = 'landscape';
      this.applyViewportLayout();
    }
  }

  public startGame(mode: CameraMode = 'shoulder'): void {
    this.sound.unlock();
    this.sound.playClick();
    this.started = true;
    this.cameraMode = mode;
    this.snapCamera = true;
    this.hud.showGameplayHud();
    this.hud.updateModeLabels(this.weather, this.cameraMode, this.player.weaponEquipped, this.ammoMode);
    if (this.virtualLandscape) {
      this.hud.showEventToast('已自动切换横屏模式 · 横握手机畅玩更爽！', 3.0);
    }
    this.hud.showBroadcast('📢 欢迎回到江西省遂川中学！瞄准建筑左键/K发射火箭，M键可随时一键重建', 5.0);
  }

  public setWeather(mode: WeatherMode): void {
    this.weather = mode;
    (this.skyMesh.material as THREE.MeshBasicMaterial).map = this.skyTextures[mode];
    (this.skyMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;

    const nightGlow = mode === 'night' ? 0.85 : mode === 'sunset' ? 0.25 : 0;
    for (const b of this.campus.buildings) {
      for (const wm of b.windowMaterials) {
        wm.emissive.setHex(mode === 'night' ? 0xffd27d : 0xff9b42);
        wm.emissiveIntensity = nightGlow;
      }
    }
    for (const bulb of this.campus.lampBulbs) {
      bulb.emissiveIntensity = mode === 'night' ? 2.4 : mode === 'sunset' ? 1.0 : 0.2;
    }

    if (mode === 'day') {
      this.sunLight.color.setHex(0xfff9ee);
      this.sunLight.intensity = 1.72;
      this.sunLight.position.set(-92, 116, 84);
      this.hemiLight.color.setHex(0xeef7ff);
      this.hemiLight.groundColor.setHex(0x628558);
      this.hemiLight.intensity = 1.05;
      this.scene.fog = new THREE.FogExp2(0xa4cdf0, 0.0021);
      this.renderer.toneMappingExposure = 1.1;
    } else if (mode === 'sunset') {
      this.sunLight.color.setHex(0xff9b54);
      this.sunLight.intensity = 1.45;
      this.sunLight.position.set(-115, 42, 48);
      this.hemiLight.color.setHex(0xffc99e);
      this.hemiLight.groundColor.setHex(0x4b3b42);
      this.hemiLight.intensity = 0.68;
      this.scene.fog = new THREE.FogExp2(0xd68c65, 0.0028);
      this.renderer.toneMappingExposure = 1.05;
    } else {
      this.sunLight.color.setHex(0x7ca6e8);
      this.sunLight.intensity = 0.58;
      this.sunLight.position.set(-60, 95, -50);
      this.hemiLight.color.setHex(0x304a78);
      this.hemiLight.groundColor.setHex(0x162030);
      this.hemiLight.intensity = 0.52;
      this.scene.fog = new THREE.FogExp2(0x121f38, 0.0032);
      this.renderer.toneMappingExposure = 1.0;
    }

    this.hud.updateModeLabels(this.weather, this.cameraMode, this.player.weaponEquipped, this.ammoMode);
  }

  public cycleWeather(): void {
    const order: WeatherMode[] = ['day', 'sunset', 'night'];
    const next = order[(order.indexOf(this.weather) + 1) % order.length];
    this.setWeather(next);
    this.sound.playClick();
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['shoulder', 'orbit', 'drone'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.hud.updateModeLabels(this.weather, this.cameraMode, this.player.weaponEquipped, this.ammoMode);
    this.sound.playClick();
  }

  public toggleWeaponEquipped(): void {
    this.player.weaponEquipped = !this.player.weaponEquipped;
    this.hud.updateModeLabels(this.weather, this.cameraMode, this.player.weaponEquipped, this.ammoMode);
    this.sound.playClick();
  }

  public toggleAmmoMode(): void {
    this.ammoMode = this.ammoMode === 'rpg' ? 'cluster' : 'rpg';
    this.hud.updateModeLabels(this.weather, this.cameraMode, this.player.weaponEquipped, this.ammoMode);
    this.hud.showEventToast(
      this.ammoMode === 'cluster' ? '已切换：集束爆破弹（空中分裂4发！）' : '已切换：标准高爆火箭弹',
      2.0,
    );
    this.sound.playClick();
  }

  public teleportToLandmark(buildingId: string): void {
    const b = this.destruction.getBuildingById(buildingId);
    if (!b) return;
    const [tx, ty, tz] = b.spec.teleportPos;
    this.playerPos.set(tx, ty, tz);
    this.playerVelY = 0;
    this.yaw = b.spec.teleportYaw;
    this.pitch = 0.12;
    this.snapCamera = true;
    if (this.cameraMode === 'drone') {
      this.cameraMode = 'shoulder';
      this.hud.updateModeLabels(this.weather, this.cameraMode, this.player.weaponEquipped, this.ammoMode);
    }
    this.hud.showEventToast(`已到达：${b.spec.name}`, 2.0);
    this.sound.playClick();
  }

  public rebuildCampus(): void {
    const count = this.destruction.rebuildAll();
    if (count === 0) {
      this.hud.showEventToast('全校建筑完好无损，快去发射火箭弹吧！', 2.0);
    }
  }

  public tryJump(): void {
    if (this.grounded) {
      this.playerVelY = 8.4;
      this.grounded = false;
    }
  }

  public tryFireRocket(): void {
    if (!this.started || this.hud.modalOpen || this.fireCooldown > 0) return;
    if (!this.player.weaponEquipped) {
      this.player.weaponEquipped = true;
      this.hud.updateModeLabels(this.weather, this.cameraMode, true, this.ammoMode);
    }

    this.fireCooldown = this.ammoMode === 'cluster' ? 0.72 : 0.42;
    this.stats.rocketsFired++;
    this.player.triggerRecoil();
    this.hud.flashCrosshairFire();
    this.cameraShake = Math.min(1.0, this.cameraShake + 0.18);

    const muzzle = this.player.getMuzzleWorldPosition();
    const targetPoint = this.aimWorldPoint.clone();
    const dir = targetPoint.sub(muzzle).normalize();
    this.destruction.fireRocket(muzzle, dir, this.ammoMode);
  }

  public tryEmpPulse(): void {
    if (!this.started || this.hud.modalOpen || this.empCooldown > 0) return;
    this.empCooldown = 2.0;
    this.sound.playEmpPulse();
    this.destruction.spawnEmpWave(this.playerPos);
    this.hud.flashScreen('rgba(56, 189, 248, 0.28)', 0.24);
    this.cameraShake = Math.min(1.0, this.cameraShake + 0.22);

    const stunned = this.agents.triggerEmpPulse(this.playerPos);
    if (stunned > 0) {
      this.stats.dronesStunned += stunned;
      this.stats.coins += stunned * 80;
      this.hud.updateStats(this.stats);
      this.hud.showEventToast(`EMP 脉冲命中！瘫痪 ${stunned} 架教导处巡逻机 (+${stunned * 80} 金币)`, 2.5);
    } else {
      this.hud.showEventToast('EMP 脉冲已释放！', 1.5);
    }
  }

  private bindInputs(): void {
    window.addEventListener('resize', () => this.applyViewportLayout());
    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => this.applyViewportLayout(), 120);
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);

      if (!this.started) {
        if (code === 'Enter' || code === 'Space') {
          this.startGame('shoulder');
        }
        return;
      }

      if (code === 'Tab') {
        e.preventDefault();
        this.hud.toggleModal();
        return;
      }
      if (code === 'Escape') {
        if (this.hud.modalOpen) this.hud.setModalOpen(false);
        return;
      }
      if (this.hud.modalOpen) return;

      if (code === 'Space') {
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
      } else if (code === 'KeyM') {
        this.rebuildCampus();
      } else if (code === 'KeyT') {
        this.cycleWeather();
      } else if (code === 'KeyV') {
        this.cycleCameraMode();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Seamless drag-to-aim & click-to-fire (matches friend's "拖动瞄准 / 左键发射"!)
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.started || this.hud.modalOpen) return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      this.sound.unlock();
      this.dragActive = true;
      this.dragPointerId = e.pointerId;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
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
      // Map physical screen delta into #app's 90° clockwise landscape coordinate space!
      const dx = this.virtualLandscape ? rawDy : rawDx;
      const dy = this.virtualLandscape ? -rawDx : rawDy;
      this.dragDistance += Math.hypot(dx, dy);

      const sensitivity = e.pointerType === 'touch' ? 0.0055 : 0.0038;
      this.yaw -= dx * sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity, -0.58, 0.88);
    });

    const endDrag = (e: PointerEvent) => {
      if (!this.dragActive || e.pointerId !== this.dragPointerId) return;
      const wasClick = this.dragDistance < 7 && e.button === 0 && e.pointerType !== 'touch';
      this.dragActive = false;
      this.dragPointerId = null;
      if (wasClick) {
        this.tryFireRocket();
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private updatePlayerMovement(dt: number): void {
    // I / O keyboard pitch control (exact match to friend's bottom bar "I/O 俯仰"!)
    if (this.keys.has('KeyI')) {
      this.pitch = Math.min(0.88, this.pitch + 1.15 * dt);
    }
    if (this.keys.has('KeyO')) {
      this.pitch = Math.max(-0.58, this.pitch - 1.15 * dt);
    }
    if (this.keys.has('KeyQ')) {
      this.yaw += 1.65 * dt;
    }
    if (this.keys.has('KeyE')) {
      this.yaw -= 1.65 * dt;
    }

    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    // Combine with mobile joystick
    moveRight += this.joyX;
    moveForward -= this.joyZ;

    const len = Math.hypot(moveForward, moveRight);
    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const moveSpeed = (sprinting ? 18.5 : 11.2) * (this.cameraMode === 'drone' ? 1.9 : 1.0);
    let actualHorizSpeed = 0;

    if (len > 0.05) {
      const f = moveForward / Math.max(1, len);
      const r = moveRight / Math.max(1, len);
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      const dx = (fwdX * f + rightX * r) * moveSpeed * dt;
      const dz = (fwdZ * f + rightZ * r) * moveSpeed * dt;

      const nextX = THREE.MathUtils.clamp(this.playerPos.x + dx, CAMPUS_BOUNDS.minX + 2, CAMPUS_BOUNDS.maxX - 2);
      const nextZ = THREE.MathUtils.clamp(this.playerPos.z + dz, CAMPUS_BOUNDS.minZ + 2, CAMPUS_BOUNDS.maxZ - 2);

      if (!this.collidesBuilding(nextX, this.playerPos.z)) {
        this.playerPos.x = nextX;
      }
      if (!this.collidesBuilding(this.playerPos.x, nextZ)) {
        this.playerPos.z = nextZ;
      }
      actualHorizSpeed = moveSpeed * Math.min(1, len);
    }

    // Vertical gravity & jump
    this.playerVelY -= 22 * dt;
    this.playerPos.y += this.playerVelY * dt;
    if (this.playerPos.y <= 0) {
      this.playerPos.y = 0;
      this.playerVelY = 0;
      this.grounded = true;
    }

    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.yaw;
    this.player.update(dt, actualHorizSpeed, this.pitch, this.grounded);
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

  private updateCameraAndTargeting(dt: number, elapsed: number): void {
    this.skyMesh.position.copy(this.playerPos);

    if (!this.started) {
      // Sweeping cinematic drone preview over Suichuan Middle School behind start overlay!
      const angle = elapsed * 0.16 - 0.55;
      this.camera.position.set(
        8 + Math.cos(angle) * 58,
        28 + Math.sin(elapsed * 0.25) * 4,
        -4 + Math.sin(angle) * 58,
      );
      this.camera.lookAt(14, 10, -4);
      return;
    }

    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.75;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.75;

    const fwd = new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    if (this.cameraMode === 'drone') {
      // High aerial bird's-eye drone camera over campus (matching Bilibili MV aerial angle!)
      const camPos = new THREE.Vector3(
        this.playerPos.x - fwd.x * 46,
        Math.max(26, this.playerPos.y + 38),
        this.playerPos.z - fwd.z * 46,
      );
      this.camera.position.lerp(camPos, Math.min(1, dt * 6));
      this.camera.lookAt(this.playerPos.x + fwd.x * 20, 4, this.playerPos.z + fwd.z * 20);
      this.hud.updateTargetCrosshair(null, false);
      return;
    }

    // Over-the-Shoulder Third-Person Framing (exact match to friend's video: character slightly left, RPG barrel aiming center!)
    const dist = this.cameraMode === 'orbit' ? 9.5 : 4.6;
    const rightOffset = this.cameraMode === 'orbit' ? 0.5 : 1.15;
    const pivot = new THREE.Vector3(
      this.playerPos.x,
      this.playerPos.y + 1.82,
      this.playerPos.z,
    ).addScaledVector(right, rightOffset);

    const desiredCamPos = pivot.clone().addScaledVector(fwd, -dist);
    desiredCamPos.y = Math.max(1.15, desiredCamPos.y);
    desiredCamPos.x += shakeX;
    desiredCamPos.y += shakeY;

    if (this.snapCamera) {
      this.camera.position.copy(desiredCamPos);
      this.snapCamera = false;
    } else {
      this.camera.position.lerp(desiredCamPos, Math.min(1, dt * 16));
    }
    const lookTarget = pivot.clone().addScaledVector(fwd, 55);
    this.camera.lookAt(lookTarget);

    // Crosshair raycast against intact Suichuan buildings!
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    this.raycaster.near = 1.0;
    this.raycaster.far = 175;
    const intactMeshes = this.campus.allHitTargets.filter((m) => {
      const b = this.destruction.getBuildingById(m.userData.buildingId);
      return b && b.state === 'intact';
    });
    const hits = this.raycaster.intersectObjects(intactMeshes, false);

    if (hits.length > 0) {
      const hit = hits[0];
      const b = this.destruction.getBuildingById(hit.object.userData.buildingId) ?? null;
      this.aimedBuilding = b;
      this.aimWorldPoint.copy(hit.point);
    } else {
      this.aimedBuilding = null;
      this.raycaster.ray.at(95, this.aimWorldPoint);
    }

    this.hud.updateTargetCrosshair(this.aimedBuilding, this.player.weaponEquipped);
  }

  private updateAmbientCampus(elapsed: number): void {
    // Gently wave the Five-Star Red Flag & South Gate 11 colorful flags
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

    // Subtle shimmer on Quanjiang River
    const riverMat = this.campus.riverMesh.material as THREE.MeshStandardMaterial;
    riverMat.color.setHSL(0.54, 0.48, 0.42 + Math.sin(elapsed * 1.4) * 0.025);
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const elapsed = now * 0.001;

    if (this.started && !this.hud.modalOpen) {
      this.stats.elapsedSeconds += dt;
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      this.empCooldown = Math.max(0, this.empCooldown - dt);
      this.updatePlayerMovement(dt);
    }

    this.destruction.update(dt);
    this.agents.update(
      dt,
      this.playerPos,
      () => {
        const penalty = Math.min(this.stats.coins, 60);
        this.stats.coins -= penalty;
        this.hud.updateStats(this.stats);
        this.hud.showEventToast(`被教导处巡逻机抓包写检讨！(-${penalty} 金币)`, 3.2);
        this.hud.flashScreen('rgba(239, 68, 68, 0.34)', 0.32);
      },
      () => this.sound.playDroneAlert(),
    );

    if (this.celebrationTimer > 0) {
      this.celebrationTimer -= dt;
      if (Math.random() < dt * 3.2) {
        this.destruction.spawnCelebrationFirework(
          new THREE.Vector3(
            this.playerPos.x + (Math.random() - 0.5) * 42,
            18 + Math.random() * 14,
            this.playerPos.z + (Math.random() - 0.5) * 42,
          ),
        );
      }
    }

    this.updateCameraAndTargeting(dt, elapsed);
    this.updateAmbientCampus(elapsed);
    this.hud.update(dt);
    this.hud.updateDroneBar(this.agents.isPursuing, this.agents.pursuitProgress);

    this.minimapTick += dt;
    if (this.started && this.minimapTick >= 0.06) {
      this.minimapTick = 0;
      this.hud.drawMinimap(
        this.playerPos,
        this.yaw,
        this.campus.buildings,
        this.agents.drones.map((d) => ({
          pos: d.pos,
          active: d.active,
          stunned: d.stunTimer > 0,
        })),
      );
    }

    this.renderer.render(this.scene, this.camera);
  };

  /**
   * 仅供开发和自动化视觉验收脚本读取与定位的桥接句柄
   */
  private exposeAutomationBridge(): void {
    (window as unknown as Record<string, unknown>).__SUICHUAN_GAME__ = {
      start: (mode: CameraMode = 'shoulder') => this.startGame(mode),
      setWeather: (w: WeatherMode) => this.setWeather(w),
      setCameraMode: (m: CameraMode) => {
        this.cameraMode = m;
        this.hud.updateModeLabels(this.weather, m, this.player.weaponEquipped, this.ammoMode);
      },
      teleport: (id: string) => this.teleportToLandmark(id),
      setPose: (x: number, z: number, yaw: number, pitch = 0.08) => {
        this.playerPos.set(x, 0, z);
        this.yaw = yaw;
        this.pitch = pitch;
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
        started: this.started,
        weather: this.weather,
        cameraMode: this.cameraMode,
        virtualLandscape: this.virtualLandscape,
        stageWidth: this.stageWidth,
        stageHeight: this.stageHeight,
        yaw: this.yaw,
        pitch: this.pitch,
        playerPos: { x: this.playerPos.x, z: this.playerPos.z },
        aimed: this.aimedBuilding?.spec.name ?? null,
        aimedHp: this.aimedBuilding?.hp ?? null,
        stats: { ...this.stats },
        pursuing: this.agents.isPursuing,
        pursuitProgress: this.agents.pursuitProgress,
        buildings: this.campus.buildings.map((b) => ({
          id: b.spec.id,
          name: b.spec.name,
          hp: b.hp,
          maxHp: b.maxHp,
          state: b.state,
          craters: b.craters.length,
        })),
      }),
    };
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.renderer.dispose();
  }
}
