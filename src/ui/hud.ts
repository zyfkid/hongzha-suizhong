import type * as THREE from 'three';
import type { AmmoMode, BuildingRuntime, CameraMode, GameStats, WeatherMode } from '../types';
import { CAMPUS_BOUNDS } from '../world/campusData';

export interface HudCallbacks {
  onStartPlay: () => void;
  onStartTour: () => void;
  onCycleWeather: () => void;
  onCycleCamera: () => void;
  onToggleOrientation: () => void;
  onToggleFullscreen: () => void;
  onToggleAudio: () => boolean;
  onRebuildAll: () => void;
  onTeleportTo: (buildingId: string) => void;
  onMobileFire: () => void;
  onMobilePulse: () => void;
  onMobileToggleAmmo: () => void;
  onMobileJump: () => void;
  onMobileToggleWeapon: () => void;
  onMobileJoystick: (dx: number, dz: number) => void;
}

export class GameHud {
  private readonly startOverlay = document.getElementById('start-overlay')!;
  private readonly hudTopLeft = document.getElementById('hud-top-left')!;
  private readonly hudTopCenter = document.getElementById('hud-top-center')!;
  private readonly hudTopRight = document.getElementById('hud-top-right')!;
  private readonly hudBottom = document.getElementById('hud-bottom')!;
  private readonly crosshairWrap = document.getElementById('crosshair-wrap')!;
  private readonly crosshair = document.getElementById('crosshair')!;
  private readonly targetBadge = document.getElementById('target-badge')!;
  private readonly targetName = document.getElementById('target-name')!;
  private readonly targetHpBars = document.getElementById('target-hp-bars')!;
  private readonly hitMarker = document.getElementById('hit-marker')!;

  private readonly minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private readonly minimapCtx = this.minimapCanvas.getContext('2d')!;
  private readonly zoneLabel = document.getElementById('zone-label')!;
  private readonly destroyedCount = document.getElementById('destroyed-count')!;
  private readonly destroyedBar = document.getElementById('destroyed-bar')!;

  private readonly droneBanner = document.getElementById('drone-banner')!;
  private readonly droneBarFill = document.getElementById('drone-bar-fill')!;
  private readonly eventToast = document.getElementById('event-toast')!;
  private readonly broadcastTicker = document.getElementById('broadcast-ticker')!;

  private readonly coinValue = document.getElementById('coin-value')!;
  private readonly starRow = document.getElementById('star-row')!;
  private readonly btnWeather = document.getElementById('btn-weather')!;
  private readonly btnCamera = document.getElementById('btn-camera')!;
  private readonly btnOrient = document.getElementById('btn-orient')!;
  private readonly btnFullscreen = document.getElementById('btn-fullscreen')!;
  private readonly btnAudio = document.getElementById('btn-audio')!;
  private readonly weaponToggleLabel = document.getElementById('weapon-toggle-label')!;
  private readonly ammoModeLabel = document.getElementById('ammo-mode-label')!;

  private readonly campusModal = document.getElementById('campus-modal')!;
  private readonly landmarkGrid = document.getElementById('landmark-grid')!;
  private readonly victoryModal = document.getElementById('victory-modal')!;
  private readonly mobileControls = document.getElementById('mobile-controls')!;
  private readonly screenFx = document.getElementById('screen-fx')!;

  private readonly callbacks: HudCallbacks;
  private toastTimer = 0;
  private broadcastTimer = 0;
  private hitMarkerTimer = 0;
  private fxTimer = 0;
  public modalOpen = false;
  public isTouchDevice = false;
  public virtualLandscape = false;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    this.isTouchDevice = coarse || window.innerWidth <= 900;
    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('btn-start-play')!.addEventListener('click', () => {
      this.callbacks.onStartPlay();
    });
    document.getElementById('btn-start-tour')!.addEventListener('click', () => {
      this.callbacks.onStartTour();
    });
    this.btnWeather.addEventListener('click', () => this.callbacks.onCycleWeather());
    this.btnCamera.addEventListener('click', () => this.callbacks.onCycleCamera());
    this.btnOrient.addEventListener('click', () => this.callbacks.onToggleOrientation());
    this.btnFullscreen.addEventListener('click', () => this.callbacks.onToggleFullscreen());
    this.btnAudio.addEventListener('click', () => {
      const enabled = this.callbacks.onToggleAudio();
      this.btnAudio.textContent = enabled ? '🔊' : '🔇';
    });
    document.getElementById('btn-touch')!.addEventListener('click', () => {
      this.isTouchDevice = !this.isTouchDevice;
      this.mobileControls.classList.toggle('hidden', !this.isTouchDevice);
    });
    document.getElementById('btn-map')!.addEventListener('click', () => this.toggleModal());
    document.getElementById('minimap-shell')!.addEventListener('click', () => this.toggleModal());
    document.getElementById('btn-close-modal')!.addEventListener('click', () => this.setModalOpen(false));
    document.getElementById('btn-modal-resume')!.addEventListener('click', () => this.setModalOpen(false));
    document.getElementById('btn-modal-rebuild')!.addEventListener('click', () => {
      this.callbacks.onRebuildAll();
      this.setModalOpen(false);
    });
    document.getElementById('btn-victory-rebuild')!.addEventListener('click', () => {
      this.victoryModal.classList.add('hidden');
      this.callbacks.onRebuildAll();
    });
    document.getElementById('btn-victory-close')!.addEventListener('click', () => {
      this.victoryModal.classList.add('hidden');
    });

    // Mobile action buttons
    const bindTap = (id: string, fn: () => void) => {
      const el = document.getElementById(id)!;
      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        fn();
      });
    };
    bindTap('m-fire', () => this.callbacks.onMobileFire());
    bindTap('m-pulse', () => this.callbacks.onMobilePulse());
    bindTap('m-cluster', () => this.callbacks.onMobileToggleAmmo());
    bindTap('m-jump', () => this.callbacks.onMobileJump());
    bindTap('m-weapon', () => this.callbacks.onMobileToggleWeapon());
    bindTap('m-rebuild', () => this.callbacks.onRebuildAll());

    // Mobile virtual thumbstick
    const joyZone = document.getElementById('joystick-zone')!;
    const joyKnob = document.getElementById('joystick-knob')!;
    let joyPointerId: number | null = null;
    let joyOriginX = 0;
    let joyOriginY = 0;
    const maxRadius = 40;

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
      // Rotate physical screen delta into #app's 90° clockwise landscape coordinate space!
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
    this.btnOrient.textContent = virtualLandscape ? '🔄 竖屏' : '🔄 横屏';
    this.btnOrient.classList.toggle('hidden', !isMobileLike && !virtualLandscape);
    if (isMobileLike) {
      this.isTouchDevice = true;
    }
  }

  public showGameplayHud(): void {
    this.startOverlay.classList.add('hidden');
    for (const el of [
      this.hudTopLeft,
      this.hudTopCenter,
      this.hudTopRight,
      this.hudBottom,
      this.crosshairWrap,
    ]) {
      el.classList.remove('hud-hidden');
    }
    if (this.isTouchDevice) {
      this.mobileControls.classList.remove('hidden');
    }
  }

  public toggleModal(): void {
    this.setModalOpen(!this.modalOpen);
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    this.campusModal.classList.toggle('hidden', !open);
  }

  public refreshLandmarkDirectory(buildings: BuildingRuntime[]): void {
    this.landmarkGrid.innerHTML = '';
    for (const b of buildings) {
      const card = document.createElement('button');
      card.className = `landmark-card${b.state === 'destroyed' || b.state === 'collapsing' ? ' destroyed' : ''}`;
      const statusText =
        b.state === 'destroyed' || b.state === 'collapsing'
          ? '已倒塌'
          : `耐久 ${b.hp}/${b.maxHp}`;
      card.innerHTML = `
        <div class="lm-top">
          <span>${b.spec.name}</span>
          <span class="lm-status">${statusText}</span>
        </div>
        <div class="lm-desc">${b.spec.description}</div>
      `;
      card.addEventListener('click', () => {
        this.setModalOpen(false);
        this.callbacks.onTeleportTo(b.spec.id);
      });
      this.landmarkGrid.appendChild(card);
    }
  }

  public updateTargetCrosshair(building: BuildingRuntime | null, weaponEquipped: boolean): void {
    this.crosshairWrap.classList.toggle('hidden', !weaponEquipped);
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

  public showBroadcast(message: string, duration = 4.6): void {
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
    this.coinValue.textContent = String(stats.coins);
    const stars = Math.min(5, Math.max(0, stats.wantedLevel));
    this.starRow.textContent = '★'.repeat(stars) + '☆'.repeat(5 - stars);
    this.destroyedCount.textContent = `${stats.destroyedCount} / ${stats.totalBuildings}`;
    const pct = stats.totalBuildings > 0 ? (stats.destroyedCount / stats.totalBuildings) * 100 : 0;
    this.destroyedBar.style.width = `${pct.toFixed(1)}%`;
  }

  public updateDroneBar(pursuing: boolean, progress: number): void {
    const visible = pursuing || progress > 0.02;
    this.droneBanner.classList.toggle('hidden', !visible);
    if (visible) {
      this.droneBarFill.style.width = `${Math.min(100, Math.round(progress * 100))}%`;
    }
  }

  public updateModeLabels(
    weather: WeatherMode,
    camera: CameraMode,
    weaponEquipped: boolean,
    ammoMode: AmmoMode,
  ): void {
    const wMap: Record<WeatherMode, string> = {
      day: '☀️ 晴空',
      sunset: '🌇 晚霞',
      night: '🌙 晚自习夜',
    };
    const cMap: Record<CameraMode, string> = {
      shoulder: '🎥 越肩',
      orbit: '🚶 漫游',
      drone: '🦅 航拍',
    };
    this.btnWeather.textContent = wMap[weather];
    this.btnCamera.textContent = cMap[camera];
    this.weaponToggleLabel.textContent = weaponEquipped ? '收起' : '取出';
    this.ammoModeLabel.textContent = ammoMode === 'rpg' ? '单发弹' : '集束弹';
  }

  public showVictory(stats: GameStats): void {
    document.getElementById('v-coins')!.textContent = String(stats.coins);
    document.getElementById('v-rockets')!.textContent = String(stats.rocketsFired);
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

  public drawMinimap(
    playerPos: THREE.Vector3,
    playerYaw: number,
    buildings: BuildingRuntime[],
    dronePositions: Array<{ pos: THREE.Vector3; active: boolean; stunned: boolean }>,
  ): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;

    const toMx = (x: number) =>
      ((x - CAMPUS_BOUNDS.minX) / (CAMPUS_BOUNDS.maxX - CAMPUS_BOUNDS.minX)) * w;
    const toMy = (z: number) =>
      ((z - (CAMPUS_BOUNDS.minZ - 26)) / (CAMPUS_BOUNDS.maxZ - (CAMPUS_BOUNDS.minZ - 26))) * h;

    // Background campus lawn
    ctx.fillStyle = '#1e3a2f';
    ctx.fillRect(0, 0, w, h);

    // Quanjiang River across top
    ctx.fillStyle = '#256b8c';
    ctx.fillRect(0, 0, w, toMy(-98));
    ctx.fillStyle = 'rgba(224,242,254,0.85)';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('泉江河', 6, 11);

    // 400m Sports Track NW
    ctx.fillStyle = '#9b3d30';
    const tx = toMx(-96);
    const ty = toMy(-94);
    const tw = toMx(-32) - tx;
    const th = toMy(-62) - ty;
    ctx.fillRect(tx, ty, tw, th);
    ctx.fillStyle = '#33883e';
    ctx.fillRect(tx + 5, ty + 4, tw - 10, th - 8);

    // Central plaza
    ctx.fillStyle = '#475569';
    ctx.fillRect(toMx(-25), toMy(-24), toMx(17) - toMx(-25), toMy(20) - toMy(-24));

    // Buildings
    let nearestName = '遂中校园';
    let nearestDist = 999;
    for (const b of buildings) {
      const mx = toMx(b.spec.x);
      const my = toMy(b.spec.z);
      const rotated = Math.abs(Math.sin(b.spec.rotY)) > 0.7;
      const bw = Math.max(4, ((rotated ? b.spec.depth : b.spec.width) / 210) * w);
      const bh = Math.max(4, ((rotated ? b.spec.width : b.spec.depth) / 210) * h);
      ctx.fillStyle = b.state === 'destroyed' || b.state === 'collapsing' ? '#4b5563' : b.spec.minimapColor;
      ctx.fillRect(mx - bw / 2, my - bh / 2, bw, bh);
      if (b.state === 'destroyed') {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(mx - 3, my - 3);
        ctx.lineTo(mx + 3, my + 3);
        ctx.moveTo(mx + 3, my - 3);
        ctx.lineTo(mx - 3, my + 3);
        ctx.stroke();
      }

      const d = Math.hypot(playerPos.x - b.spec.x, playerPos.z - b.spec.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestName = b.spec.shortName;
      }
    }
    const inCentralPlaza =
      playerPos.x >= -24 && playerPos.x <= 14 && playerPos.z >= -22 && playerPos.z <= 18;
    this.zoneLabel.textContent = inCentralPlaza
      ? '中心升旗广场'
      : nearestDist < 28
        ? `${nearestName}附近`
        : '遂中校园';

    // Active Patrol Drones
    for (const d of dronePositions) {
      if (!d.active) continue;
      ctx.fillStyle = d.stunned ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.arc(toMx(d.pos.x), toMy(d.pos.z), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player directional triangle
    const px = toMx(playerPos.x);
    const py = toMy(playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    // Forward direction is (-sin(yaw), -cos(yaw)) in (x, z)
    ctx.rotate(-playerYaw);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.2, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
