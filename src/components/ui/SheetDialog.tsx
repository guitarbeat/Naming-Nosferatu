import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

interface SheetDialogProps {
	open: boolean;
	title: ReactNode;
	titleId: string;
	onClose: () => void;
	children: ReactNode;
	footer?: ReactNode;
	wide?: boolean;
}

/** Native modal <dialog>: a bottom sheet on phones, a centered panel on larger screens. */
export function SheetDialog({
	open,
	title,
	titleId,
	onClose,
	children,
	footer,
	wide,
}: SheetDialogProps) {
	const ref = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		const dialog = ref.current;
		if (!dialog) {
			return;
		}
		if (open && !dialog.open) {
			dialog.showModal();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	}, [open]);

	return (
		<dialog
			ref={ref}
			aria-labelledby={titleId}
			className={`sheet-dialog ${wide ? "sheet-dialog--wide" : ""}`}
			onClose={onClose}
			// Keep the bracket's keyboard voting and the name list's Escape from firing behind it.
			onKeyDown={(e) => e.stopPropagation()}
			onClick={(e) => {
				if (e.target === e.currentTarget) {
					onClose();
				}
			}}
		>
			{open && (
				<>
					<div className="sheet-dialog__head flex items-center justify-between gap-3 px-4 pt-3 pb-2 sm:px-6 sm:pt-5">
						<h2
							id={titleId}
							className="min-w-0 font-display text-xl font-bold text-foreground sm:text-2xl"
						>
							{title}
						</h2>
						<button
							type="button"
							onClick={onClose}
							aria-label="Close"
							className="flex size-11 shrink-0 items-center justify-center rounded-[3px] text-foreground hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
						>
							<X className="size-5" aria-hidden="true" />
						</button>
					</div>
					<div className="dock-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:px-6">
						{children}
					</div>
					{footer && (
						<div className="border-t border-foreground/12 bg-background/45 px-4 py-3 sm:px-6">
							{footer}
						</div>
					)}
				</>
			)}
		</dialog>
	);
}
