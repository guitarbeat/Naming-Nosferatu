import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef } from "react";
import { create } from "zustand";
import { PORTRAITS } from "@/lib/portraits";

interface PortraitViewerState {
	index: number | null;
	open: (index: number) => void;
	close: () => void;
	step: (delta: number) => void;
}

export const usePortraitViewer = create<PortraitViewerState>((set) => ({
	index: null,
	open: (index) => set({ index }),
	close: () => set({ index: null }),
	step: (delta) =>
		set((s) =>
			s.index === null ? s : { index: (s.index + delta + PORTRAITS.length) % PORTRAITS.length },
		),
}));

const navBtn =
	"flex size-11 shrink-0 items-center justify-center rounded-[3px] border border-foreground/20 bg-background/70 text-foreground transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function PortraitLightbox() {
	const index = usePortraitViewer((s) => s.index);
	const close = usePortraitViewer((s) => s.close);
	const step = usePortraitViewer((s) => s.step);
	const ref = useRef<HTMLDialogElement>(null);

	useEffect(() => {
		const dialog = ref.current;
		if (!dialog) {
			return;
		}
		if (index !== null && !dialog.open) {
			dialog.showModal();
		} else if (index === null && dialog.open) {
			dialog.close();
		}
	}, [index]);

	// Warm the neighbours so stepping feels instant.
	useEffect(() => {
		if (index === null) {
			return;
		}
		for (const delta of [1, -1]) {
			const p = PORTRAITS[(index + delta + PORTRAITS.length) % PORTRAITS.length];
			if (p) {
				new Image().src = p.src;
			}
		}
	}, [index]);

	const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
		if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
			// Keep the bracket's own arrow-key voting from firing behind the dialog.
			e.stopPropagation();
			step(e.key === "ArrowLeft" ? -1 : 1);
		}
	};

	const portrait = index === null ? null : PORTRAITS[index];

	return (
		<dialog
			ref={ref}
			className="portrait-dialog"
			aria-label="Kitten portraits"
			onClose={close}
			onKeyDown={onKeyDown}
			onClick={(e) => {
				if (e.target === e.currentTarget) {
					close();
				}
			}}
		>
			{portrait && index !== null && (
				<div className="flex flex-col items-center gap-3">
					<div className="flex w-full items-center justify-between gap-3">
						<p className="min-w-0 truncate font-display text-lg font-bold text-foreground">
							{portrait.caption ?? "Kitten gallery"}
						</p>
						<button type="button" onClick={close} aria-label="Close portraits" className={navBtn}>
							<X className="size-5" aria-hidden="true" />
						</button>
					</div>
					<div className="flex w-full items-center justify-center gap-2 sm:gap-4">
						<button
							type="button"
							onClick={() => step(-1)}
							aria-label="Previous portrait"
							className={`${navBtn} max-sm:hidden`}
						>
							<ChevronLeft className="size-5" aria-hidden="true" />
						</button>
						<img
							key={portrait.src}
							src={portrait.src}
							alt={portrait.alt}
							decoding="async"
							className="portrait-dialog__img"
						/>
						<button
							type="button"
							onClick={() => step(1)}
							aria-label="Next portrait"
							className={`${navBtn} max-sm:hidden`}
						>
							<ChevronRight className="size-5" aria-hidden="true" />
						</button>
					</div>
					<div className="flex items-center gap-3 sm:hidden">
						<button
							type="button"
							onClick={() => step(-1)}
							aria-label="Previous portrait"
							className={navBtn}
						>
							<ChevronLeft className="size-5" aria-hidden="true" />
						</button>
						<button
							type="button"
							onClick={() => step(1)}
							aria-label="Next portrait"
							className={navBtn}
						>
							<ChevronRight className="size-5" aria-hidden="true" />
						</button>
					</div>
					<p className="text-sm text-foreground/75" aria-live="polite">
						{index + 1} of {PORTRAITS.length}
					</p>
				</div>
			)}
		</dialog>
	);
}
