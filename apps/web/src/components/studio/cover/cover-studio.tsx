'use client';
import { Dropdown } from '@waims/ui';

import * as React from 'react';
import Link from 'next/link';
import type { CoverAssetRecord, CoverDesignRecord, CoverLayer, PaperStock } from '@waims/types';
import { AlertTriangle, ArrowLeft, Box, CheckCircle2, Copy, Crosshair, Download, FileImage, ImageUp, Layers, Loader2, Printer, Ruler, Trash2, Type } from 'lucide-react';
import { pullDraft, pushDraft, type SyncDraft } from '../draft-sync';
import { draftStore } from '../book-editor';
import { activateDesignAction, coverExtrasAction, createDesignAction, deleteDesignAction, duplicateDesignAction, loadCoversAction, printPdfAction, updateDesignAction, uploadCoverImageAction } from '../../../app/studio/books/[id]/cover/actions';
import { downscale, renderBack, renderFront, svgToPng, svgUrl, TEMPLATES, templateById, type CoverImage, type CoverText } from './templates';

/*
 * P2-T25 Cover Studio. Left: Design · Text · Image · Print tabs. Right: Front / 3D / Print wrap
 * preview. Autosaves the design (template, text, focal point, print settings) to the cover store;
 * "Use as book cover" sets the cover shown on the book page.
 */
type Tab = 'design' | 'text' | 'image' | 'print';
type View = 'front' | '3d' | 'wrap';
const TRIMS = [
  { id: '5x8', label: '5 × 8 in', w: 127, h: 203.2 }, { id: '5.5x8.5', label: '5.5 × 8.5 in', w: 139.7, h: 215.9 },
  { id: '6x9', label: '6 × 9 in (most common)', w: 152.4, h: 228.6 }, { id: 'a5', label: 'A5 (148 × 210 mm)', w: 148, h: 210 },
];
const PAPER: { id: PaperStock; label: string }[] = [
  { id: 'cream_80gsm', label: 'Cream 80 gsm (novels)' }, { id: 'white_80gsm', label: 'White 80 gsm' },
  { id: 'matte_100gsm', label: 'Matte 100 gsm' }, { id: 'coated_130gsm', label: 'Coated 130 gsm (photo books)' },
];
const layerText = (d: CoverDesignRecord | null, kind: CoverLayer['kind']) => d?.layers.find((l) => l.kind === kind)?.text;

export function CoverStudio({ bookId, authorName }: { bookId: string; authorName: string }) {
  const [draft, setDraft] = React.useState<SyncDraft | null>(null);
  const [designs, setDesigns] = React.useState<CoverDesignRecord[]>([]);
  const [assets, setAssets] = React.useState<CoverAssetRecord[]>([]);
  const [d, setD] = React.useState<CoverDesignRecord | null>(null);
  const [text, setText] = React.useState<CoverText>({ title: '', subtitle: '', author: authorName, blurb: '' });
  const [img, setImg] = React.useState<CoverImage | null>(null);
  const [tab, setTab] = React.useState<Tab>('design');
  const [view, setView] = React.useState<View>('front');
  const [save, setSave] = React.useState<'idle' | 'saving' | 'saved'>('idle');
  const [msg, setMsg] = React.useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [extras, setExtras] = React.useState<{ seal: string | null; barcode: string | null; isbn: string | null }>({ seal: null, barcode: null, isbn: null });
  const [showSeal, setShowSeal] = React.useState(false);
  const sealRef = React.useRef(false); sealRef.current = showSeal;

  const flash = (tone: 'ok' | 'danger', t: string) => { setMsg({ tone, text: t }); window.setTimeout(() => setMsg(null), 3500); };
  const layersFor = React.useCallback((x: CoverText, i: CoverImage | null, assetId?: string): CoverLayer[] => {
    const L = (kind: CoverLayer['kind'], surface: CoverLayer['surface'], extra: Partial<CoverLayer> = {}) => ({ id: kind, kind, surface, xMm: 0, yMm: 0, zoom: 1, rotationDeg: 0, brightness: 1, contrast: 1, ...extra }) as CoverLayer;
    const out = [L('title', 'front', { text: x.title }), L('subtitle', 'front', { text: x.subtitle }), L('author', 'front', { text: x.author }), L('back_blurb', 'back', { text: x.blurb })];
    if (i) out.unshift(L('background_image', 'front', { assetId, zoom: i.zoom }));
    if (sealRef.current) out.push(L('acceptance_seal', 'front'));
    return out;
  }, []);

  // Load the draft (text + preview image) and the cover designs; create the first design if none.
  React.useEffect(() => {
    let live = true;
    (async () => {
      const dr = await pullDraft(bookId);
      const meta = (dr?.meta ?? {}) as Record<string, unknown>;
      const ws = await loadCoversAction(bookId);
      void coverExtrasAction(bookId).then((x) => live && setExtras(x));
      if (!live) return;
      setDraft(dr);
      let list = ws?.designs ?? [];
      const baseText: CoverText = { title: dr?.title || 'Untitled', subtitle: String(meta.subtitle ?? ''), author: authorName, blurb: String(meta.description ?? '') };
      if (list.length === 0) {
        const created = await createDesignAction(bookId, 'Cover 1', 'classic-serif', layersFor(baseText, null));
        list = created ? [created] : [];
      }
      const active = list.find((x) => x.isActive) ?? list[0] ?? null;
      setDesigns(list); setAssets(ws?.assets ?? []); setD(active);
      setText({ title: layerText(active, 'title') ?? baseText.title, subtitle: layerText(active, 'subtitle') ?? baseText.subtitle, author: layerText(active, 'author') ?? baseText.author, blurb: layerText(active, 'back_blurb') ?? baseText.blurb });
      const src = typeof meta.coverImage === 'string' ? meta.coverImage : null;
      const bgLayer = active?.layers.find((l) => l.kind === 'background_image');
      setShowSeal(!!active?.layers.some((l) => l.kind === 'acceptance_seal'));
      setImg(src && bgLayer ? { src, focalX: active!.focalPoint.x, focalY: active!.focalPoint.y, zoom: bgLayer.zoom } : null);
      setLoading(false);
    })();
    return () => { live = false; };
  }, [bookId, authorName, layersFor]);

  // Debounced autosave of the design.
  const timer = React.useRef<number | undefined>(undefined);
  const persist = React.useCallback((next: Partial<CoverDesignRecord> & { layers?: CoverLayer[] }) => {
    if (!d) return;
    setSave('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const r = await updateDesignAction(bookId, d.id, {
        templateId: next.templateId, focalPoint: next.focalPoint, layers: next.layers,
        trimWidthMm: next.geometry?.trimWidthMm, trimHeightMm: next.geometry?.trimHeightMm, pageCount: next.pageCount, paperStock: next.paperStock, bindingType: next.bindingType,
      });
      if (r) { setD(r); setDesigns((ds) => ds.map((x) => (x.id === r.id ? r : x))); setSave('saved'); } else { setSave('idle'); flash('danger', 'Could not save the design.'); }
    }, 700);
  }, [bookId, d]);

  const assetId = d?.layers.find((l) => l.kind === 'background_image')?.assetId;
  const t = templateById(d?.templateId ?? 'classic-serif');
  const seal = showSeal ? extras.seal : null;
  const front = React.useMemo(() => renderFront(t, text, img, 600, 900, seal), [t, text, img, seal]);
  const back = React.useMemo(() => renderBack(t, text, 600, 900, extras.barcode), [t, text, extras.barcode]);
  const asset = assets.find((a) => a.id === assetId);

  const setTextField = (k: keyof CoverText, v: string) => { const nx = { ...text, [k]: v }; setText(nx); persist({ layers: layersFor(nx, img, assetId) }); };
  const setTemplate = (id: string) => { if (!d) return; setD({ ...d, templateId: id }); persist({ templateId: id }); };
  const setFocal = (x: number, y: number) => { if (!img || !d) return; const ni = { ...img, focalX: x, focalY: y }; setImg(ni); persist({ focalPoint: { x, y } }); };
  const setZoom = (z: number) => { if (!img) return; const ni = { ...img, zoom: z }; setImg(ni); persist({ layers: layersFor(text, ni, assetId) }); };
  const saveDraftMeta = (patch: Record<string, unknown>) => {
    if (!draft) return;
    const next = { ...draft, meta: { ...(draft.meta ?? {}), ...patch }, updatedAt: new Date().toISOString(), dirty: true } as SyncDraft;
    setDraft(next); if (draftStore.save(next)) void pushDraft(next);
  };

  const onImage = async (f: File | undefined) => {
    if (!f || !d) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { flash('danger', 'Use a JPG, PNG or WebP image.'); return; }
    if (f.size > 20 * 1024 * 1024) { flash('danger', 'The image must be smaller than 20 MB.'); return; }
    setBusy('image');
    try {
      const small = await downscale(f);
      const b64 = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] ?? ''); r.readAsDataURL(f); });
      const g = d.geometry;
      const up = await uploadCoverImageAction(bookId, f.name, b64, small.widthPx, small.heightPx, g.trimWidthMm + g.bleedMm * 2, g.trimHeightMm + g.bleedMm * 2);
      if (!up.ok) { flash('danger', up.error); return; }
      setAssets((a) => [...a, up.asset]);
      const ni: CoverImage = { src: small.dataUrl, focalX: 0.5, focalY: 0.5, zoom: 1 };
      setImg(ni); saveDraftMeta({ coverImage: small.dataUrl });
      if (t.imageMode === 'none') setTemplate('photo');
      persist({ focalPoint: { x: 0.5, y: 0.5 }, layers: layersFor(text, ni, up.asset.id) });
      flash(up.asset.meetsPrintDpi ? 'ok' : 'danger', up.asset.meetsPrintDpi ? `Image added · ${up.asset.effectiveDpi} DPI, sharp in print.` : `Image added, but only ${up.asset.effectiveDpi} DPI: it may look blurry in print (300 needed).`);
    } catch { flash('danger', 'This image could not be read.'); } finally { setBusy(''); }
  };
  const removeImage = () => { setImg(null); saveDraftMeta({ coverImage: undefined }); persist({ layers: layersFor(text, null) }); };

  const useAsCover = async () => {
    if (!d) return;
    setBusy('use');
    try {
      const png = await svgToPng(front, 1200, 1800, 0.9);
      saveDraftMeta({ cover: png });
      await activateDesignAction(bookId, d.id);
      setDesigns((ds) => ds.map((x) => ({ ...x, isActive: x.id === d.id })));
      flash('ok', 'This is now your book cover.');
    } catch { flash('danger', 'Could not create the cover image.'); } finally { setBusy(''); }
  };
  const downloadPdf = async () => {
    if (!d) return;
    setBusy('pdf');
    const r = await printPdfAction(bookId, d.id);
    setBusy('');
    if (!r) { flash('danger', 'Could not create the print file.'); return; }
    const a = document.createElement('a'); a.href = `data:application/pdf;base64,${r.pdfBase64}`; a.download = `${(text.title || 'cover').replace(/[^\w-]+/g, '-')}-print-wrap.pdf`; a.click();
  };
  const switchDesign = (x: CoverDesignRecord) => {
    setD(x);
    setText({ title: layerText(x, 'title') ?? text.title, subtitle: layerText(x, 'subtitle') ?? '', author: layerText(x, 'author') ?? authorName, blurb: layerText(x, 'back_blurb') ?? '' });
    const bg = x.layers.find((l) => l.kind === 'background_image');
    const src = typeof draft?.meta?.coverImage === 'string' ? (draft.meta.coverImage as string) : null;
    setImg(bg && src ? { src, focalX: x.focalPoint.x, focalY: x.focalPoint.y, zoom: bg.zoom } : null);
  };

  if (loading || !d) return <div className="p-card solid flex items-center gap-2 text-[13px] text-ink-2"><Loader2 size={15} className="animate-spin" aria-hidden="true" />Opening Cover Studio…</div>;
  const g = d.geometry;

  return (
    <div className="mx-auto grid w-full max-w-[1200px] gap-4">
      <div className="p-page-title !m-0 !max-w-none">
        <Link href={`/studio/books/${bookId}`} className="p-back" aria-label="Back to the editor"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1 className="truncate">Cover Studio</h1>
        <span className="text-[12px] text-ink-2" role="status">{save === 'saving' ? 'Saving…' : save === 'saved' ? 'Saved' : ''}</span>
        <div className="ml-auto flex gap-2">
          <button type="button" className="p-btn" onClick={downloadPdf} disabled={!!busy}>{busy === 'pdf' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Printer size={15} aria-hidden="true" />}Print PDF</button>
          <button type="button" className="p-btn primary" onClick={useAsCover} disabled={!!busy}>{busy === 'use' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}Use as book cover</button>
        </div>
      </div>
      {msg && <p role="status" className={`p-badge ${msg.tone} !h-auto w-fit !py-1`}>{msg.text}</p>}

      <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* Controls */}
        <section className="p-card glass grid content-start gap-4">
          <div className="p-tabs !mb-0" role="tablist">
            {([['design', 'Design', Layers], ['text', 'Text', Type], ['image', 'Image', FileImage], ['print', 'Print', Ruler]] as const).map(([k, l, I]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={`p-tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}><I size={14} aria-hidden="true" />{l}</button>
            ))}
          </div>

          {tab === 'design' && (
            <div className="grid gap-4">
              <div className="grid grid-cols-3 gap-2.5">
                {TEMPLATES.map((tp) => (
                  <button key={tp.id} type="button" onClick={() => setTemplate(tp.id)} aria-pressed={d.templateId === tp.id}
                    className={`group grid gap-1 rounded-[10px] p-1 text-[11.5px] transition-all ${d.templateId === tp.id ? 'bg-accent-soft ring-2 ring-accent' : 'hover:bg-[var(--p-hover)]'}`}>
                    <img src={svgUrl(renderFront(tp, text, img, 200, 300))} alt="" className="aspect-[2/3] w-full rounded-[6px] shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5" />
                    <span className={d.templateId === tp.id ? 'font-semibold text-ink' : 'text-ink-2'}>{tp.name}</span>
                  </button>
                ))}
              </div>
              {extras.seal ? (
                <label className="flex cursor-pointer items-center gap-3 rounded-[12px] border border-[var(--p-border)] p-2.5 transition-colors hover:bg-[var(--p-hover)]">
                  <img src={extras.seal} alt="" className="h-10 w-10" />
                  <span className="min-w-0 flex-1 text-[12.5px]"><b className="block text-ink">Acceptance seal</b><span className="text-ink-2">Show “Accepted by WAIMS” on the front cover</span></span>
                  <input type="checkbox" className="h-4 w-4 accent-[var(--p-accent)]" checked={showSeal} onChange={(e) => { sealRef.current = e.target.checked; setShowSeal(e.target.checked); persist({ layers: layersFor(text, img, assetId) }); }} />
                </label>
              ) : <p className="rounded-[10px] bg-[var(--p-surface-2)] px-3 py-2 text-[12px] text-ink-2">The acceptance seal becomes available after an editor accepts your book.</p>}
              <div className="grid gap-2">
                <p className="text-[12px] font-semibold text-ink">Your designs</p>
                {designs.map((x) => (
                  <div key={x.id} className={`flex items-center gap-2 rounded-[10px] border px-2.5 py-1.5 text-[12.5px] ${x.id === d.id ? 'border-accent bg-accent-soft/40' : 'border-[var(--p-border)]'}`}>
                    <button type="button" className="min-w-0 flex-1 truncate text-left text-ink" onClick={() => switchDesign(x)}>{x.name}</button>
                    {x.isActive && <span className="p-badge ok !h-5 !text-[10.5px]">On book</span>}
                    <button type="button" className="p-icon-btn" aria-label={`Duplicate ${x.name}`} onClick={async () => { const c = await duplicateDesignAction(bookId, x.id); if (c) { setDesigns((ds) => [...ds, c]); switchDesign(c); } }}><Copy size={14} /></button>
                    {designs.length > 1 && <button type="button" className="p-icon-btn" aria-label={`Delete ${x.name}`} onClick={async () => { if (window.confirm(`Delete ${x.name}?`) && (await deleteDesignAction(bookId, x.id))) { const rest = designs.filter((y) => y.id !== x.id); setDesigns(rest); if (x.id === d.id && rest[0]) switchDesign(rest[0]); } }}><Trash2 size={14} /></button>}
                  </div>
                ))}
                <p className="text-[11.5px] text-ink-2">Duplicate a design to try a variation without losing the original.</p>
              </div>
            </div>
          )}

          {tab === 'text' && (
            <div className="grid gap-3">
              {([['title', 'Title', 120], ['subtitle', 'Subtitle', 160], ['author', 'Author name', 120]] as const).map(([k, l, max]) => (
                <label key={k} className="p-field"><span className="text-[12px] text-ink-2">{l}</span><input className="p-input" value={text[k]} maxLength={max} onChange={(e) => setTextField(k, e.target.value)} /></label>
              ))}
              <label className="p-field"><span className="text-[12px] text-ink-2">Back cover blurb</span><textarea rows={6} maxLength={900} className="p-input !h-auto py-2" value={text.blurb} onChange={(e) => setTextField('blurb', e.target.value)} /></label>
              <p className="text-[11.5px] text-ink-2">Cover text is separate from your book’s details, so you can shorten it for the cover.</p>
            </div>
          )}

          {tab === 'image' && (
            <div className="grid gap-3">
              {!img ? (
                <label className={`grid cursor-pointer place-items-center gap-2 rounded-[14px] border-2 border-dashed border-[var(--p-border)] px-4 py-10 text-center transition-colors hover:border-accent/60 hover:bg-[var(--p-hover)] ${busy === 'image' ? 'opacity-60' : ''}`}>
                  {busy === 'image' ? <Loader2 size={22} className="animate-spin text-accent" aria-hidden="true" /> : <ImageUp size={22} className="text-accent" aria-hidden="true" />}
                  <span className="text-[13.5px] font-semibold text-ink">Add a cover image</span>
                  <span className="text-[12px] text-ink-2">JPG, PNG or WebP · at least 1875 × 2775 px for sharp print</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void onImage(e.target.files?.[0])} />
                </label>
              ) : (
                <>
                  <p className="flex items-center gap-1.5 text-[12px] text-ink-2"><Crosshair size={13} aria-hidden="true" />Click the most important part of the image. It stays visible when the cover is cropped.</p>
                  <button type="button" className="relative overflow-hidden rounded-[12px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p-focus)]"
                    aria-label={`Focal point: ${Math.round(img.focalX * 100)}% across, ${Math.round(img.focalY * 100)}% down. Click the image, or use the arrow keys to move it.`}
                    onKeyDown={(e) => {
                      const step = e.shiftKey ? 0.1 : 0.05;
                      const d = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, [number, number]>)[e.key];
                      if (!d) return;
                      e.preventDefault();
                      setFocal(Math.min(1, Math.max(0, img.focalX + d[0])), Math.min(1, Math.max(0, img.focalY + d[1])));
                    }}
                    onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setFocal(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))); }}>
                    <img src={img.src} alt="Cover image" className="block w-full" />
                    <span aria-hidden="true" className="pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,.35)] transition-all duration-200" style={{ left: `${img.focalX * 100}%`, top: `${img.focalY * 100}%` }} />
                  </button>
                  <label className="p-field"><span className="text-[12px] text-ink-2">Zoom · {img.zoom.toFixed(1)}×</span><input type="range" min={1} max={2.5} step={0.1} value={img.zoom} onChange={(e) => setZoom(Number(e.target.value))} className="accent-[var(--p-accent)]" /></label>
                  {asset && <p className={`flex items-center gap-1.5 text-[12.5px] ${asset.meetsPrintDpi ? 'text-ok' : 'text-warn'}`}>{asset.meetsPrintDpi ? <CheckCircle2 size={14} aria-hidden="true" /> : <AlertTriangle size={14} aria-hidden="true" />}{asset.effectiveDpi} DPI at print size {asset.meetsPrintDpi ? '· sharp' : '· may look blurry (300 needed)'}</p>}
                  <button type="button" className="p-btn plain slim w-fit" onClick={removeImage}><Trash2 size={13} aria-hidden="true" />Remove image</button>
                </>
              )}
            </div>
          )}

          {tab === 'print' && (
            <div className="grid gap-3">
              <label className="p-field"><span className="text-[12px] text-ink-2">Book size</span>
                <Dropdown aria-label="Book size" value={TRIMS.find((x) => Math.abs(x.w - g.trimWidthMm) < 0.5 && Math.abs(x.h - g.trimHeightMm) < 0.5)?.id ?? '6x9'}
                  onChange={(v) => { const tr = TRIMS.find((x) => x.id === v)!; persist({ geometry: { ...g, trimWidthMm: tr.w, trimHeightMm: tr.h } }); }}
                  options={TRIMS.map((x) => ({ value: x.id, label: x.label }))} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="p-field"><span className="text-[12px] text-ink-2">Pages</span><input type="number" min={16} max={2000} defaultValue={d.pageCount} className="p-input" onBlur={(e) => { const n = Math.min(2000, Math.max(16, Number(e.target.value) || 16)); persist({ pageCount: n }); }} /></label>
                <label className="p-field"><span className="text-[12px] text-ink-2">Binding</span>
                  <Dropdown aria-label="Binding" value={d.bindingType} onChange={(v) => persist({ bindingType: v as CoverDesignRecord['bindingType'] })} options={[{ value: 'paperback', label: 'Paperback' }, { value: 'hardcover', label: 'Hardcover' }]} /></label>
              </div>
              <label className="p-field"><span className="text-[12px] text-ink-2">Paper</span>
                <Dropdown aria-label="Paper" value={d.paperStock} onChange={(v) => persist({ paperStock: v as PaperStock })} options={PAPER.map((p) => ({ value: p.id, label: p.label }))} /></label>
              <dl className="grid grid-cols-2 gap-2 rounded-[12px] bg-[var(--p-surface-2)] p-3 text-[12.5px]">
                {[['Spine width', `${g.spineWidthMm} mm`], ['Bleed', `${g.bleedMm} mm each side`], ['Full wrap', `${g.fullWrapWidthMm} × ${g.fullWrapHeightMm} mm`], ['Safe margin', `${g.safeMarginMm} mm`]].map(([k, v]) => (
                  <div key={k}><dt className="text-ink-2">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>
                ))}
              </dl>
              <p className="text-[11.5px] text-ink-2">Spine width updates from your page count and paper. Keep text inside the dashed safe area.</p>
              <p className="rounded-[10px] bg-[var(--p-surface-2)] px-3 py-2 text-[12px] text-ink-2">{extras.barcode ? <>ISBN <b className="text-ink">{extras.isbn}</b>: barcode placed on the back cover.</> : 'The ISBN barcode is added to the back cover automatically once your ISBN is assigned.'}</p>
            </div>
          )}
        </section>

        {/* Preview */}
        <section className="relative isolate grid content-start gap-4">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 rounded-[24px] opacity-80 blur-2xl [background:radial-gradient(45%_55%_at_30%_30%,rgba(59,91,219,.14),transparent_70%),radial-gradient(40%_50%_at_75%_70%,rgba(16,185,129,.14),transparent_70%)]" />
          <div className="mx-auto grid w-fit grid-cols-3 gap-1 rounded-[12px] bg-[var(--p-surface-2)] p-1 text-[13px]" role="tablist" aria-label="Preview">
            {([['front', 'Front', FileImage], ['3d', '3D', Box], ['wrap', 'Print wrap', Printer]] as const).map(([k, l, I]) => (
              <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`inline-flex items-center justify-center gap-1.5 rounded-[9px] px-3 py-1.5 transition-all ${view === k ? 'bg-[var(--p-surface)] font-semibold text-ink shadow-sm' : 'text-ink-2 hover:text-ink'}`}><I size={14} aria-hidden="true" />{l}</button>
            ))}
          </div>
          <div className="grid min-h-[560px] place-items-center rounded-[20px] p-6">
            {view === 'front' && <img src={svgUrl(front)} alt={`Cover preview: ${text.title}`} className="w-full max-w-[360px] rounded-[6px] shadow-[0_30px_60px_-24px_rgba(15,23,42,.55)] transition-transform duration-300 hover:-translate-y-1" />}
            {view === '3d' && <Book3D front={svgUrl(front)} spineMm={g.spineWidthMm} title={text.title} author={text.author} t={t} />}
            {view === 'wrap' && <Wrap front={svgUrl(front)} back={svgUrl(back)} g={g} title={text.title} author={text.author} t={t} />}
          </div>
          <p className="text-center text-[12px] text-ink-2"><Download size={12} className="mr-1 inline" aria-hidden="true" />“Print PDF” gives the printer the full wrap with bleed. “Use as book cover” puts this design on your book page.</p>
        </section>
      </div>
    </div>
  );
}

/** CSS 3D book: drag (or move the pointer) to turn it. */
function Book3D({ front, spineMm, title, author, t }: { front: string; spineMm: number; title: string; author: string; t: ReturnType<typeof templateById> }) {
  const [rot, setRot] = React.useState(-28);
  const W = 300, H = 450, depth = Math.max(14, Math.min(60, spineMm * 1.6));
  return (
    <div className="grid place-items-center gap-3" style={{ perspective: 1400 }}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setRot(-50 + ((e.clientX - r.left) / r.width) * 70); }}>
      <div className="relative transition-transform duration-150 ease-out" style={{ width: W, height: H, transformStyle: 'preserve-3d', transform: `rotateY(${rot}deg) rotateX(4deg)` }}>
        <img src={front} alt="" className="absolute inset-0 h-full w-full rounded-r-[4px]" style={{ transform: `translateZ(${depth / 2}px)`, boxShadow: '0 30px 60px -20px rgba(15,23,42,.55)' }} />
        <div className="absolute top-0 grid place-items-center overflow-hidden" style={{ width: depth, height: H, left: -depth / 2, transform: 'rotateY(-90deg)', background: `linear-gradient(90deg, ${t.bg[1]}, ${t.bg[0]})` }}>
          <span className="whitespace-nowrap text-[12px] font-semibold" style={{ color: t.ink, transform: 'rotate(90deg)', fontFamily: t.serif ? 'Georgia, serif' : 'Arial, sans-serif' }}>{title} · {author}</span>
        </div>
        <div className="absolute top-[3px]" style={{ width: depth - 4, height: H - 6, right: -depth / 2 + 2, transform: 'rotateY(90deg)', background: 'repeating-linear-gradient(90deg,#FAF7F0 0 2px,#E7E1D3 2px 3px)' }} />
        <div className="absolute inset-0 rounded-[4px]" style={{ transform: `translateZ(${-depth / 2}px) rotateY(180deg)`, background: `linear-gradient(135deg, ${t.bg[0]}, ${t.bg[1]})` }} />
      </div>
      <p className="text-[12px] text-ink-2">Move the pointer across to turn the book</p>
    </div>
  );
}

/** Flat print wrap: back | spine | front, with bleed and safe-area guides to scale. */
function Wrap({ front, back, g, title, author, t }: { front: string; back: string; g: CoverDesignRecord['geometry']; title: string; author: string; t: ReturnType<typeof templateById> }) {
  const scale = 640 / g.fullWrapWidthMm; // px per mm
  const px = (mm: number) => mm * scale;
  return (
    <figure className="grid w-full max-w-[680px] gap-2">
      <div className="relative overflow-hidden rounded-[4px] bg-white shadow-[0_24px_48px_-24px_rgba(15,23,42,.5)]" style={{ width: px(g.fullWrapWidthMm), height: px(g.fullWrapHeightMm), maxWidth: '100%' }}>
        <div className="absolute flex" style={{ inset: 0 }}>
          <img src={back} alt="Back cover" style={{ width: px(g.trimWidthMm + g.bleedMm), height: '100%', objectFit: 'cover' }} />
          <div className="grid place-items-center" style={{ width: px(g.spineWidthMm), background: `linear-gradient(180deg, ${t.bg[0]}, ${t.bg[1]})` }}>
            {g.spineWidthMm >= 6 && <span className="whitespace-nowrap text-[10px] font-semibold" style={{ color: t.ink, writingMode: 'vertical-rl' }}>{title} · {author}</span>}
          </div>
          <img src={front} alt="Front cover" style={{ width: px(g.trimWidthMm + g.bleedMm), height: '100%', objectFit: 'cover' }} />
        </div>
        {/* bleed (red) + safe area (dashed) */}
        <div aria-hidden="true" className="pointer-events-none absolute border border-[#EF4444]/70" style={{ inset: px(g.bleedMm) }} />
        {[[px(g.bleedMm + g.safeMarginMm), px(g.bleedMm + g.trimWidthMm - g.safeMarginMm)], [px(g.bleedMm + g.trimWidthMm + g.spineWidthMm + g.safeMarginMm), px(g.fullWrapWidthMm - g.bleedMm - g.safeMarginMm)]].map(([l, r], i) => (
          <div key={i} aria-hidden="true" className="pointer-events-none absolute border border-dashed border-[#3B5BDB]/70" style={{ left: l, width: r - l, top: px(g.bleedMm + g.safeMarginMm), bottom: px(g.bleedMm + g.safeMarginMm) }} />
        ))}
      </div>
      <figcaption className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11.5px] text-ink-2">
        <span><span className="mr-1 inline-block h-2 w-3 border border-[#EF4444]" />Trim line (bleed outside)</span>
        <span><span className="mr-1 inline-block h-2 w-3 border border-dashed border-[#3B5BDB]" />Safe area</span>
        <span>{g.fullWrapWidthMm} × {g.fullWrapHeightMm} mm · spine {g.spineWidthMm} mm</span>
      </figcaption>
    </figure>
  );
}
