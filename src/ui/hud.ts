import type * as THREE from 'three';
import type {
  AmmoMode,
  BuildingRuntime,
  CameraMode,
  GameStats,
  PersistentSave,
  PlayerMode,
  WeatherMode,
} from '../types';
import type { MissionStatusView } from '../gameplay/missionsAndStars';
import { CAMPUS_BOUNDS, CAMPUS_MISSIONS, CAR_PAINTS } from '../world/campusData';

export interface HudCallbacks {
  onCycleWeather: () => void;
  onCycleCamera: () => void;
  onToggleOrientation: () => void;
  onToggleFullscreen: () => void;
  onToggleAudio: () => boolean;
  onSummonOrToggleCar: () => void;
  onToggleBike: () => void;
  onToggleRpg: () => void;
  onToggleAmmo: () => void;
  onToggleClassroom: () => void;
  onRebuildAll: () => void;
  onTeleportTo: (buildingId: string) => void;
  onStartMission: (missionId: string) => void;
  onCancelMission: () => void;
  onSetWaypoint: (x: number, z: number) => void;
  onClearWaypoint: () => void;
  onSelectPaint: (paintId: string) => void;
  onUpgradeEngine: () => void;
  onSetPatrolEnabled: (enabled: boolean) => void;
  onTogglePhotoMode: () => void;
  onResetSave: () => void;
  onMobileFire: () => void;
  onMobilePulse: () => void;
  onMobileJump: () => void;
  onMobileNitro: (active: boolean) => void;
  onMobileDrift: (active: boolean) => void;
  onMobileExitVehicle: () => void;
  onMobileJoystick: (dx: number, dz: number) => void;
}

export class GameHud {
  private readonly appRoot = document.getElementById('app')!;
  private readonly missionTitle = document.getElementById('mission-title')!;
  private readonly missionDetail = document.getElementById('mission-detail')!;
  private readonly missionTimer = document.getElementById('mission-timer')!;
  private readonly missionDist = document.getElementById('mission-dist')!;

  private readonly chipCar = document.getElementById('chip-car')!;
  private readonly chipBike = document.getElementById('chip-bike')!;
  private readonly chipRpg = document.getElementById('chip-rpg')!;
  private readonly chipAmmo = document.getElementById('chip-ammo')!;
  private readonly chipAmmoText = document.getElementById('chip-ammo-text')!;
  private readonly chipClassroom = document.getElementById('chip-classroom')!;

  private readonly droneBanner = document.getElementById('drone-banner')!;
  private readonly droneBarFill = document.getElementById('drone-bar-fill')!;
  private readonly eventToast = document.getElementById('event-toast')!;
  private readonly broadcastTicker = document.getElementById('broadcast-ticker')!;

  private readonly btnWeather = document.getElementById('btn-weather')!;
  private readonly btnCamera = document.getElementById('btn-camera')!;
  private readonly btnOrient = document.getElementById('btn-orient')!;
  private readonly btnAudio = document.getElementById('btn-audio')!;
  private readonly coinValue = document.getElementById('coin-value')!;
  private readonly starCollectBadge = document.getElementById('star-collect-badge')!;
  private readonly destroyBadge = document.getElementById('destroy-badge')!;
  private readonly starRow = document.getElementById('star-row')!;

  private readonly minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private readonly minimapCtx = this.minimapCanvas.getContext('2d')!;
  private readonly bigMapCanvas = document.getElementById('big-map-canvas') as HTMLCanvasElement;
  private readonly bigMapCtx = this.bigMapCanvas.getContext('2d')!;
  private readonly zonePill = document.getElementById('zone-pill')!;

  private readonly speedPill = document.getElementById('speed-pill')!;
  private readonly speedValue = document.getElementById('speed-value')!;
  private readonly energyFill = document.getElementById('energy-fill')!;

  private readonly crosshairWrap = document.getElementById('crosshair-wrap')!;
  private readonly crosshair = document.getElementById('crosshair')!;
  private readonly targetBadge = document.getElementById('target-badge')!;
  private readonly targetName = document.getElementById('target-name')!;
  private readonly targetHpBars = document.getElementById('target-hp-bars')!;
  private readonly hitMarker = document.getElementById('hit-marker')!;

  private readonly menuModal = document.getElementById('game-menu-modal')!;
  private readonly menuProgressSub = document.getElementById('menu-progress-sub')!;
  private readonly missionCardsEl = document.getElementById('mission-cards')!;
  private readonly teleportChipsEl = document.getElementById('teleport-chips')!;
  private readonly paintGridEl = document.getElementById('paint-grid')!;
  private readonly garageCoinEl = document.getElementById('garage-coin-display')!;
  private readonly engineLevelTitle = document.getElementById('engine-level-title')!;
  private readonly btnUpgradeEngine = document.getElementById('btn-upgrade-engine') as HTMLButtonElement;
  private readonly chkPatrol = document.getElementById('chk-patrol') as HTMLInputElement;
  private readonly victoryModal = document.getElementById('victory-modal')!;
  private readonly btnExitPhoto = document.getElementById('btn-exit-photo')!;

  private readonly mobileControls = document.getElementById('mobile-controls')!;
  private readonly mobileFootActions = document.getElementById('mobile-foot-actions')!;
  private readonly mobileDriveActions = document.getElementById('mobile-drive-actions')!;
  private readonly screenFx = document.getElementById('screen-fx')!;

  private readonly callbacks: HudCallbacks;
  private toastTimer = 0;
  private broadcastTimer = 0;
  private hitMarkerTimer = 0;
  private fxTimer = 0;
  public modalOpen = false;
  public photoMode = false;
  public isTouchDevice = false;
  public virtualLandscape = false;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('mission-pill')!.addEventListener('click', () => this.openMenu('map'));
    document.getElementById('minimap-wrap')!.addEventListener('click', () => this.openMenu('map'));
    document.getElementById('btn-open-map')!.addEventListener('click', () => this.openMenu('map'));
    document.getElementById('btn-menu')!.addEventListener('click', () => this.toggleMenu());
    document.getElementById('btn-close-modal')!.addEventListener('click', () => this.setModalOpen(false));

    this.chipCar.addEventListener('click', () => this.callbacks.onSummonOrToggleCar());
    this.chipBike.addEventListener('click', () => this.callbacks.onToggleBike());
    this.chipRpg.addEventListener('click', () => this.callbacks.onToggleRpg());
    this.chipAmmo.addEventListener('click', () => this.callbacks.onToggleAmmo());
    this.chipClassroom.addEventListener('click', () => this.callbacks.onToggleClassroom());
    document.getElementById('chip-rebuild')!.addEventListener('click', () => this.callbacks.onRebuildAll());

    this.btnWeather.addEventListener('click', () => this.callbacks.onCycleWeather());
    this.btnCamera.addEventListener('click', () => this.callbacks.onCycleCamera());
    this.btnOrient.addEventListener('click', () => this.callbacks.onToggleOrientation());
    document.getElementById('btn-fullscreen')!.addEventListener('click', () => this.callbacks.onToggleFullscreen());
    this.btnAudio.addEventListener('click', () => {
      const en = this.callbacks.onToggleAudio();
      this.btnAudio.textContent = en ? '🔊' : '🔇';
    });

    // Menu Tabs
    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab as 'map' | 'garage' | 'guide';
        this.switchTab(tab);
      });
    });

    document.getElementById('btn-free-roam')!.addEventListener('click', () => {
      this.callbacks.onCancelMission();
      this.setModalOpen(false);
    });
    document.getElementById('btn-menu-rebuild')!.addEventListener('click', () => {
      this.callbacks.onRebuildAll();
      this.setModalOpen(false);
    });
    document.getElementById('btn-clear-wp')!.addEventListener('click', () => this.callbacks.onClearWaypoint());
    this.btnUpgradeEngine.addEventListener('click', () => this.callbacks.onUpgradeEngine());
    this.chkPatrol.addEventListener('change', () => this.callbacks.onSetPatrolEnabled(this.chkPatrol.checked));
    document.getElementById('btn-photo-mode')!.addEventListener('click', () => {
      this.setModalOpen(false);
      this.callbacks.onTogglePhotoMode();
    });
    this.btnExitPhoto.addEventListener('click', () => this.callbacks.onTogglePhotoMode());
    document.getElementById('btn-reset-save')!.addEventListener('click', () => {
      this.callbacks.onResetSave();
      this.setModalOpen(false);
    });

    document.getElementById('btn-victory-rebuild')!.addEventListener('click', () => {
      this.victoryModal.classList.add('hidden');
      this.callbacks.onRebuildAll();
    });
    document.getElementById('btn-victory-close')!.addEventListener('click', () => {
      this.victoryModal.classList.add('hidden');
    });

    // Click interactive 2D campus blueprint to set custom navigation waypoint!
    this.bigMapCanvas.addEventListener('click', (e) => {
      const rect = this.bigMapCanvas.getBoundingClientRect();
      const rawU = (e.clientX - rect.left) / rect.width;
      const rawV = (e.clientY - rect.top) / rect.height;
      // Handle click coordinate mapping when inside 90° virtual landscape!
      const u = this.virtualLandscape ? rawV : rawU;
      const v = this.virtualLandscape ? 1 - rawU : rawV;
      const worldX = CAMPUS_BOUNDS.minX + u * (CAMPUS_BOUNDS.maxX - CAMPUS_BOUNDS.minX);
      const worldZ = (CAMPUS_BOUNDS.minZ - 26) + v * (CAMPUS_BOUNDS.maxZ - (CAMPUS_BOUNDS.minZ - 26));
      this.callbacks.onSetWaypoint(worldX, worldZ);
    });

    // Mobile action buttons (Foot & Driving)
    const bindTap = (id: string, fn: () => void) => {
      document.getElementById(id)!.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        fn();
      });
    };
    const bindHold = (id: string, fn: (down: boolean) => void) => {
      const el = document.getElementById(id)!;
      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        fn(true);
      });
      const up = (e: PointerEvent) => {
        e.stopPropagation();
        fn(false);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };

    bindTap('m-fire', () => this.callbacks.onMobileFire());
    bindTap('m-pulse', () => this.callbacks.onMobilePulse());
    bindTap('m-car', () => this.callbacks.onSummonOrToggleCar());
    bindTap('m-jump', () => this.callbacks.onMobileJump());
    bindTap('m-ammo', () => this.callbacks.onToggleAmmo());
    bindTap('m-rebuild', () => this.callbacks.onRebuildAll());

    bindHold('m-nitro', (down) => this.callbacks.onMobileNitro(down));
    bindHold('m-drift', (down) => this.callbacks.onMobileDrift(down));
    bindTap('m-exit-veh', () => this.callbacks.onMobileExitVehicle());
    bindTap('m-drive-pulse', () => this.callbacks.onMobilePulse());
    bindTap('m-drive-reset', () => this.callbacks.onSummonOrToggleCar());
    bindTap('m-drive-map', () => this.openMenu('map'));

    // Virtual Thumbstick (90° virtual-landscape coordinate-aware!)
    const joyZone = document.getElementById('joystick-zone')!;
    const joyKnob = document.getElementById('joystick-knob')!;
    let joyPointerId: number | null = null;
    let joyOriginX = 0;
    let joyOriginY = 0;
    const maxRadius = 38;

    joyZone.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      joyPointerId = e.pointerId;
      joyZone.setPointerCapture(e.pointerId);
      const rect = joyZone.getBoundingClientRect();
      joyOriginX = rect.left + rect.width / 2;
      joyOriginY = rect.top + rect.height / 2;
    });
    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      e.stopPropagation();
      const rawDx = e.clientX - joyOriginX;
      const rawDy = e.clientY - joyOriginY;
      const dx = this.virtualLandscape ? rawDy : rawDx;
      const dy = this.virtualLandscape ? -rawDx : rawDy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxRadius, dist);
      const nx = dist > 0 ? (dx / dist) * clamped : 0;
      const ny = dist > 0 ? (dy / dist) * clamped : 0;
      joyKnob.style.transform = `translate(${nx}px, ${ny}px)`;
      this.callbacks.onMobileJoystick(nx / maxRadius, ny / maxRadius);
    });
    const resetJoy = (e: PointerEvent) => {
      if (e.pointerId !== joyPointerId) return;
      joyPointerId = null;
      joyKnob.style.transform = 'translate(0px, 0px)';
      this.callbacks.onMobileJoystick(0, 0);
    };
    joyZone.addEventListener('pointerup', resetJoy);
    joyZone.addEventListener('pointercancel', resetJoy);
  }

  public syncViewportState(virtualLandscape: boolean, isMobileLike: boolean): void {
    this.virtualLandscape = virtualLandscape;
    this.isTouchDevice = isMobileLike;
    this.btnOrient.classList.toggle('hidden', !isMobileLike && !virtualLandscape);
    this.mobileControls.classList.toggle('hidden', !isMobileLike);
  }

  public setPhotoMode(active: boolean): void {
    this.photoMode = active;
    this.appRoot.classList.toggle('photo-mode', active);
    this.btnExitPhoto.classList.toggle('hidden', !active);
  }

  public openMenu(tab: 'map' | 'garage' | 'guide' = 'map'): void {
    this.switchTab(tab);
    this.setModalOpen(true);
  }

  public toggleMenu(): void {
    this.setModalOpen(!this.modalOpen);
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    this.menuModal.classList.toggle('hidden', !open);
  }

  public switchTab(tab: 'map' | 'garage' | 'guide'): void {
    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    document.getElementById('tab-map')!.classList.toggle('hidden', tab !== 'map');
    document.getElementById('tab-garage')!.classList.toggle('hidden', tab !== 'garage');
    document.getElementById('tab-guide')!.classList.toggle('hidden', tab !== 'guide');
  }

  public refreshMenuContents(
    buildings: BuildingRuntime[],
    save: PersistentSave,
    activeMissionId: string | null,
    stats: GameStats,
  ): void {
    this.menuProgressSub.textContent = `★ ${stats.starsCollected} / ${stats.totalStars} 金星 · 💥 ${stats.destroyedCount} / ${stats.totalBuildings} 爆破 · 🪙 ${stats.coins} 金币`;
    this.chkPatrol.checked = save.patrolEnabled;

    // 1. Missions list
    this.missionCardsEl.innerHTML = '';
    for (const m of CAMPUS_MISSIONS) {
      const done = save.completedMissions.includes(m.id);
      const isAct = activeMissionId === m.id;
      const card = document.createElement('button');
      card.className = `mission-card${isAct ? ' active' : ''}`;
      card.innerHTML = `
        <div class="mc-top">
          <span>${done ? '✅ ' : ''}${m.title}</span>
          <span class="mc-reward">+${m.reward} 🪙</span>
        </div>
        <div class="mc-desc">${m.shortDesc}</div>
      `;
      card.addEventListener('click', () => {
        this.setModalOpen(false);
        this.callbacks.onStartMission(m.id);
      });
      this.missionCardsEl.appendChild(card);
    }

    // 2. Fast-Travel Chips (Classroom + 16 Landmarks)
    this.teleportChipsEl.innerHTML = '';
    const classChip = document.createElement('button');
    classChip.className = 'tp-chip';
    classChip.textContent = '🏫 高三(1)班教室';
    classChip.addEventListener('click', () => {
      this.setModalOpen(false);
      this.callbacks.onToggleClassroom();
    });
    this.teleportChipsEl.appendChild(classChip);

    for (const b of buildings) {
      const chip = document.createElement('button');
      const ruined = b.state === 'destroyed' || b.state === 'collapsing';
      chip.className = `tp-chip${ruined ? ' destroyed' : ''}`;
      chip.textContent = ruined ? `💥 ${b.spec.shortName}` : b.spec.name;
      chip.addEventListener('click', () => {
        this.setModalOpen(false);
        this.callbacks.onTeleportTo(b.spec.id);
      });
      this.teleportChipsEl.appendChild(chip);
    }

    // 3. Garage Paints & Engine Upgrade
    this.garageCoinEl.textContent = String(save.coins);
    this.paintGridEl.innerHTML = '';
    for (const p of CAR_PAINTS) {
      const unlocked = save.unlockedPaints.includes(p.id);
      const equipped = save.equippedPaint === p.id;
      const card = document.createElement('button');
      card.className = `paint-card${equipped ? ' equipped' : ''}`;
      card.innerHTML = `
        <span class="paint-swatch" style="background:${p.cssColor}"></span>
        <span class="paint-name">${p.name}</span>
        <span class="paint-price">${equipped ? '已装备' : unlocked ? '点击装备' : `🪙 ${p.price}`}</span>
      `;
      card.addEventListener('click', () => this.callbacks.onSelectPaint(p.id));
      this.paintGridEl.appendChild(card);
    }

    const topKmh = Math.round((24 + save.engineLevel * 3.8) * 3.6);
    this.engineLevelTitle.textContent = `当前引擎：Lv.${save.engineLevel} / 3（极速 ${topKmh} km/h，氮气 ${Math.round(topKmh * 1.42)} km/h）`;
    if (save.engineLevel >= 3) {
      this.btnUpgradeEngine.textContent = '已满级 🏆';
      this.btnUpgradeEngine.disabled = true;
    } else {
      this.btnUpgradeEngine.textContent = `升级到 Lv.${save.engineLevel + 1} (🪙 200)`;
      this.btnUpgradeEngine.disabled = false;
    }
  }

  public updateModeChips(
    mode: PlayerMode,
    weather: WeatherMode,
    camera: CameraMode,
    weaponEquipped: boolean,
    ammoMode: AmmoMode,
  ): void {
    const wIcons: Record<WeatherMode, string> = { day: '☀️', sakura: '🌸', snow: '❄️', night: '🌙' };
    const cIcons: Record<CameraMode, string> = { shoulder: '🎥', orbit: '🚶', drone: '🦅' };
    this.btnWeather.textContent = wIcons[weather];
    this.btnCamera.textContent = cIcons[camera];

    this.chipCar.innerHTML = mode === 'car' ? '🚶 下车 <kbd>F</kbd>' : '🏎️ 跑车 <kbd>R</kbd>';
    this.chipCar.classList.toggle('active', mode === 'car');
    this.chipBike.innerHTML = mode === 'bike' ? '🚶 下单车 <kbd>Y</kbd>' : '🚲 单车 <kbd>Y</kbd>';
    this.chipBike.classList.toggle('active', mode === 'bike');
    this.chipRpg.innerHTML = weaponEquipped ? '🎒 收起 <kbd>2</kbd>' : '🚀 火箭筒 <kbd>2</kbd>';
    this.chipRpg.classList.toggle('active', weaponEquipped);
    this.chipAmmo.classList.toggle('hidden', !weaponEquipped);
    this.chipAmmoText.textContent = ammoMode === 'rpg' ? '单发' : '集束';
    this.chipClassroom.innerHTML = mode === 'indoor' ? '🚪 出教室 <kbd>L</kbd>' : '🏫 进教室 <kbd>L</kbd>';

    // Switch mobile touch pad between Foot & Driving layouts automatically!
    const inVeh = mode === 'car' || mode === 'bike';
    this.mobileFootActions.classList.toggle('hidden', inVeh);
    this.mobileDriveActions.classList.toggle('hidden', !inVeh);
    this.speedPill.classList.toggle('hidden', !inVeh);
  }

  public updateMissionHud(view: MissionStatusView): void {
    this.missionTitle.textContent = view.title;
    this.missionDetail.textContent = view.detail;
    this.missionTimer.classList.toggle('hidden', !view.timerText);
    if (view.timerText) this.missionTimer.textContent = view.timerText;
    this.missionDist.classList.toggle('hidden', view.distanceMeters === null);
    if (view.distanceMeters !== null) this.missionDist.textContent = `${view.distanceMeters} m`;
  }

  public updateEnergyAndSpeed(energy: number, speedKmh: number): void {
    this.energyFill.style.width = `${Math.max(0, Math.min(100, energy)).toFixed(0)}%`;
    this.speedValue.textContent = String(speedKmh).padStart(3, '0');
  }

  public updateTargetCrosshair(building: BuildingRuntime | null, showCrosshair: boolean): void {
    this.crosshairWrap.classList.toggle('hidden', !showCrosshair);
    if (!building || building.state !== 'intact') {
      this.crosshair.classList.remove('locked');
      this.targetBadge.classList.add('hidden');
      return;
    }
    this.crosshair.classList.add('locked');
    this.targetBadge.classList.remove('hidden');
    this.targetName.textContent = building.spec.name;
    let html = '';
    for (let i = 0; i < building.maxHp; i++) {
      const filled = i < building.hp;
      const critical = filled && building.hp === 1;
      html += `<span class="hp-seg${filled ? ' filled' : ''}${critical ? ' critical' : ''}"></span>`;
    }
    this.targetHpBars.innerHTML = html;
  }

  public flashCrosshairFire(): void {
    this.crosshair.classList.add('firing');
    window.setTimeout(() => this.crosshair.classList.remove('firing'), 110);
  }

  public showHitMarker(): void {
    this.hitMarker.classList.remove('hidden');
    this.hitMarkerTimer = 0.22;
  }

  public showEventToast(message: string, duration = 3.2): void {
    this.eventToast.textContent = message;
    this.eventToast.classList.remove('hidden');
    this.toastTimer = duration;
  }

  public showBroadcast(message: string, duration = 4.8): void {
    this.broadcastTicker.textContent = message;
    this.broadcastTicker.classList.remove('hidden');
    this.broadcastTimer = duration;
  }

  public flashScreen(rgba: string, duration = 0.22): void {
    this.screenFx.style.background = rgba;
    this.screenFx.style.opacity = '1';
    this.fxTimer = duration;
  }

  public updateStats(stats: GameStats): void {
    this.coinValue.textContent = String(stats.coins).padStart(5, '0');
    this.starCollectBadge.textContent = `★ ${stats.starsCollected}/${stats.totalStars}`;
    this.destroyBadge.textContent = `💥 ${stats.destroyedCount}/${stats.totalBuildings}`;
    const stars = Math.min(5, Math.max(0, stats.wantedLevel));
    this.starRow.textContent = '★'.repeat(stars) + '☆'.repeat(5 - stars);
  }

  public updateDroneBar(pursuing: boolean, progress: number): void {
    const visible = pursuing || progress > 0.02;
    this.droneBanner.classList.toggle('hidden', !visible);
    if (visible) {
      this.droneBarFill.style.width = `${Math.min(100, Math.round(progress * 100))}%`;
    }
  }

  public showVictory(stats: GameStats): void {
    document.getElementById('v-coins')!.textContent = String(stats.coins);
    document.getElementById('v-stars')!.textContent = `${stats.starsCollected}/${stats.totalStars}`;
    document.getElementById('v-drones')!.textContent = String(stats.dronesStunned);
    document.getElementById('v-time')!.textContent = `${Math.round(stats.elapsedSeconds)}s`;
    this.victoryModal.classList.remove('hidden');
  }

  public update(dt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.eventToast.classList.add('hidden');
    }
    if (this.broadcastTimer > 0) {
      this.broadcastTimer -= dt;
      if (this.broadcastTimer <= 0) this.broadcastTicker.classList.add('hidden');
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker.classList.add('hidden');
    }
    if (this.fxTimer > 0) {
      this.fxTimer -= dt;
      if (this.fxTimer <= 0) this.screenFx.style.opacity = '0';
    }
  }

  public drawMaps(
    playerPos: THREE.Vector3,
    playerYaw: number,
    mode: PlayerMode,
    buildings: BuildingRuntime[],
    carPos: THREE.Vector3,
    bikePos: THREE.Vector3,
    stars: Array<{ pos: THREE.Vector3; collected: boolean }>,
    waypoint: THREE.Vector3 | null,
    drones: Array<{ pos: THREE.Vector3; active: boolean; stunned: boolean }>,
    robots: THREE.Vector3[],
  ): void {
    this.renderCampusCanvas(
      this.minimapCtx,
      this.minimapCanvas.width,
      this.minimapCanvas.height,
      playerPos,
      playerYaw,
      buildings,
      carPos,
      bikePos,
      stars,
      waypoint,
      drones,
      robots,
      false,
    );
    if (this.modalOpen) {
      this.renderCampusCanvas(
        this.bigMapCtx,
        this.bigMapCanvas.width,
        this.bigMapCanvas.height,
        playerPos,
        playerYaw,
        buildings,
        carPos,
        bikePos,
        stars,
        waypoint,
        drones,
        robots,
        true,
      );
    }

    if (mode === 'indoor') {
      this.zonePill.textContent = '📍 第一教学楼 · 高三(1)班';
      return;
    }
    let nearestName = '遂中校园';
    let nearestDist = 999;
    for (const b of buildings) {
      const d = Math.hypot(playerPos.x - b.spec.x, playerPos.z - b.spec.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestName = b.spec.shortName;
      }
    }
    const inPlaza = playerPos.x >= -24 && playerPos.x <= 14 && playerPos.z >= -22 && playerPos.z <= 18;
    this.zonePill.textContent = inPlaza
      ? '📍 遂川中学 · 升旗广场'
      : nearestDist < 28
        ? `📍 遂川中学 · ${nearestName}`
        : '📍 江西省遂川中学';
  }

  private renderCampusCanvas(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    buildings: BuildingRuntime[],
    carPos: THREE.Vector3,
    bikePos: THREE.Vector3,
    stars: Array<{ pos: THREE.Vector3; collected: boolean }>,
    waypoint: THREE.Vector3 | null,
    drones: Array<{ pos: THREE.Vector3; active: boolean; stunned: boolean }>,
    robots: THREE.Vector3[],
    showLabels: boolean,
  ): void {
    const toX = (x: number) => ((x - CAMPUS_BOUNDS.minX) / (CAMPUS_BOUNDS.maxX - CAMPUS_BOUNDS.minX)) * w;
    const toY = (z: number) =>
      ((z - (CAMPUS_BOUNDS.minZ - 26)) / (CAMPUS_BOUNDS.maxZ - (CAMPUS_BOUNDS.minZ - 26))) * h;

    // Bright clean architectural map background (matching reference aesthetic!)
    ctx.fillStyle = '#dce8de';
    ctx.fillRect(0, 0, w, h);

    // Quanjiang River along top
    ctx.fillStyle = '#73b9d7';
    ctx.fillRect(0, 0, w, toY(-98));
    if (showLabels) {
      ctx.fillStyle = '#0c4a6e';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('泉 江 河', w * 0.45, toY(-108));
    }

    // Roads & Plazas
    ctx.fillStyle = '#e8edf2';
    ctx.fillRect(toX(-26), toY(-24), toX(18) - toX(-26), toY(20) - toY(-24));
    ctx.fillRect(toX(-50), toY(34), toX(-2) - toX(-50), toY(78) - toY(34));
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(toX(-70), toY(14), toX(62) - toX(-70), toY(22) - toY(14));
    ctx.fillRect(toX(-80), toY(-20), toX(6) - toX(-80), toY(-12) - toY(-20));
    ctx.fillRect(toX(38), toY(-50), toX(46) - toX(38), toY(44) - toY(-50));

    // 400m Sports Track
    ctx.fillStyle = '#d46a59';
    const tx = toX(-96);
    const ty = toY(-94);
    const tw = toX(-32) - tx;
    const th = toY(-62) - ty;
    ctx.fillRect(tx, ty, tw, th);
    ctx.fillStyle = '#5ab862';
    ctx.fillRect(tx + 4, ty + 4, tw - 8, th - 8);

    // Buildings
    for (const b of buildings) {
      const mx = toX(b.spec.x);
      const my = toY(b.spec.z);
      const rotated = Math.abs(Math.sin(b.spec.rotY)) > 0.7;
      const bw = Math.max(5, ((rotated ? b.spec.depth : b.spec.width) / 206) * w);
      const bh = Math.max(5, ((rotated ? b.spec.width : b.spec.depth) / 210) * h);
      const ruined = b.state === 'destroyed' || b.state === 'collapsing';
      ctx.fillStyle = ruined ? '#94a3b8' : b.spec.minimapColor;
      ctx.fillRect(mx - bw / 2, my - bh / 2, bw, bh);
      ctx.strokeStyle = ruined ? '#ef4444' : 'rgba(15,23,42,0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - bw / 2, my - bh / 2, bw, bh);
      if (showLabels) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.spec.shortName, mx, my + bh / 2 + 10);
      }
    }
    ctx.textAlign = 'left';

    // Uncollected Gold Stars
    ctx.fillStyle = '#f59e0b';
    for (const s of stars) {
      if (s.collected) continue;
      ctx.beginPath();
      ctx.arc(toX(s.pos.x), toY(s.pos.z), showLabels ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vehicles (Car = red rect, Bike = cyan dot)
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(toX(carPos.x) - 3, toY(carPos.z) - 2, 6, 4);
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(toX(bikePos.x), toY(bikePos.z), 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Dashed Yellow Route + Diamond to Waypoint
    if (waypoint) {
      const wx = toX(waypoint.x);
      const wy = toY(waypoint.z);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(toX(playerPos.x), toY(playerPos.z));
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 6);
      ctx.lineTo(wx + 5, wy);
      ctx.lineTo(wx, wy + 6);
      ctx.lineTo(wx - 5, wy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Active Drones & Hostile Robots
    for (const d of drones) {
      if (!d.active) continue;
      ctx.fillStyle = d.stunned ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.arc(toX(d.pos.x), toY(d.pos.z), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ea580c';
    for (const rp of robots) {
      ctx.beginPath();
      ctx.arc(toX(rp.x), toY(rp.z), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Directional Arrow
    const px = toX(playerPos.x);
    const py = toY(playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerYaw);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 4.5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4.5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
