/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@waims/ui', '@waims/db', '@waims/types'],
  serverExternalPackages: ['postgres'],
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        crypto: false,
        perf_hooks: false,
      };
    }
    return config;
  },
};

export default nextConfig;
