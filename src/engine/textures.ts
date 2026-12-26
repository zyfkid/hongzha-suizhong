import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 校园实景中文牌匾 / 校训 / 标语纹理生成器
 */
export function makeSignTexture(opts: {
  lines: string[];
  width?: number;
  height?: number;
  bg?: string;
  color?: string;
  borderColor?: string;
  fontSize?: number;
  fontFamily?: string;
  bold?: boolean;
  transparent?: boolean;
  strokeColor?: string;
  letterSpacing?: number;
}): THREE.CanvasTexture {
  const w = opts.width ?? 512;
  const h = opts.height ?? 160;
  const [canvas, ctx] = createCanvas(w, h);

  if (!opts.transparent && opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  if (opts.borderColor) {
    ctx.strokeStyle = opts.borderColor;
    ctx.lineWidth = Math.max(4, Math.floor(h * 0.04));
    ctx.strokeRect(6, 6, w - 12, h - 12);
  }

  const family =
    opts.fontFamily ??
    '"STKaiti", "KaiTi", "FangSong", "Songti SC", "SimSun", "Microsoft YaHei", serif';
  const size = opts.fontSize ?? Math.floor(h / (opts.lines.length + 0.55));
  ctx.font = `${opts.bold === false ? '' : 'bold '}${size}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lineH = h / opts.lines.length;
  opts.lines.forEach((line, idx) => {
    const cy = lineH * (idx + 0.5);
    const chars = Array.from(line);
    const spacing = opts.letterSpacing ?? 0;

    if (spacing > 0 && chars.length > 1) {
      const widths = chars.map((c) => ctx.measureText(c).width);
      const totalW = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
      let curX = (w - totalW) / 2;
      chars.forEach((c, ci) => {
        const cx = curX + widths[ci] / 2;
        if (opts.strokeColor) {
          ctx.strokeStyle = opts.strokeColor;
          ctx.lineWidth = Math.max(3, size * 0.08);
          ctx.strokeText(c, cx, cy);
        }
        ctx.fillStyle = opts.color ?? '#c8261d';
        ctx.fillText(c, cx, cy);
        curX += widths[ci] + spacing;
      });
    } else {
      if (opts.strokeColor) {
        ctx.strokeStyle = opts.strokeColor;
        ctx.lineWidth = Math.max(3, size * 0.08);
        ctx.strokeText(line, w / 2, cy);
      }
      ctx.fillStyle = opts.color ?? '#c8261d';
      ctx.fillText(line, w / 2, cy);
    }
  });

  return finalizeTexture(canvas);
}

/**
 * 精致带灰缝与细微色差的瓷砖 / 红砖 / 石材外墙纹理
 */
export function makeTileWallTexture(
  baseHex: string,
  mortarHex: string,
  cols = 10,
  rows = 20,
  repeatX = 2,
  repeatY = 2,
  runningBond = false,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const cw = 256 / cols;
  const ch = 256 / rows;

  for (let r = 0; r < rows; r++) {
    const rowOff = runningBond && r % 2 === 1 ? cw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const n = ((r * 37 + c * 19 + 11) % 9) - 4;
      ctx.fillStyle =
        n > 0 ? `rgba(255,252,245,${n * 0.016})` : `rgba(20,15,12,${-n * 0.018})`;
      ctx.fillRect(c * cw + rowOff, r * ch, cw, ch);
    }
  }

  ctx.strokeStyle = mortarHex;
  ctx.lineWidth = 1.2;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * ch);
    ctx.lineTo(256, r * ch);
    ctx.stroke();
  }
  for (let r = 0; r < rows; r++) {
    const rowOff = runningBond && r % 2 === 1 ? cw * 0.5 : 0;
    for (let c = 0; c <= cols; c++) {
      const x = (c * cw + rowOff) % 256;
      ctx.beginPath();
      ctx.moveTo(x, r * ch);
      ctx.lineTo(x, (r + 1) * ch);
      ctx.stroke();
    }
  }

  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * 高质感多格反光教学楼玻璃窗纹理（天空渐变反射 + 铝合金竖挺窗格 + 内侧窗帘阴影）
 */
export function makeRichWindowTexture(
  panesX = 3,
  panesY = 2,
  frameColor = '#2b333c',
  tintTop = '#6fa3c7',
  tintBot = '#284559',
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  // Outer dark aluminum frame
  ctx.fillStyle = frameColor;
  ctx.fillRect(0, 0, 256, 256);

  const pad = 10;
  const innerW = 256 - pad * 2;
  const innerH = 256 - pad * 2;

  // Sky reflection gradient on glass
  const grad = ctx.createLinearGradient(0, pad, 0, pad + innerH);
  grad.addColorStop(0, tintTop);
  grad.addColorStop(0.45, '#467494');
  grad.addColorStop(0.75, tintBot);
  grad.addColorStop(1, '#1d3242');
  ctx.fillStyle = grad;
  ctx.fillRect(pad, pad, innerW, innerH);

  // Subtle classroom interior curtains on upper corners
  ctx.fillStyle = 'rgba(235, 228, 212, 0.22)';
  ctx.fillRect(pad, pad, innerW * 0.14, innerH * 0.92);
  ctx.fillRect(pad + innerW * 0.86, pad, innerW * 0.14, innerH * 0.92);

  // Crisp diagonal sunlight reflection streaks across glass
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.moveTo(pad + 18, pad);
  ctx.lineTo(pad + 76, pad);
  ctx.lineTo(pad + 26, pad + innerH);
  ctx.lineTo(pad, pad + innerH);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(220, 244, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(pad + 128, pad);
  ctx.lineTo(pad + 162, pad);
  ctx.lineTo(pad + 114, pad + innerH);
  ctx.lineTo(pad + 86, pad + innerH);
  ctx.closePath();
  ctx.fill();

  // Horizontal transom & vertical mullions
  ctx.fillStyle = frameColor;
  for (let c = 1; c < panesX; c++) {
    const x = pad + (c * innerW) / panesX - 3;
    ctx.fillRect(x, pad, 6, innerH);
  }
  for (let r = 1; r < panesY; r++) {
    const y = pad + (r * innerH) / panesY - 4;
    ctx.fillRect(pad, y, innerW, 8);
  }
  // Light metallic sill highlight at bottom
  ctx.fillStyle = '#aeb8c4';
  ctx.fillRect(pad - 2, 256 - pad - 2, innerW + 4, 6);

  return finalizeTexture(canvas);
}

/**
 * 建筑玻璃幕墙纹理（第一教学楼蓝绿弧形幕墙、综合楼/图书馆玻璃中庭）
 */
export function makeGlassCurtainTexture(
  tintTop = '#2a787e',
  tintBot = '#58b3ad',
  cols = 6,
  rows = 8,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, tintTop);
  grad.addColorStop(0.42, tintBot);
  grad.addColorStop(0.7, '#347c82');
  grad.addColorStop(1, tintTop);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Bright sky reflection bands
  ctx.fillStyle = 'rgba(232, 250, 255, 0.26)';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(106, 0);
  ctx.lineTo(36, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(148, 0);
  ctx.lineTo(205, 0);
  ctx.lineTo(136, 256);
  ctx.lineTo(98, 256);
  ctx.closePath();
  ctx.fill();

  // Crisp aluminum mullion grid
  ctx.strokeStyle = 'rgba(24, 42, 50, 0.78)';
  ctx.lineWidth = 3.5;
  for (let c = 0; c <= cols; c++) {
    const x = (c * 256) / cols;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    const y = (r * 256) / rows;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  return finalizeTexture(canvas);
}

/**
 * 第一教学楼正面红白艺术浮雕壁画纹理
 */
export function makeArtReliefTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(192, 256);
  ctx.fillStyle = '#b92d25';
  ctx.fillRect(0, 0, 192, 256);
  ctx.strokeStyle = '#fbf7f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 180, 244);

  ctx.fillStyle = 'rgba(254, 250, 244, 0.94)';
  ctx.beginPath();
  ctx.arc(96, 64, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 250, 244, 0.88)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(96 + Math.cos(a) * 30, 64 + Math.sin(a) * 30);
    ctx.lineTo(96 + Math.cos(a) * 46, 64 + Math.sin(a) * 46);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(26, 224);
  ctx.quadraticCurveTo(96, 128, 166, 224);
  ctx.lineTo(148, 230);
  ctx.quadraticCurveTo(96, 158, 44, 230);
  ctx.closePath();
  ctx.fill();

  for (const [cx, cy, r] of [
    [52, 146, 10],
    [96, 132, 12],
    [140, 148, 10],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 7, cy + r + 2, 14, 34);
  }

  return finalizeTexture(canvas);
}

/**
 * 高精细度广场石板砖纹理（带细微自然色差，参考实景校园石板路）
 */
export function makePlazaPaverTexture(repeatX = 16, repeatY = 16): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#c8cdd4';
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const hash = ((x * 7 + y * 13) % 11) - 5;
      const base = 208 + hash * 2;
      ctx.fillStyle = `rgb(${base}, ${base + 2}, ${base + 5})`;
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  ctx.strokeStyle = 'rgba(110, 118, 128, 0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * 校园沥青柏油道路纹理（带细微颗粒与黄/白道路虚线）
 */
export function makeAsphaltRoadTexture(repeatX = 12, repeatY = 1): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#525963';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Yellow dashed centerline + white edge curbs
  ctx.fillStyle = 'rgba(250, 204, 21, 0.78)';
  ctx.fillRect(18, 124, 96, 8);
  ctx.fillRect(146, 124, 92, 8);
  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.fillRect(0, 10, 256, 5);
  ctx.fillRect(0, 241, 256, 5);
  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * 400米标准塑胶跑道 + 双色条纹足球场纹理
 */
export function makeStadiumFieldTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);
  ctx.fillStyle = '#368a4f';
  ctx.fillRect(0, 0, 1024, 512);

  const padX = 24;
  const padY = 20;
  const outerW = 1024 - padX * 2;
  const outerH = 512 - padY * 2;

  const drawCapsule = (x: number, y: number, w: number, h: number) => {
    const r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + r, y + h);
    ctx.arc(x + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.closePath();
  };

  drawCapsule(padX, padY, outerW, outerH);
  ctx.fillStyle = '#bd4230';
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  for (let lane = 0; lane < 7; lane++) {
    const inset = lane * 11;
    drawCapsule(padX + inset, padY + inset, outerW - inset * 2, outerH - inset * 2);
    ctx.stroke();
  }

  const trackW = 78;
  drawCapsule(padX + trackW, padY + trackW, outerW - trackW * 2, outerH - trackW * 2);
  ctx.save();
  ctx.clip();

  const stripeW = 34;
  for (let x = 0; x < 1024; x += stripeW) {
    ctx.fillStyle = Math.floor(x / stripeW) % 2 === 0 ? '#3e9f43' : '#50b64e';
    ctx.fillRect(x, 0, stripeW, 512);
  }
  ctx.restore();

  const fx = 218;
  const fy = 114;
  const fw = 588;
  const fh = 284;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  ctx.strokeRect(fx, fy, fw, fh);
  ctx.beginPath();
  ctx.moveTo(fx + fw / 2, fy);
  ctx.lineTo(fx + fw / 2, fy + fh);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(fx + fw / 2, fy + fh / 2, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(fx, fy + fh / 2 - 76, 84, 152);
  ctx.strokeRect(fx + fw - 84, fy + fh / 2 - 76, 84, 152);
  ctx.strokeRect(fx, fy + fh / 2 - 36, 30, 72);
  ctx.strokeRect(fx + fw - 30, fy + fh / 2 - 36, 30, 72);

  return finalizeTexture(canvas);
}

/**
 * 绿红塑胶篮球场纹理
 */
export function makeBasketballCourtTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 320);
  ctx.fillStyle = '#c84b44';
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = '#2d8a6e';
  ctx.fillRect(22, 22, 468, 276);

  ctx.fillStyle = '#d15249';
  ctx.fillRect(22, 108, 92, 104);
  ctx.fillRect(398, 108, 92, 104);
  ctx.beginPath();
  ctx.arc(256, 160, 32, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 468, 276);
  ctx.beginPath();
  ctx.moveTo(256, 22);
  ctx.lineTo(256, 298);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 160, 32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(54, 160, 104, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(458, 160, 104, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  return finalizeTexture(canvas);
}

/**
 * 五大季节/天色无缝 360° 天空穹顶纹理（晴空 / 樱花春景 / 罪恶都市晚霞 / 瑞雪冬景 / 晚自习星空）
 */
export function makeSkyTexture(mode: 'day' | 'sakura' | 'sunset' | 'snow' | 'night'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(2048, 1024);
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);

  if (mode === 'day') {
    grad.addColorStop(0.0, '#1458b0');
    grad.addColorStop(0.3, '#2f86dc');
    grad.addColorStop(0.55, '#82c4f2');
    grad.addColorStop(0.72, '#d1eafb');
    grad.addColorStop(1.0, '#e3f1fa');
  } else if (mode === 'sakura') {
    grad.addColorStop(0.0, '#3c6eb5');
    grad.addColorStop(0.32, '#7ba4dc');
    grad.addColorStop(0.54, '#d9b5d4');
    grad.addColorStop(0.7, '#f7d6df');
    grad.addColorStop(1.0, '#fcebf0');
  } else if (mode === 'sunset') {
    grad.addColorStop(0.0, '#1e1b4b');
    grad.addColorStop(0.28, '#5b216b');
    grad.addColorStop(0.5, '#c2416b');
    grad.addColorStop(0.68, '#f97316');
    grad.addColorStop(0.84, '#fcd34d');
    grad.addColorStop(1.0, '#fde68a');
  } else if (mode === 'snow') {
    grad.addColorStop(0.0, '#5d738d');
    grad.addColorStop(0.35, '#889db3');
    grad.addColorStop(0.6, '#b8c8d8');
    grad.addColorStop(0.76, '#dce6f0');
    grad.addColorStop(1.0, '#edf3f8');
  } else {
    grad.addColorStop(0.0, '#040a1a');
    grad.addColorStop(0.45, '#0d1b38');
    grad.addColorStop(0.75, '#192b4c');
    grad.addColorStop(1.0, '#1e3050');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1024);

  if (mode === 'sunset') {
    // Glowing Vice-City retro sun disk near horizon
    const sunG = ctx.createRadialGradient(480, 560, 12, 480, 560, 160);
    sunG.addColorStop(0, 'rgba(255, 248, 196, 0.98)');
    sunG.addColorStop(0.35, 'rgba(253, 186, 116, 0.75)');
    sunG.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(480, 560, 160, 0, Math.PI * 2);
    ctx.fill();
  }

  if (mode === 'night') {
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 650; i++) {
      const sx = rand() * 2048;
      const sy = rand() * 540;
      const r = 0.7 + rand() * 1.3;
      ctx.fillStyle = `rgba(255, 250, 235, ${0.45 + rand() * 0.55})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(1520, 210, 32, 0, Math.PI * 2);
    ctx.fill();
  } else {
    let seed = mode === 'day' ? 42 : mode === 'sakura' ? 88 : 112;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const cloudCount = mode === 'snow' ? 68 : 56;
    for (let i = 0; i < cloudCount; i++) {
      const cx = rand() * 2048;
      const cy = 165 + rand() * 365;
      const scaleX = 115 + rand() * 200;
      const scaleY = 34 + rand() * 58;
      for (let p = 0; p < 5; p++) {
        const basePx = cx + (p - 2) * scaleX * 0.25 + (rand() - 0.5) * 30;
        const py = cy + (rand() - 0.5) * scaleY * 0.65;
        const pr = scaleY * (0.78 + rand() * 0.65);
        for (const wrapOff of [-2048, 0, 2048]) {
          const px = basePx + wrapOff;
          if (px + pr * 1.5 < 0 || px - pr * 1.5 > 2048) continue;
          const rg = ctx.createRadialGradient(px, py - pr * 0.2, pr * 0.1, px, py, pr);
          if (mode === 'day') {
            rg.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
            rg.addColorStop(0.58, 'rgba(245, 250, 255, 0.56)');
            rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
          } else if (mode === 'sakura') {
            rg.addColorStop(0, 'rgba(255, 245, 248, 0.88)');
            rg.addColorStop(0.58, 'rgba(255, 224, 236, 0.48)');
            rg.addColorStop(1, 'rgba(255, 224, 236, 0)');
          } else if (mode === 'sunset') {
            rg.addColorStop(0, 'rgba(255, 210, 150, 0.85)');
            rg.addColorStop(0.58, 'rgba(232, 112, 146, 0.46)');
            rg.addColorStop(1, 'rgba(232, 112, 146, 0)');
          } else {
            rg.addColorStop(0, 'rgba(240, 246, 252, 0.78)');
            rg.addColorStop(0.58, 'rgba(215, 226, 238, 0.45)');
            rg.addColorStop(1, 'rgba(215, 226, 238, 0)');
          }
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.ellipse(px, py, pr * 1.48, pr * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  return finalizeTexture(canvas);
}

/**
 * 火箭弹轰炸后的焦黑爆坑贴图
 */
export function makeBlastCraterTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const soot = ctx.createRadialGradient(128, 128, 36, 128, 128, 124);
  soot.addColorStop(0, 'rgba(12, 10, 10, 0.96)');
  soot.addColorStop(0.56, 'rgba(28, 20, 16, 0.85)');
  soot.addColorStop(0.76, 'rgba(65, 36, 22, 0.48)');
  soot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = soot;
  ctx.fillRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(128, 128);
  ctx.beginPath();
  const pts = 24;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const rad = 68 + ((i * 37) % 19) - 9;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#151211';
  ctx.fill();
  ctx.strokeStyle = '#6c341f';
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 130, 45, 0.65)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.25;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 58, Math.sin(a) * 58);
    ctx.lineTo(Math.cos(a) * 86, Math.sin(a) * 86);
    ctx.stroke();
  }
  ctx.restore();

  return finalizeTexture(canvas);
}

/**
 * 柔和烟尘 / 火球 / 雪花 / 樱花花瓣粒子贴图
 */
export function makeSoftParticleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.4, 'rgba(255, 255, 255, 0.78)');
  g.addColorStop(0.75, 'rgba(255, 255, 255, 0.22)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(canvas);
}

/**
 * 蓝黄看台后墙三联展板纹理
 */
export function makeStadiumBannerTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 160);
  const g1 = ctx.createLinearGradient(0, 0, 320, 160);
  g1.addColorStop(0, '#1e5aa8');
  g1.addColorStop(1, '#38bdf8');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 320, 160);

  const g2 = ctx.createLinearGradient(320, 0, 704, 160);
  g2.addColorStop(0, '#b91c1c');
  g2.addColorStop(0.5, '#dc2626');
  g2.addColorStop(1, '#ea580c');
  ctx.fillStyle = g2;
  ctx.fillRect(320, 0, 384, 160);

  const g3 = ctx.createLinearGradient(704, 0, 1024, 160);
  g3.addColorStop(0, '#bae6fd');
  g3.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = g3;
  ctx.fillRect(704, 0, 320, 160);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Microsoft YaHei", sans-serif';
  ctx.fillText('团结拼搏 · 更高更快', 160, 82);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 42px "STKaiti", "SimSun", serif';
  ctx.fillText('江西省遂川中学运动会', 512, 82);

  ctx.fillStyle = '#0369a1';
  ctx.font = 'bold 38px "STKaiti", "SimSun", serif';
  ctx.fillText('阳光体育  健康第一', 864, 82);

  return finalizeTexture(canvas);
}

/**
 * 室内高三教室黑板板书纹理（高考倒计时 + 遂中校训 + 数学函数图）
 */
export function makeChalkboardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 384);
  ctx.fillStyle = '#1f4232';
  ctx.fillRect(0, 0, 1024, 384);
  // Subtle chalk dust smudge
  for (let i = 0; i < 6; i++) {
    const g = ctx.createRadialGradient(140 + i * 160, 180, 10, 140 + i * 160, 180, 140);
    g.addColorStop(0, 'rgba(255,255,255,0.05)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 384);
  }
  ctx.strokeStyle = '#8b5e34';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 1010, 370);

  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 42px "STKaiti", "SimSun", serif';
  ctx.fillText('高三（1）班 · 距离高考还有 30 天！', 46, 74);

  ctx.fillStyle = '#fca5a5';
  ctx.font = 'bold 32px "STKaiti", "SimSun", serif';
  ctx.fillText('堂堂正正做人   踏踏实实做事', 46, 134);

  ctx.fillStyle = '#e2f1ea';
  ctx.font = '26px "Microsoft YaHei", sans-serif';
  ctx.fillText('今日作业：', 46, 200);
  ctx.fillText('1. 数学《五三》导数压轴题 3 道', 46, 242);
  ctx.fillText('2. 物理电磁感应大题 2 套', 46, 282);
  ctx.fillText('3. 语文背诵《赤壁赋》《滕王阁序》', 46, 322);

  // Chalk parabola sketch on right side
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(620, 300);
  ctx.lineTo(950, 300);
  ctx.moveTo(780, 340);
  ctx.lineTo(780, 120);
  ctx.stroke();

  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let x = -110; x <= 110; x += 4) {
    const px = 780 + x;
    const py = 290 - (x * x) / 72;
    if (x === -110) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.font = 'italic 26px serif';
  ctx.fillText('f(x) = ax² + bx + c', 795, 165);
  ctx.fillText('遂中必胜!', 810, 260);

  return finalizeTexture(canvas);
}

/**
 * 磨石子教室/走廊地砖纹理
 */
export function makeTerrazzoFloorTexture(repeatX = 6, repeatY = 6): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#d9dad4';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 550; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(90,95,100,0.18)' : 'rgba(255,255,255,0.28)';
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.strokeStyle = 'rgba(130,136,142,0.38)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  return finalizeTexture(canvas, repeatX, repeatY);
}


/**
 * 斑马线人行横道纹理
 */
export function makeZebraCrossingTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(18, 14 + i * 40, 220, 24);
  }
  return finalizeTexture(canvas);
}

/**
 * 黑白五边形足球纹理
 */
export function makeSoccerBallTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#18181b';
  const spots: Array<[number, number, number]> = [
    [32, 32, 15], [96, 32, 15], [160, 32, 15], [224, 32, 15],
    [64, 88, 15], [128, 88, 15], [192, 88, 15], [0, 88, 15], [256, 88, 15],
  ];
  for (const [cx, cy, r] of spots) {
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  return finalizeTexture(canvas);
}

/**
 * 学生大食堂格子防滑地砖纹理
 */
export function makeCanteenFloorTexture(repeatX = 8, repeatY = 8): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const sz = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#eef2f0' : '#dce7e3';
      ctx.fillRect(x * sz, y * sz, sz, sz);
    }
  }
  ctx.strokeStyle = 'rgba(100,116,139,0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += sz) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return finalizeTexture(canvas, repeatX, repeatY);
}
