// Rich filter engine for Kiddsup Camera & Media Studio:
// 20 built-in filters + 5 downloadable filter packs (22 extra filters = 42 total),
// live CSS filter matrix computation, preset JSON download, and full-res canvas export for photos & videos.

export type FilterCategory = 'All' | 'Portrait' | 'Film' | 'Mood' | 'Vibrant' | 'B&W' | 'Retro' | 'Downloaded';

export interface FilterAdjustments {
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
  saturation: number; // -100 to 100
  warmth: number; // 0 to 100 (sepia)
  fade: number; // 0 to 60
  blur: number; // 0 to 8
  hue: number; // -180 to 180
  vignette: number; // 0 to 100
}

export const DEFAULT_ADJUSTMENTS: FilterAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  fade: 0,
  blur: 0,
  hue: 0,
  vignette: 0,
};

export interface FilterPreset {
  id: string;
  name: string;
  category: Exclude<FilterCategory, 'All' | 'Downloaded'>;
  packId?: string;
  brightness?: number; // multiplier, default 1
  contrast?: number; // multiplier, default 1
  saturate?: number; // multiplier, default 1
  sepia?: number; // 0-1
  grayscale?: number; // 0-1
  hueRotate?: number; // deg
  invert?: number; // 0-1
  vignette?: number; // 0-100 default
  accent: string; // swatch color for card preview
}

export interface FilterPack {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  previewGradient: string;
  sizeLabel: string;
  filters: FilterPreset[];
}

export const BUILTIN_FILTERS: FilterPreset[] = [
  { id: 'original', name: 'Original', category: 'Portrait', accent: '#64748b' },
  { id: 'velvet', name: 'Velvet', category: 'Mood', contrast: 1.12, saturate: 1.24, hueRotate: -12, brightness: 0.96, vignette: 24, accent: '#a855f7' },
  { id: 'noir_luxe', name: 'Noir Luxe', category: 'B&W', grayscale: 1, contrast: 1.38, brightness: 0.92, vignette: 35, accent: '#18181b' },
  { id: 'rose_gold', name: 'Rose Gold', category: 'Portrait', brightness: 1.06, saturate: 1.18, sepia: 0.22, hueRotate: -18, accent: '#f472b6' },
  { id: 'tokyo_dusk', name: 'Tokyo Dusk', category: 'Mood', contrast: 1.16, saturate: 1.32, hueRotate: -26, brightness: 0.93, vignette: 22, accent: '#c026d3' },
  { id: 'golden_hour', name: 'Golden Hour', category: 'Portrait', brightness: 1.08, contrast: 1.08, saturate: 1.26, sepia: 0.28, accent: '#f59e0b' },
  { id: 'kodak_98', name: 'Kodak 98', category: 'Film', contrast: 0.96, saturate: 1.14, sepia: 0.25, brightness: 1.05, vignette: 18, accent: '#d97706' },
  { id: 'polaroid', name: 'Polaroid', category: 'Retro', brightness: 1.1, contrast: 0.92, saturate: 0.88, sepia: 0.18, accent: '#e879f9' },
  { id: 'cyber_plum', name: 'Cyber Plum', category: 'Vibrant', contrast: 1.24, saturate: 1.52, hueRotate: -32, brightness: 0.98, accent: '#9333ea' },
  { id: 'cinema', name: 'Cinema', category: 'Film', contrast: 1.22, saturate: 0.92, brightness: 0.94, sepia: 0.14, vignette: 30, accent: '#475569' },
  { id: 'soft_matte', name: 'Soft Matte', category: 'Portrait', contrast: 0.86, brightness: 1.08, saturate: 0.9, sepia: 0.08, accent: '#c4b5fd' },
  { id: 'espresso', name: 'Espresso', category: 'Retro', sepia: 0.56, contrast: 1.14, brightness: 0.9, saturate: 0.95, vignette: 28, accent: '#78350f' },
  { id: 'mono_crisp', name: 'Mono Crisp', category: 'B&W', grayscale: 1, contrast: 1.22, brightness: 1.04, accent: '#334155' },
  { id: 'silver_screen', name: 'Silver', category: 'B&W', grayscale: 1, contrast: 0.94, brightness: 1.1, vignette: 18, accent: '#94a3b8' },
  { id: 'peachy', name: 'Peachy', category: 'Portrait', brightness: 1.09, saturate: 1.2, sepia: 0.16, hueRotate: -10, accent: '#fb7185' },
  { id: 'midnight', name: 'Midnight', category: 'Mood', brightness: 0.84, contrast: 1.22, saturate: 0.86, hueRotate: 14, vignette: 40, accent: '#312e81' },
  { id: 'bloom', name: 'Bloom', category: 'Vibrant', brightness: 1.14, contrast: 1.02, saturate: 1.36, accent: '#f9a8d4' },
  { id: 'vintage_wash', name: 'Vintage Wash', category: 'Retro', sepia: 0.34, contrast: 0.88, brightness: 1.06, saturate: 0.78, accent: '#a78bfa' },
  { id: 'ultraviolet', name: 'Ultraviolet', category: 'Vibrant', contrast: 1.2, saturate: 1.44, hueRotate: -44, brightness: 0.95, accent: '#7e22ce' },
  { id: 'neon_fade', name: 'Neon Fade', category: 'Vibrant', contrast: 1.08, saturate: 1.62, brightness: 1.04, hueRotate: 18, accent: '#ec4899' },
];

export const DOWNLOADABLE_FILTER_PACKS: FilterPack[] = [
  {
    id: 'pack_amethyst',
    name: 'Amethyst Night',
    tagline: 'Deep obsidian blacks, violet shadows & soft orchid glow.',
    badge: '5 filters',
    sizeLabel: '18 KB',
    previewGradient: 'linear-gradient(135deg, #09060f 0%, #6b21a8 52%, #ec4899 100%)',
    filters: [
      { id: 'amethyst', name: 'Amethyst', packId: 'pack_amethyst', category: 'Mood', contrast: 1.18, saturate: 1.3, hueRotate: -36, brightness: 0.9, vignette: 32, accent: '#9333ea' },
      { id: 'darkroom', name: 'Darkroom', packId: 'pack_amethyst', category: 'Mood', contrast: 1.34, brightness: 0.84, saturate: 0.72, vignette: 42, accent: '#1e1b4b' },
      { id: 'orchid_glow', name: 'Orchid Glow', packId: 'pack_amethyst', category: 'Vibrant', brightness: 1.08, saturate: 1.42, hueRotate: -22, sepia: 0.1, accent: '#d946ef' },
      { id: 'velvet_haze', name: 'Velvet Haze', packId: 'pack_amethyst', category: 'Film', contrast: 0.9, brightness: 1.04, saturate: 1.15, hueRotate: -16, sepia: 0.12, accent: '#a855f7' },
      { id: 'obsidian', name: 'Obsidian', packId: 'pack_amethyst', category: 'B&W', grayscale: 0.88, contrast: 1.42, brightness: 0.88, vignette: 38, accent: '#09090b' },
    ],
  },
  {
    id: 'pack_analog',
    name: 'Analog Film Lab',
    tagline: 'Classic 35mm emulsion tones inspired by golden-era film stock.',
    badge: '5 filters',
    sizeLabel: '21 KB',
    previewGradient: 'linear-gradient(135deg, #78350f 0%, #db2777 55%, #fbbf24 100%)',
    filters: [
      { id: 'portra_400', name: 'Portra 400', packId: 'pack_analog', category: 'Film', brightness: 1.07, contrast: 0.96, saturate: 1.08, sepia: 0.16, accent: '#f59e0b' },
      { id: 'superia', name: 'Superia', packId: 'pack_analog', category: 'Film', contrast: 1.1, saturate: 1.28, hueRotate: 8, brightness: 1.01, accent: '#10b981' },
      { id: 'cinestill_800', name: 'Cine 800T', packId: 'pack_analog', category: 'Film', contrast: 1.2, saturate: 1.26, hueRotate: 168, brightness: 0.94, vignette: 24, accent: '#06b6d4' },
      { id: 'ilford_hp5', name: 'HP5 400', packId: 'pack_analog', category: 'B&W', grayscale: 1, contrast: 1.18, brightness: 0.98, vignette: 22, accent: '#52525b' },
      { id: 'warm_ektar', name: 'Warm Ektar', packId: 'pack_analog', category: 'Film', contrast: 1.18, saturate: 1.44, sepia: 0.2, accent: '#ea580c' },
    ],
  },
  {
    id: 'pack_editorial_pink',
    name: 'Editorial Pink',
    tagline: 'Dreamy blush, cherry mist & satin rose studio color grades.',
    badge: '4 filters',
    sizeLabel: '16 KB',
    previewGradient: 'linear-gradient(135deg, #be185d 0%, #f472b6 55%, #fae8ff 100%)',
    filters: [
      { id: 'bubblegum', name: 'Bubblegum', packId: 'pack_editorial_pink', category: 'Vibrant', brightness: 1.08, saturate: 1.45, hueRotate: -24, accent: '#ec4899' },
      { id: 'cherry_mist', name: 'Cherry Mist', packId: 'pack_editorial_pink', category: 'Portrait', brightness: 1.05, contrast: 1.08, sepia: 0.2, hueRotate: -30, accent: '#e11d48' },
      { id: 'blush_matte', name: 'Blush Matte', packId: 'pack_editorial_pink', category: 'Portrait', brightness: 1.12, contrast: 0.88, saturate: 1.05, sepia: 0.14, accent: '#f9a8d4' },
      { id: 'satin_rose', name: 'Satin Rose', packId: 'pack_editorial_pink', category: 'Mood', brightness: 0.98, contrast: 1.14, saturate: 1.18, hueRotate: -18, sepia: 0.18, vignette: 20, accent: '#be185d' },
    ],
  },
  {
    id: 'pack_street_noir',
    name: 'Street Noir',
    tagline: 'High-contrast urban shadows & crisp monochrome grit.',
    badge: '4 filters',
    sizeLabel: '14 KB',
    previewGradient: 'linear-gradient(135deg, #020617 0%, #334155 55%, #a1a1aa 100%)',
    filters: [
      { id: 'rainy_alley', name: 'Rainy Alley', packId: 'pack_street_noir', category: 'Mood', contrast: 1.28, saturate: 0.62, brightness: 0.9, vignette: 32, accent: '#475569' },
      { id: 'asphalt', name: 'Asphalt', packId: 'pack_street_noir', category: 'B&W', grayscale: 1, contrast: 1.32, brightness: 0.94, vignette: 26, accent: '#27272a' },
      { id: 'graphite', name: 'Graphite', packId: 'pack_street_noir', category: 'B&W', grayscale: 0.92, contrast: 1.12, brightness: 1.02, accent: '#71717a' },
      { id: 'shadow_play', name: 'Shadow Play', packId: 'pack_street_noir', category: 'Mood', contrast: 1.44, brightness: 0.86, saturate: 0.8, vignette: 45, accent: '#0f172a' },
    ],
  },
  {
    id: 'pack_summer',
    name: 'Summer Breeze',
    tagline: 'Warm coastal light, sun-bleached pastels & bright skies.',
    badge: '4 filters',
    sizeLabel: '17 KB',
    previewGradient: 'linear-gradient(135deg, #fb7185 0%, #f59e0b 52%, #38bdf8 100%)',
    filters: [
      { id: 'malibu', name: 'Malibu', packId: 'pack_summer', category: 'Vibrant', brightness: 1.1, contrast: 1.04, saturate: 1.32, hueRotate: -6, accent: '#fb923c' },
      { id: 'lemonade', name: 'Lemonade', packId: 'pack_summer', category: 'Retro', brightness: 1.12, saturate: 1.12, sepia: 0.24, contrast: 0.94, accent: '#facc15' },
      { id: 'coral_cove', name: 'Coral Cove', packId: 'pack_summer', category: 'Portrait', brightness: 1.06, saturate: 1.28, hueRotate: -14, sepia: 0.14, accent: '#f43f5e' },
      { id: 'sunburst', name: 'Sunburst', packId: 'pack_summer', category: 'Vibrant', brightness: 1.14, contrast: 1.12, saturate: 1.38, sepia: 0.18, accent: '#f59e0b' },
    ],
  },
];

const PACKS_STORAGE_KEY = 'kiddsup-downloaded-filter-packs';

export function getDownloadedPackIds(): string[] {
  try {
    const raw = localStorage.getItem(PACKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveDownloadedPackIds(ids: string[]): void {
  try {
    localStorage.setItem(PACKS_STORAGE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore storage quota errors
  }
}

export function getAvailableFilters(downloadedPackIds: string[]): FilterPreset[] {
  const downloaded = DOWNLOADABLE_FILTER_PACKS.filter((p) =>
    downloadedPackIds.includes(p.id),
  ).flatMap((p) => p.filters);
  return [...BUILTIN_FILTERS, ...downloaded];
}

export function buildFilterCss(
  preset: FilterPreset,
  adj: FilterAdjustments,
  intensity = 100,
): string {
  const w = Math.max(0, Math.min(1, intensity / 100));
  const lerp = (base: number, target = base) => base + (target - base) * w;

  const baseBrightness = lerp(1, preset.brightness ?? 1);
  const baseContrast = lerp(1, preset.contrast ?? 1);
  const baseSaturate = lerp(1, preset.saturate ?? 1);
  const baseSepia = lerp(0, preset.sepia ?? 0);
  const baseGray = lerp(0, preset.grayscale ?? 0);
  const baseHue = lerp(0, preset.hueRotate ?? 0);
  const baseInvert = lerp(0, preset.invert ?? 0);

  const fadeLift = adj.fade / 100;
  const brightness = Math.max(0.2, Math.min(2.2, baseBrightness + adj.brightness / 100 + fadeLift * 0.14));
  const contrast = Math.max(0.3, Math.min(2.4, baseContrast + adj.contrast / 100 - fadeLift * 0.28));
  const saturate = Math.max(0, Math.min(2.6, baseSaturate + adj.saturation / 100 - fadeLift * 0.12));
  const sepia = Math.max(0, Math.min(1, baseSepia + adj.warmth / 100));
  const hue = baseHue + adj.hue;

  const parts: string[] = [];
  if (Math.abs(brightness - 1) > 0.005) parts.push(`brightness(${brightness.toFixed(3)})`);
  if (Math.abs(contrast - 1) > 0.005) parts.push(`contrast(${contrast.toFixed(3)})`);
  if (Math.abs(saturate - 1) > 0.005) parts.push(`saturate(${saturate.toFixed(3)})`);
  if (sepia > 0.005) parts.push(`sepia(${sepia.toFixed(3)})`);
  if (baseGray > 0.005) parts.push(`grayscale(${baseGray.toFixed(3)})`);
  if (Math.abs(hue) > 0.5) parts.push(`hue-rotate(${Math.round(hue)}deg)`);
  if (baseInvert > 0.005) parts.push(`invert(${baseInvert.toFixed(3)})`);
  if (adj.blur > 0.05) parts.push(`blur(${adj.blur.toFixed(1)}px)`);

  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function computeVignetteStrength(preset: FilterPreset, adj: FilterAdjustments, intensity = 100): number {
  const presetVig = ((preset.vignette ?? 0) * Math.max(0, Math.min(1, intensity / 100)));
  return Math.min(100, Math.max(0, presetVig + adj.vignette));
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadFilterPackPresetFile(pack: FilterPack): void {
  const payload = {
    app: 'Kiddsup',
    packId: pack.id,
    name: pack.name,
    tagline: pack.tagline,
    exportedAt: new Date().toISOString(),
    filters: pack.filters,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerFileDownload(blob, `kiddsup-${pack.id}-filters.json`);
}

export type AspectPreset = 'original' | '1:1' | '4:5' | '9:16' | '16:9';
export type TextOverlayStyle = 'classic' | 'bold' | 'neon' | 'mono';
export type TextOverlayPos = 'top' | 'center' | 'bottom';

export interface RenderEditOptions {
  filterCss: string;
  vignette: number;
  rotateDeg: number; // 0, 90, 180, 270
  flipX: boolean;
  aspect: AspectPreset;
  textOverlay: string;
  textColor: string;
  textStyle: TextOverlayStyle;
  textPos: TextOverlayPos;
  stickers: string[];
}

function getAspectRatioValue(aspect: AspectPreset, naturalW: number, naturalH: number): number {
  if (aspect === '1:1') return 1;
  if (aspect === '4:5') return 4 / 5;
  if (aspect === '9:16') return 9 / 16;
  if (aspect === '16:9') return 16 / 9;
  return naturalW / Math.max(1, naturalH);
}

function drawOverlaysAndVignette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: RenderEditOptions,
) {
  if (options.vignette > 2) {
    const grad = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.25,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.72,
    );
    const alpha = Math.min(0.85, (options.vignette / 100) * 0.85);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(6,2,14,${alpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  if (options.stickers.length > 0) {
    const stickerSize = Math.max(32, Math.round(Math.min(w, h) * 0.085));
    ctx.font = `${stickerSize}px sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    const pad = Math.round(w * 0.04);
    ctx.fillText(options.stickers.join(' '), w - pad, pad);
  }

  if (options.textOverlay.trim()) {
    const fontSize = Math.max(22, Math.round(Math.min(w, h) * 0.064));
    let fontDecl = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    if (options.textStyle === 'bold') fontDecl = `800 ${Math.round(fontSize * 1.1)}px "Bricolage Grotesque", system-ui, sans-serif`;
    if (options.textStyle === 'mono') fontDecl = `600 ${Math.round(fontSize * 0.88)}px "JetBrains Mono", monospace`;
    ctx.font = fontDecl;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxTextWidth = w * 0.84;
    const lines = wrapText(ctx, options.textOverlay.trim(), maxTextWidth);
    const lineHeight = fontSize * 1.24;
    const totalHeight = lines.length * lineHeight;

    let centerY = h / 2;
    if (options.textPos === 'top') centerY = Math.max(totalHeight * 0.6 + 24, h * 0.16);
    if (options.textPos === 'bottom') centerY = Math.min(h - totalHeight * 0.6 - 24, h * 0.84);

    if (options.textStyle === 'neon') {
      ctx.shadowColor = '#e879f9';
      ctx.shadowBlur = Math.round(fontSize * 0.45);
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = Math.round(fontSize * 0.25);
      ctx.shadowOffsetY = 2;
    }

    lines.forEach((line, idx) => {
      const y = centerY - totalHeight / 2 + idx * lineHeight + lineHeight / 2;
      if (options.textStyle === 'classic') {
        const metrics = ctx.measureText(line);
        const padX = fontSize * 0.36;
        const padY = fontSize * 0.16;
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.fillStyle = 'rgba(9, 6, 15, 0.58)';
        roundRect(ctx, w / 2 - metrics.width / 2 - padX, y - fontSize / 2 - padY, metrics.width + padX * 2, fontSize + padY * 2, fontSize * 0.26);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = options.textColor || '#ffffff';
      ctx.fillText(line, w / 2, y);
    });
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function renderEditedImageBlob(
  imageUrl: string,
  options: RenderEditOptions,
  outputType: 'image/png' | 'image/jpeg' = 'image/jpeg',
): Promise<Blob> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load image for export'));
    img.src = imageUrl;
  });

  const rotated = options.rotateDeg % 180 !== 0;
  const effW = rotated ? img.naturalHeight : img.naturalWidth;
  const effH = rotated ? img.naturalWidth : img.naturalHeight;

  const targetRatio = getAspectRatioValue(options.aspect, effW, effH);
  const srcRatio = effW / Math.max(1, effH);

  let drawW = effW;
  let drawH = effH;
  if (options.aspect !== 'original') {
    if (srcRatio > targetRatio) {
      drawW = effH * targetRatio;
    } else {
      drawH = effW / targetRatio;
    }
  }

  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(drawW, drawH));
  const outW = Math.max(2, Math.round(drawW * scale));
  const outH = Math.max(2, Math.round(drawH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.save();
  ctx.filter = options.filterCss && options.filterCss !== 'none' ? options.filterCss : 'none';
  ctx.translate(outW / 2, outH / 2);
  if (options.flipX) ctx.scale(-1, 1);
  if (options.rotateDeg) ctx.rotate((options.rotateDeg * Math.PI) / 180);

  const imgScale = Math.max(outW / effW, outH / effH);
  const rw = img.naturalWidth * imgScale;
  const rh = img.naturalHeight * imgScale;
  ctx.drawImage(img, -rw / 2, -rh / 2, rw, rh);
  ctx.restore();

  drawOverlaysAndVignette(ctx, outW, outH, options);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Export failed'))),
      outputType,
      0.92,
    );
  });
}

export async function renderEditedVideoBlob(
  videoUrl: string,
  options: RenderEditOptions,
  onProgress?: (pct: number) => void,
): Promise<{ blob: Blob; ext: string }> {
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.src = videoUrl;
  video.playsInline = true;
  video.muted = false;
  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error('Video could not be loaded for export'));
  });

  const rotated = options.rotateDeg % 180 !== 0;
  const effW = rotated ? video.videoHeight : video.videoWidth;
  const effH = rotated ? video.videoWidth : video.videoHeight;
  const targetRatio = getAspectRatioValue(options.aspect, effW, effH);

  let outW = effW;
  let outH = effH;
  if (options.aspect !== 'original') {
    if (effW / Math.max(1, effH) > targetRatio) outW = effH * targetRatio;
    else outH = effW / targetRatio;
  }
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(outW, outH));
  outW = Math.max(2, Math.round((outW * scale) / 2) * 2);
  outH = Math.max(2, Math.round((outH * scale) / 2) * 2);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    throw new Error('Filtered video export not supported in this browser');
  }

  const stream = canvas.captureStream(30);
  // Try keeping original audio track when available
  try {
    const vidWithCapture = video as HTMLVideoElement & { captureStream?: () => MediaStream };
    if (typeof vidWithCapture.captureStream === 'function') {
      const audioTracks = vidWithCapture.captureStream().getAudioTracks();
      audioTracks.forEach((t) => stream.addTrack(t));
    }
  } catch {
    // ignore audio capture failures
  }

  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_600_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
    recorder.onerror = () => reject(new Error('Recorder failed'));
  });

  const maxDuration = Math.min(video.duration || 10, 25);
  let rafId = 0;

  const drawFrame = () => {
    ctx.save();
    ctx.filter = options.filterCss && options.filterCss !== 'none' ? options.filterCss : 'none';
    ctx.translate(outW / 2, outH / 2);
    if (options.flipX) ctx.scale(-1, 1);
    if (options.rotateDeg) ctx.rotate((options.rotateDeg * Math.PI) / 180);
    const imgScale = Math.max(outW / effW, outH / effH);
    const rw = video.videoWidth * imgScale;
    const rh = video.videoHeight * imgScale;
    ctx.drawImage(video, -rw / 2, -rh / 2, rw, rh);
    ctx.restore();
    drawOverlaysAndVignette(ctx, outW, outH, options);

    const pct = Math.min(100, Math.round((video.currentTime / Math.max(0.1, maxDuration)) * 100));
    onProgress?.(pct);

    if (!video.ended && video.currentTime < maxDuration) {
      rafId = requestAnimationFrame(drawFrame);
    } else if (recorder.state === 'recording') {
      recorder.stop();
    }
  };

  video.currentTime = 0;
  recorder.start(100);
  await video.play();
  drawFrame();

  const blob = await done;
  cancelAnimationFrame(rafId);
  video.pause();
  onProgress?.(100);
  return { blob, ext: 'webm' };
}
