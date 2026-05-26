import { create } from 'zustand';
import type { Pattern } from '@unsent/shared';
import { api } from '../lib/api';

interface MirrorStore {
  patterns: Pattern[];
  isLoading: boolean;
  fetchPatterns: () => Promise<void>;
}

export const useMirrorStore = create<MirrorStore>((set) => ({
  patterns: [],
  isLoading: false,
  fetchPatterns: async () => {
    set({ isLoading: true });
    const { data } = await api.get<{ patterns: Pattern[] }>('/mirror/patterns');
    set({ patterns: data.patterns, isLoading: false });
  },
}));
