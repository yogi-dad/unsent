import { create } from 'zustand';

interface SessionStore {
  sessionId: string | null;
  entryCount: number;
  setSession: (id: string) => void;
  incrementEntryCount: () => void;
}

export const useSessionStore = create<SessionStore>((set) => ({
  sessionId: null,
  entryCount: 0,
  setSession: (id) => set({ sessionId: id }),
  incrementEntryCount: () => set((s) => ({ entryCount: s.entryCount + 1 })),
}));
