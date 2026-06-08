import { create } from 'zustand';
import type { DispatchBatchDto } from '@somba/contracts';

type BatchState = {
  batches: DispatchBatchDto[];
  upsert: (b: DispatchBatchDto) => void;
  clear: () => void;
};

export const useBatchStore = create<BatchState>((set) => ({
  batches: [],
  upsert: (b) =>
    set((state) => {
      const idx = state.batches.findIndex((x) => x.id === b.id);
      if (idx !== -1) {
        const updated = [...state.batches];
        updated[idx] = b;
        return { batches: updated };
      }
      return { batches: [b, ...state.batches] };
    }),
  clear: () => set({ batches: [] }),
}));
