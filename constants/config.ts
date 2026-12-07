import type { MapsProviderName } from '../types/auth';

export interface AppRuntimeConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  isSupabaseConfigured: boolean;
  mapsProvider: MapsProviderName;
  mapsApiKeyConfigured: boolean;
  expoProjectId: string;
  isNotificationsConfigured: boolean;
  appEnv: 'development' | 'staging' | 'production';
}

export const TECHNICAL_CONFIG = {
  driverLocationIntervalMs: 12000,
  autocompleteDebounceMs: 500,
  autocompleteMinChars: 3,
} as const;

function readStaticExpoPublicValue(key: string): string | undefined {
  if (typeof process === 'undefined' || !process.env) {
    return undefined;
  }
  switch (key) {
    case 'NEXT_PUBLIC_SUPABASE_URL':
      return process.env.NEXT_PUBLIC_SUPABASE_URL;
    case 'NEXT_PUBLIC_SUPABASE_ANON_KEY':
      return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    case 'NEXT_PUBLIC_MAPS_PROVIDER':
      return process.env.NEXT_PUBLIC_MAPS_PROVIDER;
    case 'NEXT_PUBLIC_MAPBOX_PUBLIC_TOKEN':
      return process.env.NEXT_PUBLIC_MAPBOX_PUBLIC_TOKEN;
    case 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY':
      return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    case 'NEXT_PUBLIC_APP_ENV':
      return process.env.NEXT_PUBLIC_APP_ENV;
    case 'EXPO_PUBLIC_SUPABASE_URL':
      return process.env.EXPO_PUBLIC_SUPABASE_URL;
    case 'EXPO_PUBLIC_SUPABASE_ANON_KEY':
      return process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    case 'EXPO_PUBLIC_MAPS_PROVIDER':
      return process.env.EXPO_PUBLIC_MAPS_PROVIDER;
    case 'EXPO_PUBLIC_MAPBOX_PUBLIC_TOKEN':
      return process.env.EXPO_PUBLIC_MAPBOX_PUBLIC_TOKEN;
    case 'EXPO_PUBLIC_GOOGLE_MAPS_API_KEY':
      return process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
    case 'EXPO_PUBLIC_EXPO_PROJECT_ID':
      return process.env.EXPO_PUBLIC_EXPO_PROJECT_ID;
    case 'EXPO_PUBLIC_APP_ENV':
      return process.env.EXPO_PUBLIC_APP_ENV;
    default:
      return process.env[key];
  }
}

function readEnvValue(keys: string[]): string {
  const metaEnv =
    typeof import.meta !== 'undefined' && (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ? (import.meta as unknown as { env: Record<string, string | undefined> }).env
      : undefined;

  for (const key of keys) {
    const fromStatic = readStaticExpoPublicValue(key);
    if (typeof fromStatic === 'string' && fromStatic.trim().length > 0) {
      return fromStatic.trim();
    }
    const fromMeta = metaEnv?.[key];
    if (typeof fromMeta === 'string' && fromMeta.trim().length > 0) {
      return fromMeta.trim();
    }
  }
  return '';
}

export function readAppConfig(): AppRuntimeConfig {
  const supabaseUrl = readEnvValue([
    'NEXT_PUBLIC_SUPABASE_URL',
    'EXPO_PUBLIC_SUPABASE_URL',
    'REACT_APP_SUPABASE_URL',
  ]);
  const supabaseAnonKey = readEnvValue([
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'EXPO_PUBLIC_SUPABASE_ANON_KEY',
    'REACT_APP_SUPABASE_KEY',
  ]);
  const rawMapsProvider = readEnvValue(['NEXT_PUBLIC_MAPS_PROVIDER', 'EXPO_PUBLIC_MAPS_PROVIDER']);
  const mapsProvider: MapsProviderName = rawMapsProvider === 'mapbox' ? 'mapbox' : 'google';

  const mapsKey =
    mapsProvider === 'mapbox'
      ? readEnvValue(['NEXT_PUBLIC_MAPBOX_PUBLIC_TOKEN', 'EXPO_PUBLIC_MAPBOX_PUBLIC_TOKEN'])
      : readEnvValue(['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', 'EXPO_PUBLIC_GOOGLE_MAPS_API_KEY']);

  const expoProjectId = readEnvValue(['EXPO_PUBLIC_EXPO_PROJECT_ID']);

  const rawEnv = readEnvValue(['NEXT_PUBLIC_APP_ENV', 'EXPO_PUBLIC_APP_ENV', 'NODE_ENV']);
  const appEnv =
    rawEnv === 'production' || rawEnv === 'staging' ? rawEnv : 'development';

  return {
    supabaseUrl,
    supabaseAnonKey,
    isSupabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
    mapsProvider,
    mapsApiKeyConfigured: Boolean(mapsKey),
    expoProjectId,
    isNotificationsConfigured: Boolean(expoProjectId),
    appEnv,
  };
}
