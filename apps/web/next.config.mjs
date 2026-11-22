/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  transpilePackages: ['@waims/ui', '@waims/db', '@waims/types'],
  serverExternalPackages: ['postgres'],
  eslint: { ignoreDuringBuilds: true },
  // Manuscript uploads (P2-T28) go through a server action: allow up to the 25 MB file limit (+ encoding)
  experimental: { serverActions: { bodySizeLimit: '27mb' } },
  // Menu entries that are filtered catalogue views (one page, no thin duplicates for SEO)
  async redirects() {
    return [
      { source: '/articles', destination: '/books?type=article', permanent: false },
      { source: '/articles/topics', destination: '/books?type=article', permanent: false },
      { source: '/research', destination: '/books?type=article', permanent: false },
      { source: '/white-papers', destination: '/books?type=white_paper', permanent: false },
    ];
  },
};

export default nextConfig;
