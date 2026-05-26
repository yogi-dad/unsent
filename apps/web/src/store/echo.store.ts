import { create } from 'zustand';
import type { Echo } from '@unsent/shared';

interface EchoStore {
  echoes: Echo[];
  addEcho: (echo: Echo) => void;
  setEchoes: (echoes: Echo[]) => void;
}

export const useEchoStore = create<EchoStore>((set) => ({
  echoes: [],
  addEcho: (echo) => set((s) => ({ echoes: [echo, ...s.echoes] })),
  setEchoes: (echoes) => set({ echoes }),
}));
