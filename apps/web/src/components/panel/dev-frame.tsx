'use client';

import * as React from 'react';

/* Shows a dev page (roadmap / design system) edge to edge inside the admin panel. The admin URL's #hash picks
   the view or section (e.g. /admin/roadmap#multi, /admin/design-system#colour) without reloading the page. */
export function DevFrame({ base, title }: { base: string; title: string }) {
  const ref = React.useRef<HTMLIFrameElement>(null);
  const [src, setSrc] = React.useState<string | null>(null);
  React.useEffect(() => {
    setSrc(base + window.location.hash);
    const onHash = () => { try { if (ref.current?.contentWindow) ref.current.contentWindow.location.hash = window.location.hash; } catch { /* not loaded yet */ } };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [base]);
  return src ? <iframe ref={ref} src={src} title={title} className="dev-frame immersive" /> : <div className="dev-frame immersive" aria-busy="true" />;
}
