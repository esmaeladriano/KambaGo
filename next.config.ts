import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    cpus: 1,
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        ],
      },
    ];
  },
  env: {
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
      '',
    NEXT_PUBLIC_MAPS_PROVIDER:
      process.env.NEXT_PUBLIC_MAPS_PROVIDER ?? process.env.EXPO_PUBLIC_MAPS_PROVIDER ?? '',
    NEXT_PUBLIC_MAPBOX_PUBLIC_TOKEN:
      process.env.NEXT_PUBLIC_MAPBOX_PUBLIC_TOKEN ??
      process.env.EXPO_PUBLIC_MAPBOX_PUBLIC_TOKEN ??
      '',
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY:
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ??
      process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ??
      '',
    NEXT_PUBLIC_APP_ENV:
      process.env.NEXT_PUBLIC_APP_ENV ?? process.env.EXPO_PUBLIC_APP_ENV ?? '',
  },
};

export default nextConfig;
