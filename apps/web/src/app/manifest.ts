import type { MetadataRoute } from 'next';

/** P1-T05: PWA manifest so WAIMS can be installed on phones and desktops. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'WAIMS 2.0 — Book & Article Launch Portal',
    short_name: 'WAIMS',
    description: 'Publish, launch and read books, articles and research.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F6F6F7',
    theme_color: '#0B1A45',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
