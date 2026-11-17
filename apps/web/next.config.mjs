/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@waims/ui', '@waims/db', '@waims/types'],
  serverExternalPackages: ['postgres'],
};

export default nextConfig;
