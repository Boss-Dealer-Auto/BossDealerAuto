import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async rewrites() {
    const origin = (process.env.API_ORIGIN || 'http://localhost:4000').replace(/\/$/, '');
    return [
      { source: '/api/inventory/:path*', destination: `${origin}/api/v1/admin/vehicles/:path*` },
      { source: '/api/admin-foundation/:path*', destination: `${origin}/api/v1/:path*` },
      { source: '/api/leads-admin/:path*', destination: `${origin}/api/v1/admin/leads/:path*` },
      { source: '/api/public/:path*', destination: `${origin}/api/v1/:path*` },
    ];
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
