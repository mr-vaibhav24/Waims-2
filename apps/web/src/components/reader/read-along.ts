'use client';

import * as React from 'react';

/*
 * Read-along: reads the visible pages aloud and highlights each word as it is spoken.
 * Engine: the browser's built-in speech synthesis (free, no keys, system voices). The worker's
 * Indic Parler-TTS audio + word timings can replace speakPage() later without UI changes.
 * Highlight uses the CSS Custom Highlight API (no DOM changes); without it, reading still works.
 */
type HL = { set(n: string, h: unknown): void; delete(n: string): void };
const registry = (): HL | null => (typeof CSS !== 'undefined' && 'highlights' in CSS ? (CSS as unknown as { highlights: HL }).highlights : null);
const HighlightCtor = (): (new (...r: Range[]) => unknown) | null =>
  (typeof window !== 'undefined' && 'Highlight' in window ? (window as unknown as { Highlight: new (...r: Range[]) => unknown }).Highlight : null);

function rangeAt(el: HTMLElement, start: number, len: number): Range | null {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let pos = 0, node: Node | null, r: Range | null = null;
  while ((node = walker.nextNode())) {
    const t = node.textContent ?? '';
    if (!r && start < pos + t.length) { r = document.createRange(); r.setStart(node, start - pos); }
    if (r && start + len <= pos + t.length) { r.setEnd(node, start + len - pos); return r; }
    pos += t.length;
  }
  return null;
}

function ensureHighlightStyle() {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('waims-read-highlight-style')) {
    const s = document.createElement('style');
    s.id = 'waims-read-highlight-style';
    s.textContent = '::highlight(waims-read){background-color:rgba(37,99,235,.22);color:inherit}';
    document.head.appendChild(s);
  }
}

export interface ReadAlong { supported: boolean; playing: boolean; rate: number; voices: { name: string; lang: string }[]; voice: string; toggle: () => void; stop: () => void; setRate: (r: number) => void; setVoice: (v: string) => void }

export function useReadAlong(opts: { root: React.RefObject<HTMLElement | null>; pageCount: number; firstVisible: number; perSpread: number; goTo: (pageIndex: number) => void }): ReadAlong {
  const [supported, setSupported] = React.useState(false);
  const [playing, setPlaying] = React.useState(false);
  const [rate, setRateState] = React.useState(1);
  const [voices, setVoices] = React.useState<{ name: string; lang: string }[]>([]);
  const [voice, setVoiceState] = React.useState('');
  const o = React.useRef(opts); o.current = opts;
  const live = React.useRef({ playing: false, rate: 1, voice: '', page: null as number | null });

  React.useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    ensureHighlightStyle();
    setSupported(true);
    const load = () => {
      const list = speechSynthesis.getVoices().filter((v) => /^(en|hi)/i.test(v.lang)).map((v) => ({ name: v.name, lang: v.lang }));
      setVoices(list);
      let saved = ''; try { saved = localStorage.getItem('waims_voice') ?? ''; } catch { /* ignore */ }
      const pick = list.find((v) => v.name === saved)?.name ?? list.find((v) => /en-IN/i.test(v.lang))?.name ?? list[0]?.name ?? '';
      live.current.voice = pick; setVoiceState(pick);
    };
    load();
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => { speechSynthesis.removeEventListener('voiceschanged', load); speechSynthesis.cancel(); registry()?.delete('waims-read'); };
  }, []);

  const pageEl = (i: number) => [...(o.current.root.current?.querySelectorAll<HTMLElement>(`[data-page-index="${i}"] .waims-page`) ?? [])]
    .find((e) => !e.closest('[aria-hidden="true"]')) ?? null;

  const stop = React.useCallback(() => {
    live.current.playing = false; live.current.page = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    registry()?.delete('waims-read');
    setPlaying(false);
  }, []);

  const speakPage = React.useCallback((i: number) => {
    if (!live.current.playing) return;
    if (i >= o.current.pageCount) { stop(); return; }
    live.current.page = i;
    const { firstVisible, perSpread } = o.current;
    if (i < firstVisible || i >= firstVisible + perSpread) {
      o.current.goTo(i); // turn the page, then read once it has settled
      setTimeout(() => { if (live.current.page === i) speakPage(i); }, 800);
      return;
    }
    const el = pageEl(i);
    const text = el?.textContent ?? '';
    if (!el || !text.trim()) { speakPage(i + 1); return; }
    const u = new SpeechSynthesisUtterance(text);
    const v = speechSynthesis.getVoices().find((x) => x.name === live.current.voice);
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = live.current.rate;
    const H = HighlightCtor(), reg = registry();
    u.onboundary = (e) => {
      if (!H || !reg || e.name !== 'word') return;
      const len = e.charLength || (text.slice(e.charIndex).match(/^\S+/)?.[0].length ?? 0);
      const r = rangeAt(el, e.charIndex, len);
      if (r) reg.set('waims-read', new H(r));
    };
    u.onend = () => { if (live.current.playing && live.current.page === i) speakPage(i + 1); };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }, [stop]);

  const restart = () => { if (live.current.playing && live.current.page != null) speakPage(live.current.page); };

  return {
    supported, playing, rate, voices, voice, stop,
    toggle: () => {
      if (live.current.playing) { stop(); return; }
      live.current.playing = true; setPlaying(true);
      speakPage(live.current.page ?? o.current.firstVisible);
    },
    setRate: (r) => { live.current.rate = r; setRateState(r); restart(); },
    setVoice: (name) => { live.current.voice = name; setVoiceState(name); try { localStorage.setItem('waims_voice', name); } catch { /* ignore */ } restart(); },
  };
}
