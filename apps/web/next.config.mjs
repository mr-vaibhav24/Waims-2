/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@waims/ui', '@waims/db', '@waims/types'],
  serverExternalPackages: ['postgres'],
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
