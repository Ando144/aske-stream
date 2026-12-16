import { create } from 'zustand';

interface ImportHelpState {
  open: boolean;
  show(): void;
  hide(): void;
}

export const useImportHelp = create<ImportHelpState>()((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));
