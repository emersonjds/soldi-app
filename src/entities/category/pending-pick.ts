import { create } from "zustand";

import type { Schemas } from "@/shared/api/client";

type PendingPick = { categoryId: string; kind: Schemas["CategoryKind"] };

type PendingPickState = {
  pending: PendingPick | null;
  offer: (pick: PendingPick) => void;
  /** The offered id when it is of `kind`, cleared once taken; an offer of another kind stays for its own picker. */
  take: (kind: Schemas["CategoryKind"]) => string | null;
};

/** A category created from a picker's `Nova categoria`, waiting for that picker to select it. */
export const usePendingPickStore = create<PendingPickState>()((set, get) => ({
  pending: null,
  offer: (pick) => set({ pending: pick }),
  take: (kind) => {
    const { pending } = get();
    if (pending?.kind !== kind) return null;
    set({ pending: null });
    return pending.categoryId;
  },
}));
