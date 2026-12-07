import { create } from 'zustand';
import type { UserProfile } from '../types/auth';
import type { RideTierId } from '../constants/luandaCorridors';
import { preferencesStorage } from '../services/supabase/deviceStorage';
import { demoSignOut, getDemoCurrentProfileSync } from '../services/demo/demoService';

export type Stage1Route =
  | 'welcome'
  | 'onboarding'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'verify-email'
  | 'profile'
  | 'legal';

export interface QuickQuoteSelection {
  originId: string;
  destinationId: string;
  seats: number;
  tierId: RideTierId;
}

interface AuthState {
  currentRoute: Stage1Route;
  onboardingStep: number;
  pendingVerificationEmail: string;
  profile: UserProfile | null;
  dataSaverEnabled: boolean;
  preferencesHydrated: boolean;
  isDemoMode: boolean;
  quickQuote: QuickQuoteSelection;
  statusBanner: {
    kind: 'info' | 'warning' | 'error' | 'success';
    message: string;
  } | null;
  setRoute: (route: Stage1Route) => void;
  setOnboardingStep: (step: number) => void;
  setPendingVerificationEmail: (email: string) => void;
  clearPendingVerificationEmail: () => void;
  setProfile: (profile: UserProfile | null) => void;
  setDemoMode: (enabled: boolean) => void;
  setQuickQuote: (patch: Partial<QuickQuoteSelection>) => void;
  hydratePreferences: () => Promise<void>;
  hydratePendingVerificationEmail: () => Promise<void>;
  setDataSaverEnabled: (enabled: boolean) => void;
  setStatusBanner: (banner: AuthState['statusBanner']) => void;
  clearBanner: () => void;
}

const STORAGE_KEY_DATA_SAVER = 'kambago_data_saver';
const STORAGE_KEY_PENDING_EMAIL = 'kambago_pending_verification_email';
const STORAGE_KEY_DEMO_MODE = 'kambago_demo_mode';

function readInitialWebDemoFlag(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      return window.localStorage.getItem(STORAGE_KEY_DEMO_MODE) === 'true';
    }
  } catch {
    // Ignore storage access errors
  }
  return false;
}

const initialWebDemoMode = readInitialWebDemoFlag();
const initialWebDemoProfile = initialWebDemoMode ? getDemoCurrentProfileSync() : null;

export const useAuthStore = create<AuthState>((set) => ({
  currentRoute: 'welcome',
  onboardingStep: 0,
  pendingVerificationEmail: '',
  profile: initialWebDemoProfile,
  dataSaverEnabled: initialWebDemoProfile?.dataSaverEnabled ?? false,
  preferencesHydrated: false,
  isDemoMode: initialWebDemoMode,
  quickQuote: {
    originId: 'zango',
    destinationId: 'mutamba',
    seats: 1,
    tierId: 'partilhada',
  },
  statusBanner: null,
  setRoute: (currentRoute) => set({ currentRoute, statusBanner: null }),
  setOnboardingStep: (onboardingStep) => set({ onboardingStep }),
  setPendingVerificationEmail: (pendingVerificationEmail) => {
    void preferencesStorage.setItem(STORAGE_KEY_PENDING_EMAIL, pendingVerificationEmail);
    set({ pendingVerificationEmail });
  },
  clearPendingVerificationEmail: () => {
    void preferencesStorage.removeItem(STORAGE_KEY_PENDING_EMAIL);
    set({ pendingVerificationEmail: '' });
  },
  setProfile: (profile) =>
    set((state) => ({
      profile,
      dataSaverEnabled: profile ? profile.dataSaverEnabled : state.dataSaverEnabled,
    })),
  setDemoMode: (isDemoMode) => {
    void preferencesStorage.setItem(STORAGE_KEY_DEMO_MODE, String(isDemoMode));
    if (!isDemoMode) {
      demoSignOut();
      set((state) => ({
        isDemoMode: false,
        profile: state.profile?.id.startsWith('demo-') ? null : state.profile,
      }));
      return;
    }
    const restoredDemoProfile = getDemoCurrentProfileSync();
    set((state) => ({
      isDemoMode: true,
      profile: state.profile ?? restoredDemoProfile,
    }));
  },
  setQuickQuote: (patch) =>
    set((state) => ({
      quickQuote: { ...state.quickQuote, ...patch },
    })),
  hydratePreferences: async () => {
    const [rawDataSaver, rawDemoMode] = await Promise.all([
      preferencesStorage.getItem(STORAGE_KEY_DATA_SAVER),
      preferencesStorage.getItem(STORAGE_KEY_DEMO_MODE),
    ]);
    const restoredDemoMode = rawDemoMode === 'true';
    set((state) => {
      const nextDemoMode = restoredDemoMode || state.isDemoMode;
      const nextProfile =
        state.profile ?? (nextDemoMode ? getDemoCurrentProfileSync() : null);
      return {
        preferencesHydrated: true,
        dataSaverEnabled: nextProfile
          ? nextProfile.dataSaverEnabled
          : rawDataSaver === 'true',
        isDemoMode: nextDemoMode,
        profile: nextProfile,
      };
    });
  },
  hydratePendingVerificationEmail: async () => {
    const email = await preferencesStorage.getItem(STORAGE_KEY_PENDING_EMAIL);
    if (email) {
      set({ pendingVerificationEmail: email });
    }
  },
  setDataSaverEnabled: (enabled) => {
    void preferencesStorage.setItem(STORAGE_KEY_DATA_SAVER, String(enabled));
    set((state) => ({
      dataSaverEnabled: enabled,
      profile: state.profile
        ? { ...state.profile, dataSaverEnabled: enabled }
        : null,
    }));
  },
  setStatusBanner: (statusBanner) => set({ statusBanner }),
  clearBanner: () => set({ statusBanner: null }),
}));