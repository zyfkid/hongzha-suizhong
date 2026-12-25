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
 * 瓷砖 / 砖墙 / 涂料外立面程序化纹理
 */
export function makeTileWallTexture(
  baseHex: string,
  mortarHex: string,
  cols = 12,
  rows = 24,
  repeatX = 2,
  repeatY = 2,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const cw = 256 / cols;
  const ch = 256 / rows;

  // Subtle tile brightness jitter
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const n = ((r * 31 + c * 17) % 7) - 3;
      ctx.fillStyle = n > 0 ? `rgba(255,255,255,${n * 0.014})` : `rgba(0,0,0,${-n * 0.015})`;
      ctx.fillRect(c * cw, r * ch, cw, ch);
    }
  }

  ctx.strokeStyle = mortarHex;
  ctx.lineWidth = 1;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * ch);
    ctx.lineTo(256, r * ch);
    ctx.stroke();
  }
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, 256);
    ctx.stroke();
  }

  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * 建筑玻璃幕墙纹理（第一教学楼蓝绿弧形幕墙、综合楼/图书馆玻璃中庭）
 */
export function makeGlassCurtainTexture(
  tintTop = '#1f5e63',
  tintBot = '#3d8f8b',
  cols = 6,
  rows = 8,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, tintTop);
  grad.addColorStop(0.5, tintBot);
  grad.addColorStop(1, tintTop);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal sky reflection sheen
  ctx.fillStyle = 'rgba(215, 245, 255, 0.17)';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(115, 0);
  ctx.lineTo(40, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.moveTo(150, 0);
  ctx.lineTo(200, 0);
  ctx.lineTo(130, 256);
  ctx.lineTo(95, 256);
  ctx.closePath();
  ctx.fill();

  // Mullion grid
  ctx.strokeStyle = 'rgba(18, 32, 38, 0.72)';
  ctx.lineWidth = 3;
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
 * 第一教学楼正面红白艺术浮雕壁画纹理（实拍图左右两侧标志性红白剪纸风浮雕）
 */
export function makeArtReliefTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(192, 256);
  ctx.fillStyle = '#b42b23';
  ctx.fillRect(0, 0, 192, 256);
  ctx.strokeStyle = '#f8f5ef';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 180, 244);

  // Stylized white youth / stars / dove / floral relief motifs
  ctx.fillStyle = 'rgba(252, 248, 240, 0.9)';
  // Sunburst & stars
  ctx.beginPath();
  ctx.arc(96, 64, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(252, 248, 240, 0.85)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(96 + Math.cos(a) * 30, 64 + Math.sin(a) * 30);
    ctx.lineTo(96 + Math.cos(a) * 46, 64 + Math.sin(a) * 46);
    ctx.stroke();
  }
  // Flowing ribbon / stylized student silhouettes
  ctx.beginPath();
  ctx.moveTo(28, 222);
  ctx.quadraticCurveTo(96, 130, 164, 222);
  ctx.lineTo(148, 228);
  ctx.quadraticCurveTo(96, 160, 44, 228);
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
 * 中心升旗广场石板铺装纹理
 */
export function makePlazaPaverTexture(repeatX = 18, repeatY = 18): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#cfd4da';
  ctx.fillRect(0, 0, 256, 256);

  const step = 64;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const alt = ((x / step + y / step) % 2) === 0;
      ctx.fillStyle = alt ? '#d5d9df' : '#c9cfd6';
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  ctx.strokeStyle = 'rgba(100, 112, 126, 0.35)';
  ctx.lineWidth = 2;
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
 * 400米标准塑胶跑道 + 双色条纹足球场纹理（高度还原实拍图 bili_018s & huitu_3）
 */
export function makeStadiumFieldTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);
  // Green apron outside track
  ctx.fillStyle = '#33844e';
  ctx.fillRect(0, 0, 1024, 512);

  // Red synthetic running track (rounded stadium capsule)
  const padX = 24;
  const padY = 20;
  const outerW = 1024 - padX * 2;
  const outerH = 512 - padY * 2;
  const rOuter = outerH / 2;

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
  ctx.fillStyle = '#b93f2e';
  ctx.fill();

  // White lane lines
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 2;
  for (let lane = 0; lane < 7; lane++) {
    const inset = lane * 11;
    drawCapsule(padX + inset, padY + inset, outerW - inset * 2, outerH - inset * 2);
    ctx.stroke();
  }

  // Inner turf capsule
  const trackW = 78;
  drawCapsule(padX + trackW, padY + trackW, outerW - trackW * 2, outerH - trackW * 2);
  ctx.save();
  ctx.clip();

  // Two-tone mowed grass stripes (just like bili_018s!)
  const stripeW = 34;
  for (let x = 0; x < 1024; x += stripeW) {
    ctx.fillStyle = (Math.floor(x / stripeW) % 2 === 0) ? '#3c9b40' : '#4bae49';
    ctx.fillRect(x, 0, stripeW, 512);
  }
  ctx.restore();

  // Crisp white football pitch markings
  const fx = 218;
  const fy = 114;
  const fw = 588;
  const fh = 284;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  ctx.strokeRect(fx, fy, fw, fh);
  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(fx + fw / 2, fy);
  ctx.lineTo(fx + fw / 2, fy + fh);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(fx + fw / 2, fy + fh / 2, 46, 0, Math.PI * 2);
  ctx.stroke();
  // Penalty areas
  ctx.strokeRect(fx, fy + fh / 2 - 76, 84, 152);
  ctx.strokeRect(fx + fw - 84, fy + fh / 2 - 76, 84, 152);
  ctx.strokeRect(fx, fy + fh / 2 - 36, 30, 72);
  ctx.strokeRect(fx + fw - 30, fy + fh / 2 - 36, 30, 72);

  return finalizeTexture(canvas);
}

/**
 * 绿红塑胶篮球场纹理（还原 baike_2.jpg）
 */
export function makeBasketballCourtTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 320);
  // Red perimeter border
  ctx.fillStyle = '#c84b44';
  ctx.fillRect(0, 0, 512, 320);
  // Teal-green main court surface
  ctx.fillStyle = '#2d8a6e';
  ctx.fillRect(22, 22, 468, 276);

  // Red painted keys & center circle
  ctx.fillStyle = '#d15249';
  ctx.fillRect(22, 108, 92, 104);
  ctx.fillRect(398, 108, 92, 104);
  ctx.beginPath();
  ctx.arc(256, 160, 32, 0, Math.PI * 2);
  ctx.fill();

  // White court lines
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
  // 3-point arcs
  ctx.beginPath();
  ctx.arc(54, 160, 104, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(458, 160, 104, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  return finalizeTexture(canvas);
}

/**
 * 程序化云朵天空穹顶纹理（支持晴空 / 晚霞 / 星空三种天色）
 */
export function makeSkyTexture(mode: 'day' | 'sunset' | 'night'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(2048, 1024);
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);

  if (mode === 'day') {
    grad.addColorStop(0.0, '#1355a6');
    grad.addColorStop(0.32, '#2d82d6');
    grad.addColorStop(0.56, '#7dc0f0');
    grad.addColorStop(0.72, '#cce7fa');
    grad.addColorStop(1.0, '#dfeef7');
  } else if (mode === 'sunset') {
    grad.addColorStop(0.0, '#1b2852');
    grad.addColorStop(0.3, '#5c3b6d');
    grad.addColorStop(0.52, '#c75a52');
    grad.addColorStop(0.68, '#f59c42');
    grad.addColorStop(1.0, '#ffd285');
  } else {
    grad.addColorStop(0.0, '#050b1c');
    grad.addColorStop(0.45, '#0d1b38');
    grad.addColorStop(0.75, '#192b4c');
    grad.addColorStop(1.0, '#1e3050');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1024);

  if (mode === 'night') {
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 650; i++) {
      const sx = rand() * 2048;
      const sy = rand() * 540;
      const r = 0.7 + rand() * 1.4;
      ctx.fillStyle = `rgba(255, 250, 235, ${0.45 + rand() * 0.55})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(1520, 210, 34, 0, Math.PI * 2);
    ctx.fill();
  } else {
    let seed = mode === 'day' ? 42 : 99;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const cloudCount = 54;
    for (let i = 0; i < cloudCount; i++) {
      const cx = rand() * 2048;
      const cy = 185 + rand() * 350;
      const scaleX = 110 + rand() * 190;
      const scaleY = 34 + rand() * 54;
      for (let p = 0; p < 5; p++) {
        const basePx = cx + (p - 2) * scaleX * 0.25 + (rand() - 0.5) * 30;
        const py = cy + (rand() - 0.5) * scaleY * 0.65;
        const pr = scaleY * (0.75 + rand() * 0.65);
        // Draw seamlessly across 0/2048 horizontal wrap boundary so 360 sky dome has zero seam!
        for (const wrapOff of [-2048, 0, 2048]) {
          const px = basePx + wrapOff;
          if (px + pr * 1.5 < 0 || px - pr * 1.5 > 2048) continue;
          const rg = ctx.createRadialGradient(px, py - pr * 0.2, pr * 0.1, px, py, pr);
          if (mode === 'day') {
            rg.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
            rg.addColorStop(0.6, 'rgba(244, 250, 255, 0.54)');
            rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
          } else {
            rg.addColorStop(0, 'rgba(255, 215, 165, 0.78)');
            rg.addColorStop(0.55, 'rgba(235, 130, 95, 0.45)');
            rg.addColorStop(1, 'rgba(235, 120, 80, 0)');
          }
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.ellipse(px, py, pr * 1.45, pr * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  return finalizeTexture(canvas);
}

/**
 * 火箭弹轰炸后的焦黑爆坑贴图（高度还原参考视频 frame_09 & frame_15 墙面焦黑锯齿爆洞）
 */
export function makeBlastCraterTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Outer soot halo
  const soot = ctx.createRadialGradient(128, 128, 36, 128, 128, 124);
  soot.addColorStop(0, 'rgba(12, 10, 10, 0.96)');
  soot.addColorStop(0.56, 'rgba(28, 20, 16, 0.85)');
  soot.addColorStop(0.76, 'rgba(65, 36, 22, 0.48)');
  soot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = soot;
  ctx.fillRect(0, 0, 256, 256);

  // Jagged scorched brick rim + dark cavity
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

  // Subtle ember cracks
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
 * 柔和烟尘 / 爆炸火球粒子贴图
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
 * 蓝黄看台后墙三联展板纹理（含实拍“阳光体育 健康第一”）
 */
export function makeStadiumBannerTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 160);
  // Left sports panel
  const g1 = ctx.createLinearGradient(0, 0, 320, 160);
  g1.addColorStop(0, '#1e5aa8');
  g1.addColorStop(1, '#38bdf8');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 320, 160);

  // Center red-gold festival banner
  const g2 = ctx.createLinearGradient(320, 0, 704, 160);
  g2.addColorStop(0, '#b91c1c');
  g2.addColorStop(0.5, '#dc2626');
  g2.addColorStop(1, '#ea580c');
  ctx.fillStyle = g2;
  ctx.fillRect(320, 0, 384, 160);

  // Right sky-blue panel "阳光体育 健康第一"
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
