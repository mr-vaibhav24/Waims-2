'use client';

/*
 * Handwriting → text, on the device (nothing is uploaded).
 * 1. Browser's built-in Handwriting Recognition API when present (uses stroke data).
 * 2. Otherwise TrOCR-small-handwritten (MIT) via transformers.js (Apache-2.0), running in
 *    WebAssembly. The model (~60 MB) downloads once from Hugging Face and is cached by the browser.
 * English for now; Hindi needs a Devanagari model (planned on the worker).
 */
export type Pt = [number, number, number];
type Status = (s: 'loading' | 'ready') => void;

interface NativeRecognizer { startDrawing(h?: object): { addStroke(s: unknown): void; getPrediction(): Promise<{ text: string }[]> } }
type ImageToText = (img: unknown) => Promise<{ generated_text: string }[]>;
type Model = { pipe: ImageToText; fromCanvas: (c: HTMLCanvasElement) => unknown };

const natives = new Map<string, Promise<NativeRecognizer | null>>();
let model: Promise<Model> | null = null;

function getNative(lang = 'en'): Promise<NativeRecognizer | null> {
  let native = natives.get(lang);
  native ??= (async () => {
    const nav = navigator as unknown as { createHandwritingRecognizer?: (c: object) => Promise<NativeRecognizer>; queryHandwritingRecognizer?: (c: object) => Promise<unknown> };
    if (!nav.createHandwritingRecognizer || !nav.queryHandwritingRecognizer) return null;
    try { return (await nav.queryHandwritingRecognizer({ languages: [lang] })) ? await nav.createHandwritingRecognizer({ languages: [lang] }) : null; } catch { return null; }
  })();
  natives.set(lang, native);
  return native;
}

function getModel(onStatus?: Status): Promise<Model> {
  if (!model) {
    onStatus?.('loading');
    model = (async () => {
      // Self-hosted copy (scripts/copy-ort.mjs); webpackIgnore keeps it out of the app bundle
      const t = (await import(/* webpackIgnore: true */ '/ort/transformers.min.js' as string)) as typeof import('@huggingface/transformers');
      t.env.allowLocalModels = false;
      if (t.env.backends.onnx.wasm) t.env.backends.onnx.wasm.wasmPaths = '/ort/'; // self-hosted runtime
      const pipe = await t.pipeline('image-to-text', 'Xenova/trocr-small-handwritten', { dtype: 'q8' });
      // Pixels go straight from the canvas to the model (no data: URL fetch, so the CSP stays strict)
      return { pipe: pipe as unknown as ImageToText, fromCanvas: (c: HTMLCanvasElement) => t.RawImage.fromCanvas(c) };
    })();
    model.catch(() => { model = null; });
  }
  return model.then((m) => { onStatus?.('ready'); return m; });
}

/** Pre-load the model in the background (call when Pen mode opens). */
export function warmUp(onStatus?: Status) { void getNative().then((n) => { if (!n) void getModel(onStatus).catch(() => undefined); else onStatus?.('ready'); }); }

/** Renders strokes black-on-white, cropped with padding, at a height TrOCR likes. */
function toCanvas(paths: Path2D[], bbox: { x: number; y: number; w: number; h: number }): HTMLCanvasElement {
  const pad = 16, scale = Math.min(2, 96 / Math.max(bbox.h, 1));
  const c = document.createElement('canvas');
  c.width = Math.ceil((bbox.w + pad * 2) * scale); c.height = Math.ceil((bbox.h + pad * 2) * scale);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.setTransform(scale, 0, 0, scale, (pad - bbox.x) * scale, (pad - bbox.y) * scale);
  g.fillStyle = '#000';
  for (const p of paths) g.fill(p);
  return c;
}

/** True when this browser can read Hindi handwriting on the device (built-in recognizer). */
export async function canReadHindiOnDevice(): Promise<boolean> { return !!(await getNative('hi')); }

export async function recognize(strokes: Pt[][], paths: Path2D[], bbox: { x: number; y: number; w: number; h: number }, onStatus?: Status, lang: 'en' | 'hi' = 'en'): Promise<string> {
  const n = await getNative(lang);
  if (!n && lang === 'hi') return ''; // no on-device Hindi model: never guess
  if (n) {
    const d = n.startDrawing({ recognitionType: 'text' });
    const S = (window as unknown as { HandwritingStroke: new () => { addPoint(p: { x: number; y: number; t: number }): void } }).HandwritingStroke;
    for (const s of strokes) { const hs = new S(); s.forEach(([x, y], i) => hs.addPoint({ x, y, t: i * 8 })); d.addStroke(hs); }
    const [best] = await d.getPrediction();
    return (best?.text ?? '').trim();
  }
  const m = await getModel(onStatus);
  const [out] = await m.pipe(m.fromCanvas(toCanvas(paths, bbox)));
  // TrOCR tends to append a full stop to every line; drop a lone trailing one
  return (out?.generated_text ?? '').replace(/\s+/g, ' ').trim().replace(/\s*\.$/, '');
}
