/*
 * Cover Studio templates (P2-T25). Each template renders a front cover as SVG so the preview is
 * instant, sharp at any size, and exportable to PNG for the book page. Fonts are web-safe families
 * (Georgia / system sans) so the exported image matches the preview.
 */
export interface CoverText { title: string; subtitle: string; author: string; blurb: string }
export interface CoverImage { src: string; focalX: number; focalY: number; zoom: number }
export interface Template {
  id: string; name: string;
  bg: [string, string]; ink: string; muted: string; accent: string;
  serif: boolean; align: 'center' | 'left'; overlay: string; imageMode: 'full' | 'top' | 'none';
}

export const TEMPLATES: Template[] = [
  { id: 'classic-serif', name: 'Classic', bg: ['#FBF6EA', '#F1E6CC'], ink: '#1F2937', muted: '#6B5B3A', accent: '#B08D3C', serif: true, align: 'center', overlay: 'rgba(251,246,234,.0)', imageMode: 'top' },
  { id: 'midnight', name: 'Midnight', bg: ['#0F172A', '#1E3A8A'], ink: '#FFFFFF', muted: '#C7D2FE', accent: '#60A5FA', serif: false, align: 'left', overlay: 'rgba(15,23,42,.55)', imageMode: 'full' },
  { id: 'sunrise', name: 'Sunrise', bg: ['#FDBA74', '#DB2777'], ink: '#FFFFFF', muted: '#FFE4E6', accent: '#FFF7ED', serif: true, align: 'center', overlay: 'rgba(219,39,119,.35)', imageMode: 'full' },
  { id: 'forest', name: 'Forest', bg: ['#34D399', '#047857'], ink: '#FFFFFF', muted: '#D1FAE5', accent: '#ECFDF5', serif: true, align: 'center', overlay: 'rgba(4,120,87,.45)', imageMode: 'full' },
  { id: 'photo', name: 'Photo', bg: ['#111827', '#111827'], ink: '#FFFFFF', muted: '#E5E7EB', accent: '#FBBF24', serif: false, align: 'left', overlay: 'rgba(0,0,0,.0)', imageMode: 'full' },
  { id: 'minimal', name: 'Minimal', bg: ['#FFFFFF', '#F3F4F6'], ink: '#111827', muted: '#6B7280', accent: '#3B5BDB', serif: false, align: 'left', overlay: 'rgba(255,255,255,0)', imageMode: 'top' },
];
export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Greedy word wrap by an approximate glyph width (good enough for layout; SVG has no auto-wrap). */
function wrap(text: string, size: number, maxWidth: number, maxLines: number): string[] {
  const avg = size * 0.52;
  const per = Math.max(4, Math.floor(maxWidth / avg));
  const lines: string[] = []; let cur = '';
  for (const w of text.trim().split(/\s+/).filter(Boolean)) {
    if ((cur + ' ' + w).trim().length > per && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { const kept = lines.slice(0, maxLines); kept[maxLines - 1] = kept[maxLines - 1].replace(/\s*\S*$/, '') + '…'; return kept; }
  return lines;
}

/** Front cover SVG at 2:3 (W × H user units). */
export function renderFront(t: Template, x: CoverText, img: CoverImage | null, W = 600, H = 900, seal: string | null = null): string {
  const font = t.serif ? "Georgia, 'Times New Roman', serif" : "'Segoe UI', Inter, Arial, sans-serif";
  const pad = W * 0.09;
  const anchor = t.align === 'center' ? 'middle' : 'start';
  const tx = t.align === 'center' ? W / 2 : pad;
  const titleSize = Math.round(W * (x.title.length > 40 ? 0.075 : x.title.length > 20 ? 0.09 : 0.11));
  const titleLines = wrap(x.title || 'Untitled', titleSize, W - pad * 2, 4);
  const subLines = x.subtitle ? wrap(x.subtitle, W * 0.038, W - pad * 2, 2) : [];
  const useImg = img && t.imageMode !== 'none';
  const imgH = t.imageMode === 'top' ? H * 0.5 : H;
  // Focal point keeps the important part visible when the image is cropped (objectBoundingBox math via preserveAspectRatio + viewBox shift)
  const zoom = img ? Math.max(1, img.zoom) : 1;
  const iw = W * zoom, ih = imgH * zoom;
  const ix = img ? -(iw - W) * img.focalX : 0, iy = img ? -(ih - imgH) * img.focalY : 0;
  const textTop = t.imageMode === 'top' && useImg ? H * 0.56 : t.align === 'center' ? H * 0.3 : H * 0.52;

  let y = textTop + titleSize;
  const title = titleLines.map((l, i) => `<text x="${tx}" y="${y + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="700" fill="${t.ink}" text-anchor="${anchor}" font-family="${font}">${esc(l)}</text>`).join('');
  y += titleLines.length * titleSize * 1.08 + W * 0.02;
  const rule = `<rect x="${t.align === 'center' ? W / 2 - W * 0.06 : pad}" y="${y - W * 0.015}" width="${W * 0.12}" height="${Math.max(2, W * 0.006)}" rx="2" fill="${t.accent}"/>`;
  y += W * 0.045;
  const sub = subLines.map((l, i) => `<text x="${tx}" y="${y + i * W * 0.05}" font-size="${W * 0.038}" fill="${t.muted}" text-anchor="${anchor}" font-family="${font}" font-style="${t.serif ? 'italic' : 'normal'}">${esc(l)}</text>`).join('');
  const author = `<text x="${tx}" y="${H - pad}" font-size="${W * 0.045}" font-weight="600" letter-spacing="${W * 0.004}" fill="${t.ink}" text-anchor="${anchor}" font-family="${font}">${esc((x.author || 'Author name').toUpperCase())}</text>`;
  const shade = useImg && t.imageMode === 'full' ? `<rect width="${W}" height="${H}" fill="url(#shade)"/>` : '';
  const frame = t.id === 'classic-serif' ? `<rect x="${W * 0.04}" y="${W * 0.04}" width="${W * 0.92}" height="${H - W * 0.08}" fill="none" stroke="${t.accent}" stroke-opacity=".6" stroke-width="${W * 0.004}"/>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg[0]}"/><stop offset="1" stop-color="${t.bg[1]}"/></linearGradient>
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></linearGradient>
<clipPath id="imgclip"><rect width="${W}" height="${imgH}"/></clipPath></defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
${useImg ? `<g clip-path="url(#imgclip)"><image href="${esc(img!.src)}" x="${ix}" y="${iy}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/><rect width="${W}" height="${imgH}" fill="${t.overlay}"/></g>` : ''}
${shade}${frame}${title}${subLines.length ? rule : ''}${sub}${author}${seal ? `<image href="${esc(seal)}" x="${W * 0.74}" y="${W * 0.05}" width="${W * 0.21}" height="${W * 0.21}"/>` : ''}
</svg>`;
}

/** Spine + back for the print-wrap preview (same palette, optional back cover image). */
export function renderBack(t: Template, x: CoverText, W = 600, H = 900, barcode: string | null = null, backImg?: CoverImage | null): string {
  const font = t.serif ? "Georgia, serif" : "'Segoe UI', Arial, sans-serif";
  const lines = wrap(x.blurb || 'Your back-cover blurb goes here: two or three sentences that make a reader want to open the book.', W * 0.036, W * 0.78, 14);
  const useBackImg = !!backImg;
  const zoom = backImg ? Math.max(1, backImg.zoom) : 1;
  const iw = W * zoom, ih = H * zoom;
  const ix = backImg ? -(iw - W) * backImg.focalX : 0;
  const iy = backImg ? -(ih - H) * backImg.focalY : 0;

  const txtFill = useBackImg ? '#FFFFFF' : t.ink;
  const txtShadow = useBackImg ? ' filter="drop-shadow(0 1px 2px rgba(0,0,0,0.85))"' : '';
  const txt = lines.map((l, i) => `<text x="${W * 0.11}" y="${H * 0.16 + i * W * 0.058}" font-size="${W * 0.036}" font-weight="500" fill="${txtFill}"${txtShadow} font-family="${font}">${esc(l)}</text>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><linearGradient id="b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.bg[0]}"/><stop offset="1" stop-color="${t.bg[1]}"/></linearGradient>
<clipPath id="backclip"><rect width="${W}" height="${H}"/></clipPath></defs>
<rect width="${W}" height="${H}" fill="url(#b)"/>
${useBackImg ? `<g clip-path="url(#backclip)"><image href="${esc(backImg!.src)}" x="${ix}" y="${iy}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/><rect width="${W}" height="${H}" fill="rgba(15,23,42,0.68)"/></g>` : ''}
${txt}
${barcode ? `<rect x="${W * 0.58}" y="${H * 0.8}" width="${W * 0.34}" height="${H * 0.13}" rx="4" fill="#fff"/><image href="${esc(barcode)}" x="${W * 0.6}" y="${H * 0.81}" width="${W * 0.3}" height="${H * 0.11}"/>` : `<rect x="${W * 0.6}" y="${H * 0.82}" width="${W * 0.3}" height="${H * 0.1}" fill="#fff" fill-opacity=".85"/><text x="${W * 0.75}" y="${H * 0.875}" font-size="${W * 0.022}" text-anchor="middle" fill="#6B7280" font-family="Arial">ISBN barcode appears here</text>`}</svg>`;
}

export const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Rasterise an SVG to a PNG data URL (for the book page / catalogue). */
export async function svgToPng(svg: string, w: number, h: number, quality = 0.92): Promise<string> {
  const img = new Image();
  img.decoding = 'async';
  await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('render')); img.src = svgUrl(svg); });
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(img, 0, 0, w, h);
  return c.toDataURL('image/jpeg', quality);
}

/** Downscale an uploaded image for the preview copy kept with the draft. */
export async function downscale(file: File, maxW = 1200): Promise<{ dataUrl: string; widthPx: number; heightPx: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('image')); img.src = url; });
    const s = Math.min(1, maxW / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return { dataUrl: c.toDataURL('image/jpeg', 0.85), widthPx: img.naturalWidth, heightPx: img.naturalHeight };
  } finally { URL.revokeObjectURL(url); }
}
