import { create } from "zustand";

export type AppDialog = "leaderboard" | "suggest" | "bracket";

interface DialogState {
	open: AppDialog | null;
	suggestDraft: string;
	show: (dialog: AppDialog, suggestDraft?: string) => void;
	close: () => void;
}

export const useAppDialogs = create<DialogState>((set) => ({
	open: null,
	suggestDraft: "",
	show: (dialog, suggestDraft = "") => set({ open: dialog, suggestDraft }),
	close: () => set({ open: null }),
}));
