import type * as THREE from 'three';
import type {
  BuildingRuntime,
  CameraMode,
  GameStats,
  IndoorZone,
  PersistentSave,
  PlayerMode,
  RadioStationSpec,
  VehicleKind,
  WeaponId,
  WeatherMode,
} from '../types';
import type { MissionStatusView } from '../gameplay/missionsAndStars';
import {
  CAMPUS_BOUNDS,
  CAMPUS_MISSIONS,
  CAR_PAINTS,
  NEON_OPTIONS,
  PAY_N_SPRAY_POS,
  WEAPON_SPECS,
} from '../world/campusData';

export interface HudCallbacks {
  onCycleWeather: () => void;
  onCycleCamera: () => void;
  onToggleOrientation: () => void;
  onToggleFullscreen: () => void;
  onToggleAudio: () => boolean;
  onCarAction: () => void;
  onToggleBike: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onCycleWeapon: () => void;
  onToggleIndoor: (zone: IndoorZone) => void;
  onRebuildAll: () => void;
  onInteract: () => void;
  onCycleRadio: () => void;
  onSpawnVehicle: (kind: VehicleKind) => void;
  onTeleportTo: (buildingId: string) => void;
  onTeleportCoords: (x: number, z: number, label: string) => void;
  onStartMission: (missionId: string) => void;
  onCancelMission: () => void;
  onSetWaypoint: (x: number, z: number) => void;
  onClearWaypoint: () => void;
  onSelectPaint: (paintId: string) => void;
  onSelectNeon: (neonId: string) => void;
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
  private readonly chipWeapon = document.getElementById('chip-weapon')!;
  private readonly chipWeaponText = document.getElementById('chip-weapon-text')!;
  private readonly chipClassroom = document.getElementById('chip-classroom')!;
  private readonly chipCanteen = document.getElementById('chip-canteen')!;
  private readonly weaponWheelEl = document.getElementById('weapon-wheel')!;

  private readonly radioBar = document.getElementById('radio-bar')!;
  private readonly radioStationName = document.getElementById('radio-station-name')!;
  private readonly radioTrackName = document.getElementById('radio-track-name')!;
  private readonly droneBanner = document.getElementById('drone-banner')!;
  private readonly droneBannerTitle = document.getElementById('drone-banner-title')!;
  private readonly droneBarFill = document.getElementById('drone-bar-fill')!;
  private readonly eventToast = document.getElementById('event-toast')!;
  private readonly broadcastTicker = document.getElementById('broadcast-ticker')!;

  private readonly btnWeather = document.getElementById('btn-weather')!;
  private readonly btnCamera = document.getElementById('btn-camera')!;
  private readonly btnOrient = document.getElementById('btn-orient')!;
  private readonly btnAudio = document.getElementById('btn-audio')!;
  private readonly hudWeaponBadge = document.getElementById('hud-weapon-badge')!;
  private readonly coinValue = document.getElementById('coin-value')!;
  private readonly hpFill = document.getElementById('hp-fill')!;
  private readonly hpText = document.getElementById('hp-text')!;
  private readonly starCollectBadge = document.getElementById('star-collect-badge')!;
  private readonly destroyBadge = document.getElementById('destroy-badge')!;
  private readonly smashBadge = document.getElementById('smash-badge')!;
  private readonly starRow = document.getElementById('star-row')!;

  private readonly minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private readonly minimapCtx = this.minimapCanvas.getContext('2d')!;
  private readonly bigMapCanvas = document.getElementById('big-map-canvas') as HTMLCanvasElement;
  private readonly bigMapCtx = this.bigMapCanvas.getContext('2d')!;
  private readonly zonePill = document.getElementById('zone-pill')!;

  private readonly speedPill = document.getElementById('speed-pill')!;
  private readonly vehNameTag = document.getElementById('veh-name-tag')!;
  private readonly speedValue = document.getElementById('speed-value')!;
  private readonly energyFill = document.getElementById('energy-fill')!;
  private readonly interactPrompt = document.getElementById('interact-prompt')!;
  private readonly floatingPopups = document.getElementById('floating-popups')!;

  private readonly crosshairWrap = document.getElementById('crosshair-wrap')!;
  private readonly crosshair = document.getElementById('crosshair')!;
  private readonly targetBadge = document.getElementById('target-badge')!;
  private readonly targetName = document.getElementById('target-name')!;
  private readonly targetHpBars = document.getElementById('target-hp-bars')!;
  private readonly hitMarker = document.getElementById('hit-marker')!;

  private readonly missionPassedBanner = document.getElementById('mission-passed-banner')!;
  private readonly mpTitle = document.getElementById('mp-title')!;
  private readonly mpReward = document.getElementById('mp-reward')!;
  private readonly bustedOverlay = document.getElementById('busted-overlay')!;
  private readonly bustedKicker = document.getElementById('busted-kicker')!;
  private readonly bustedTitle = document.getElementById('busted-title')!;
  private readonly bustedSub = document.getElementById('busted-sub')!;

  private readonly menuModal = document.getElementById('game-menu-modal')!;
  private readonly menuProgressSub = document.getElementById('menu-progress-sub')!;
  private readonly missionCardsEl = document.getElementById('mission-cards')!;
  private readonly teleportChipsEl = document.getElementById('teleport-chips')!;
  private readonly paintGridEl = document.getElementById('paint-grid')!;
  private readonly neonGridEl = document.getElementById('neon-grid')!;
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
  private mpTimer = 0;
  private bustedTimer = 0;
  public modalOpen = false;
  public photoMode = false;
  public isTouchDevice = false;
  public virtualLandscape = false;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    this.buildWeaponWheel();
    this.bindEvents();
  }

  private buildWeaponWheel(): void {
    this.weaponWheelEl.innerHTML = '';
    for (const w of WEAPON_SPECS) {
      const btn = document.createElement('button');
      btn.className = 'ww-btn';
      btn.dataset.wid = w.id;
      btn.innerHTML = `${w.icon} ${w.shortName} <kbd>${w.key}</kbd>`;
      btn.title = w.desc;
      btn.addEventListener('click', () => {
        this.callbacks.onSelectWeapon(w.id);
        this.weaponWheelEl.classList.add('hidden');
      });
      this.weaponWheelEl.appendChild(btn);
    }
  }

  private bindEvents(): void {
    document.getElementById('mission-pill')!.addEventListener('click', () => this.openMenu('map'));
    document.getElementById('minimap-wrap')!.addEventListener('click', () => this.openMenu('map'));
    document.getElementById('btn-open-map')!.addEventListener('click', () => this.openMenu('map'));
    document.getElementById('btn-menu')!.addEventListener('click', () => this.toggleMenu());
    document.getElementById('btn-close-modal')!.addEventListener('click', () => this.setModalOpen(false));

    this.chipCar.addEventListener('click', () => this.callbacks.onCarAction());
    this.chipBike.addEventListener('click', () => this.callbacks.onToggleBike());
    this.chipWeapon.addEventListener('click', () => this.weaponWheelEl.classList.toggle('hidden'));
    this.hudWeaponBadge.addEventListener('click', () => this.callbacks.onCycleWeapon());
    this.chipClassroom.addEventListener('click', () => this.callbacks.onToggleIndoor('classroom'));
    this.chipCanteen.addEventListener('click', () => this.callbacks.onToggleIndoor('canteen'));
    document.getElementById('chip-rebuild')!.addEventListener('click', () => this.callbacks.onRebuildAll());
    this.interactPrompt.addEventListener('click', () => this.callbacks.onInteract());
    this.radioBar.addEventListener('click', () => this.callbacks.onCycleRadio());

    this.btnWeather.addEventListener('click', () => this.callbacks.onCycleWeather());
    this.btnCamera.addEventListener('click', () => this.callbacks.onCycleCamera());
    this.btnOrient.addEventListener('click', () => this.callbacks.onToggleOrientation());
    document.getElementById('btn-fullscreen')!.addEventListener('click', () => this.callbacks.onToggleFullscreen());
    this.btnAudio.addEventListener('click', () => {
      const en = this.callbacks.onToggleAudio();
      this.btnAudio.textContent = en ? '🔊' : '🔇';
    });

    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab as 'map' | 'garage' | 'guide'));
    });

    document.querySelectorAll<HTMLButtonElement>('[data-spawn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setModalOpen(false);
        this.callbacks.onSpawnVehicle(btn.dataset.spawn as VehicleKind);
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

    this.bigMapCanvas.addEventListener('click', (e) => {
      const rect = this.bigMapCanvas.getBoundingClientRect();
      const rawU = (e.clientX - rect.left) / rect.width;
      const rawV = (e.clientY - rect.top) / rect.height;
      const u = this.virtualLandscape ? rawV : rawU;
      const v = this.virtualLandscape ? 1 - rawU : rawV;
      const worldX = CAMPUS_BOUNDS.minX + u * (CAMPUS_BOUNDS.maxX - CAMPUS_BOUNDS.minX);
      const worldZ = CAMPUS_BOUNDS.minZ - 26 + v * (CAMPUS_BOUNDS.maxZ - (CAMPUS_BOUNDS.minZ - 26));
      this.callbacks.onSetWaypoint(worldX, worldZ);
    });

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
    bindTap('m-weapon', () => this.callbacks.onCycleWeapon());
    bindTap('m-car', () => this.callbacks.onCarAction());
    bindTap('m-jump', () => this.callbacks.onMobileJump());
    bindTap('m-pulse', () => this.callbacks.onMobilePulse());
    bindTap('m-rebuild', () => this.callbacks.onRebuildAll());

    bindHold('m-nitro', (down) => this.callbacks.onMobileNitro(down));
    bindHold('m-drift', (down) => this.callbacks.onMobileDrift(down));
    bindTap('m-exit-veh', () => this.callbacks.onMobileExitVehicle());
    bindTap('m-radio', () => this.callbacks.onCycleRadio());
    bindTap('m-drive-pulse', () => this.callbacks.onMobilePulse());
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
    if (open) this.weaponWheelEl.classList.add('hidden');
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
    this.menuProgressSub.textContent = `★ ${stats.starsCollected}/${stats.totalStars} 金星 · 💥 ${stats.destroyedCount}/${stats.totalBuildings} 爆破 · 🚧 ${stats.propsSmashed} 路障 · 🪙 ${stats.coins} 金币`;
    this.chkPatrol.checked = save.patrolEnabled;

    // 1. 8 GTA Missions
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

    // 2. Fast-Travel Chips (Classroom + Canteen + Pay'n'Spray + 16 Landmarks)
    this.teleportChipsEl.innerHTML = '';
    const specials: Array<{ label: string; action: () => void }> = [
      { label: '🏫 高三(1)班教室', action: () => this.callbacks.onToggleIndoor('classroom') },
      { label: '🍜 学生大食堂大厅', action: () => this.callbacks.onToggleIndoor('canteen') },
      {
        label: "🔧 遂中改车行 Pay'n'Spray",
        action: () => this.callbacks.onTeleportCoords(PAY_N_SPRAY_POS.x, PAY_N_SPRAY_POS.z + 8, "遂中改车行 Pay'n'Spray"),
      },
    ];
    for (const sp of specials) {
      const chip = document.createElement('button');
      chip.className = 'tp-chip';
      chip.textContent = sp.label;
      chip.addEventListener('click', () => {
        this.setModalOpen(false);
        sp.action();
      });
      this.teleportChipsEl.appendChild(chip);
    }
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

    // 3. Garage Paints + Neon Underglow + Engine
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

    this.neonGridEl.innerHTML = '';
    for (const n of NEON_OPTIONS) {
      const unlocked = save.unlockedNeons.includes(n.id);
      const equipped = save.equippedNeon === n.id;
      const card = document.createElement('button');
      card.className = `paint-card${equipped ? ' equipped' : ''}`;
      card.innerHTML = `
        <span class="paint-swatch" style="background:${n.cssColor};box-shadow:0 0 12px ${n.cssColor}"></span>
        <span class="paint-name">${n.name}</span>
        <span class="paint-price">${equipped ? '已点亮' : unlocked ? '点击装备' : `🪙 ${n.price}`}</span>
      `;
      card.addEventListener('click', () => this.callbacks.onSelectNeon(n.id));
      this.neonGridEl.appendChild(card);
    }

    const topKmh = Math.round((26 + save.engineLevel * 3.8) * 3.6);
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
    activeVehicleKind: VehicleKind | null,
    activeVehicleName: string | null,
    indoorZone: IndoorZone | null,
    weather: WeatherMode,
    camera: CameraMode,
    weaponId: WeaponId,
    radio: RadioStationSpec,
  ): void {
    const wIcons: Record<WeatherMode, string> = {
      day: '☀️',
      sakura: '🌸',
      sunset: '🌅',
      snow: '❄️',
      night: '🌙',
    };
    const cIcons: Record<CameraMode, string> = { shoulder: '🎥', orbit: '🚶', drone: '🦅' };
    this.btnWeather.textContent = wIcons[weather];
    this.btnCamera.textContent = cIcons[camera];

    const inVeh = mode === 'vehicle';
    this.chipCar.innerHTML = inVeh ? '🚶 下车 <kbd>F</kbd>' : '🏎️ 驾车 <kbd>F</kbd>';
    this.chipCar.classList.toggle('active', inVeh && activeVehicleKind !== 'bike');
    this.chipBike.innerHTML = activeVehicleKind === 'bike' ? '🚶 下单车 <kbd>Y</kbd>' : '🚲 单车 <kbd>Y</kbd>';
    this.chipBike.classList.toggle('active', activeVehicleKind === 'bike');

    const wSpec = WEAPON_SPECS.find((w) => w.id === weaponId) ?? WEAPON_SPECS[0];
    this.chipWeaponText.textContent = wSpec.shortName;
    this.chipWeapon.classList.toggle('active', weaponId !== 'fist');
    this.hudWeaponBadge.textContent = `${wSpec.icon} ${wSpec.shortName}`;
    this.weaponWheelEl.querySelectorAll<HTMLButtonElement>('.ww-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.wid === weaponId);
    });

    this.chipClassroom.innerHTML =
      mode === 'indoor' && indoorZone === 'classroom' ? '🚪 出教室 <kbd>L</kbd>' : '🏫 教室 <kbd>L</kbd>';
    this.chipCanteen.innerHTML =
      mode === 'indoor' && indoorZone === 'canteen' ? '🚪 出食堂 <kbd>G</kbd>' : '🍜 食堂 <kbd>G</kbd>';

    this.mobileFootActions.classList.toggle('hidden', inVeh);
    this.mobileDriveActions.classList.toggle('hidden', !inVeh);
    this.speedPill.classList.toggle('hidden', !inVeh);
    if (activeVehicleName) this.vehNameTag.textContent = activeVehicleName;

    // Show GTA Car Radio Bar when driving any enclosed/motorized vehicle
    const showRadio = inVeh && activeVehicleKind !== 'bike';
    this.radioBar.classList.toggle('hidden', !showRadio);
    this.radioStationName.textContent = `${radio.freq} · ${radio.name}`;
    this.radioTrackName.textContent = radio.track;
  }

  public updateInteractPrompt(text: string | null): void {
    if (!text) {
      this.interactPrompt.classList.add('hidden');
      return;
    }
    this.interactPrompt.textContent = `✨ ${text}`;
    this.interactPrompt.classList.remove('hidden');
  }

  public showFloatingPopup(text: string, color = '#fde047'): void {
    const el = document.createElement('div');
    el.className = 'float-pop';
    el.textContent = text;
    el.style.color = color;
    el.style.left = `${47 + Math.random() * 6}%`;
    this.floatingPopups.appendChild(el);
    window.setTimeout(() => el.remove(), 1280);
  }

  public showMissionPassed(title: string, reward: number): void {
    this.mpTitle.textContent = title;
    this.mpReward.textContent = `+${reward} 🪙 金币奖励`;
    this.missionPassedBanner.classList.remove('hidden');
    this.mpTimer = 3.2;
  }

  public showBustedOrWasted(kind: 'busted' | 'wasted', subText: string): void {
    this.bustedKicker.textContent = kind === 'busted' ? 'BUSTED' : 'WASTED';
    this.bustedTitle.textContent = kind === 'busted' ? '被请去教导处喝茶' : '晕倒在遂中校园';
    this.bustedSub.textContent = subText;
    this.bustedOverlay.classList.remove('hidden');
    this.bustedTimer = 2.3;
  }

  public updateMissionHud(view: MissionStatusView): void {
    this.missionTitle.textContent = view.title;
    this.missionDetail.textContent = view.detail;
    if (view.timerText) {
      this.missionTimer.textContent = view.timerText;
      this.missionTimer.classList.remove('hidden');
    } else {
      this.missionTimer.classList.add('hidden');
    }
    if (view.distanceMeters !== null) {
      this.missionDist.textContent = `${view.distanceMeters} m`;
      this.missionDist.classList.remove('hidden');
    } else {
      this.missionDist.classList.add('hidden');
    }
  }

  public updateStats(stats: GameStats): void {
    this.coinValue.textContent = String(stats.coins).padStart(5, '0');
    const hpPct = Math.max(0, Math.min(100, (stats.hp / stats.maxHp) * 100));
    this.hpFill.style.width = `${hpPct}%`;
    this.hpFill.classList.toggle('low', hpPct < 35);
    this.hpText.textContent = String(Math.ceil(stats.hp));

    this.starCollectBadge.textContent = `★ ${stats.starsCollected}/${stats.totalStars}`;
    this.destroyBadge.textContent = `💥 ${stats.destroyedCount}/${stats.totalBuildings}`;
    this.smashBadge.textContent = `🚧 ${stats.propsSmashed}`;

    const w = Math.max(0, Math.min(5, stats.wantedLevel));
    this.starRow.textContent = '★'.repeat(w) + '☆'.repeat(5 - w);
    this.starRow.classList.toggle('flashing', w > 0 && !stats.wantedCooling);
    this.starRow.classList.toggle('cooling', w > 0 && stats.wantedCooling);
  }

  public updateEnergyAndSpeed(energyPct: number, speedKmh: number): void {
    this.energyFill.style.width = `${Math.max(0, Math.min(100, energyPct))}%`;
    this.speedValue.textContent = String(speedKmh).padStart(3, '0');
  }

  public updateDroneBar(pursuing: boolean, progress: number, wantedCooling: boolean): void {
    this.droneBanner.classList.toggle('hidden', !pursuing && !wantedCooling);
    if (wantedCooling && !pursuing) {
      this.droneBannerTitle.textContent = '甩星冷却中 · 保持隐蔽或冲进改车行！';
      this.droneBarFill.style.width = '30%';
      this.droneBarFill.style.background = 'linear-gradient(90deg, #38bdf8, #fde047)';
    } else {
      this.droneBannerTitle.textContent = '教导处警车与巡逻机追捕中 · J 脉冲反制';
      this.droneBarFill.style.width = `${Math.round(progress * 100)}%`;
      this.droneBarFill.style.background = 'linear-gradient(90deg, #f59e0b, #ef4444)';
    }
  }

  public updateTargetCrosshair(building: BuildingRuntime | null, weaponEquipped: boolean): void {
    this.crosshairWrap.classList.toggle('hidden', !weaponEquipped);
    if (!weaponEquipped) return;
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
      const crit = building.hp === 1 && filled;
      html += `<span class="hp-seg${filled ? ' filled' : ''}${crit ? ' critical' : ''}"></span>`;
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

  public showEventToast(text: string, duration = 2.6): void {
    this.eventToast.textContent = text;
    this.eventToast.classList.remove('hidden');
    this.toastTimer = duration;
  }

  public showBroadcast(text: string, duration = 4.6): void {
    this.broadcastTicker.textContent = text;
    this.broadcastTicker.classList.remove('hidden');
    this.broadcastTimer = duration;
  }

  public flashScreen(rgba: string, duration = 0.24): void {
    this.screenFx.style.background = rgba;
    this.screenFx.style.opacity = '1';
    this.fxTimer = duration;
  }

  public showVictory(stats: GameStats): void {
    document.getElementById('v-coins')!.textContent = String(stats.coins);
    document.getElementById('v-stars')!.textContent = `${stats.starsCollected}/${stats.totalStars}`;
    document.getElementById('v-props')!.textContent = String(stats.propsSmashed);
    const mins = Math.floor(stats.elapsedSeconds / 60);
    const secs = Math.floor(stats.elapsedSeconds % 60);
    document.getElementById('v-time')!.textContent = mins > 0 ? `${mins}分${secs}秒` : `${secs}秒`;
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
    if (this.mpTimer > 0) {
      this.mpTimer -= dt;
      if (this.mpTimer <= 0) this.missionPassedBanner.classList.add('hidden');
    }
    if (this.bustedTimer > 0) {
      this.bustedTimer -= dt;
      if (this.bustedTimer <= 0) this.bustedOverlay.classList.add('hidden');
    }
  }

  public drawMaps(
    playerPos: THREE.Vector3,
    playerYaw: number,
    mode: PlayerMode,
    indoorZone: IndoorZone | null,
    buildings: BuildingRuntime[],
    carPos: THREE.Vector3,
    busPos: THREE.Vector3,
    stars: Array<{ pos: THREE.Vector3; collected: boolean }>,
    waypoint: THREE.Vector3 | null,
    drones: Array<{ pos: THREE.Vector3; active: boolean; stunned: boolean }>,
    patrolCars: THREE.Vector3[],
    robots: THREE.Vector3[],
  ): void {
    this.renderBlueprintTo(
      this.minimapCtx,
      this.minimapCanvas.width,
      this.minimapCanvas.height,
      false,
      playerPos,
      playerYaw,
      buildings,
      carPos,
      busPos,
      stars,
      waypoint,
      drones,
      patrolCars,
      robots,
    );

    if (this.modalOpen) {
      this.renderBlueprintTo(
        this.bigMapCtx,
        this.bigMapCanvas.width,
        this.bigMapCanvas.height,
        true,
        playerPos,
        playerYaw,
        buildings,
        carPos,
        busPos,
        stars,
        waypoint,
        drones,
        patrolCars,
        robots,
      );
    }

    if (mode === 'indoor') {
      this.zonePill.textContent =
        indoorZone === 'canteen' ? '🍜 学生大食堂 · 干饭大厅' : '🏫 第一教学楼 · 高三(1)班';
    } else if (playerPos.x >= -20 && playerPos.x <= 12 && playerPos.z >= -16 && playerPos.z <= 12) {
      this.zonePill.textContent = '📍 遂川中学 · 升旗广场';
    } else {
      let nearest = '升旗广场';
      let best = 36;
      for (const b of buildings) {
        const d = Math.hypot(playerPos.x - b.spec.x, playerPos.z - b.spec.z);
        if (d < best) {
          best = d;
          nearest = b.spec.name;
        }
      }
      this.zonePill.textContent = `📍 遂川中学 · ${nearest}`;
    }
  }

  private renderBlueprintTo(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    showLabels: boolean,
    playerPos: THREE.Vector3,
    playerYaw: number,
    buildings: BuildingRuntime[],
    carPos: THREE.Vector3,
    busPos: THREE.Vector3,
    stars: Array<{ pos: THREE.Vector3; collected: boolean }>,
    waypoint: THREE.Vector3 | null,
    drones: Array<{ pos: THREE.Vector3; active: boolean; stunned: boolean }>,
    patrolCars: THREE.Vector3[],
    robots: THREE.Vector3[],
  ): void {
    const minX = CAMPUS_BOUNDS.minX;
    const maxX = CAMPUS_BOUNDS.maxX;
    const minZ = CAMPUS_BOUNDS.minZ - 26;
    const maxZ = CAMPUS_BOUNDS.maxZ;
    const toX = (wx: number) => ((wx - minX) / (maxX - minX)) * w;
    const toY = (wz: number) => ((wz - minZ) / (maxZ - minZ)) * h;
    const scX = w / (maxX - minX);
    const scY = h / (maxZ - minZ);

    ctx.fillStyle = '#e5eee3';
    ctx.fillRect(0, 0, w, h);

    // Quanjiang River
    ctx.fillStyle = '#7bbad4';
    ctx.fillRect(0, 0, w, toY(-102));
    if (showLabels) {
      ctx.fillStyle = '#1e4e68';
      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('泉 江 河', w / 2, toY(-112));
    }

    // 400m Track & Pitch
    ctx.fillStyle = '#d46854';
    ctx.fillRect(toX(-98), toY(-95), 68 * scX, 34 * scY);
    ctx.fillStyle = '#52b85b';
    ctx.fillRect(toX(-93), toY(-91), 58 * scX, 26 * scY);

    // Roads
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(toX(-70), toY(14), 132 * scX, 8 * scY);
    ctx.fillRect(toX(-82), toY(-20), 86 * scX, 8 * scY);
    ctx.fillRect(toX(38), toY(-50), 8 * scX, 92 * scY);
    ctx.fillRect(toX(-30), toY(-34), 8 * scX, 92 * scY);

    // Buildings
    for (const b of buildings) {
      const rotated = Math.abs(Math.sin(b.spec.rotY)) > 0.7;
      const bw = (rotated ? b.spec.depth : b.spec.width) * scX;
      const bd = (rotated ? b.spec.width : b.spec.depth) * scY;
      const bx = toX(b.spec.x) - bw / 2;
      const by = toY(b.spec.z) - bd / 2;
      ctx.fillStyle = b.state === 'destroyed' || b.state === 'collapsing' ? '#94a3b8' : b.spec.minimapColor;
      ctx.fillRect(bx, by, bw, bd);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = showLabels ? 1 : 0.7;
      ctx.strokeRect(bx, by, bw, bd);

      if (showLabels) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.spec.shortName, toX(b.spec.x), toY(b.spec.z) + bd / 2 + 10);
      }
    }

    // Pay 'n' Spray Cyan Wrench Marker
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc(toX(PAY_N_SPRAY_POS.x), toY(PAY_N_SPRAY_POS.z), showLabels ? 5.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (showLabels) {
      ctx.fillStyle = '#0e7490';
      ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
      ctx.fillText('改车行', toX(PAY_N_SPRAY_POS.x), toY(PAY_N_SPRAY_POS.z) + 13);
    }

    // Golden Stars
    ctx.fillStyle = '#f59e0b';
    for (const s of stars) {
      if (s.collected) continue;
      ctx.beginPath();
      ctx.arc(toX(s.pos.x), toY(s.pos.z), showLabels ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sports Car (Red) & Cruising School Bus (Yellow)
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(toX(carPos.x) - 3, toY(carPos.z) - 3, 6, 6);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(toX(busPos.x) - 3.5, toY(busPos.z) - 3.5, 7, 7);

    // Waypoint Diamond
    if (waypoint) {
      const wx = toX(waypoint.x);
      const wy = toY(waypoint.z);
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#0f172a';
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

    // Drones, AI Patrol Cars & Robots
    for (const d of drones) {
      if (!d.active) continue;
      ctx.fillStyle = d.stunned ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.arc(toX(d.pos.x), toY(d.pos.z), 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of patrolCars) {
      ctx.fillStyle = '#2563eb';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(p.z), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#f97316';
    for (const r of robots) {
      ctx.beginPath();
      ctx.arc(toX(r.x), toY(r.z), 3.2, 0, Math.PI * 2);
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
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
