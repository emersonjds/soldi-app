import { create } from "zustand";

export const RELOCK_AFTER_MS = 5 * 60 * 1000;

type LockState = {
  locked: boolean;
  backgroundedAt: number | null;
  lock: () => void;
  unlock: () => void;
};

export const useLockStore = create<LockState>()((set) => ({
  locked: true,
  backgroundedAt: null,
  lock: () => set({ locked: true }),
  unlock: () => set({ locked: false }),
}));

export const shouldLockOnResume = (backgroundedAt: number | null, now: number) =>
  backgroundedAt !== null && now - backgroundedAt >= RELOCK_AFTER_MS;
