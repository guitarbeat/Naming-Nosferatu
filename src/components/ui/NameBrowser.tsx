import { Check, Lightbulb, Lock, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatDisplayName } from "@/lib/utils";
import { useAppDialogs } from "@/store/dialogs";
import type { NameItem } from "@/types";
import { btnGhost, btnPrimary } from "./dockStyles";

interface NameBrowserProps {
	open: boolean;
	names: NameItem[];
	selectedIds: Set<string>;
	lockedIds: Set<string>;
	onToggle: (id: string) => void;
	onSelectAll: () => void;
	onClear: () => void;
	onClose: () => void;
}

export function NameBrowser({
	open,
	names,
	selectedIds,
	lockedIds,
	onToggle,
	onSelectAll,
	onClear,
	onClose,
}: NameBrowserProps) {
	const [query, setQuery] = useState("");
	const suggest = useAppDialogs((s) => s.show);
	const inputRef = useRef<HTMLInputElement>(null);
	const returnFocusRef = useRef<HTMLElement | null>(null);

	useEffect(() => {
		if (!open) {
			return;
		}
		returnFocusRef.current = document.activeElement as HTMLElement | null;
		inputRef.current?.focus();
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				onClose();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => {
			window.removeEventListener("keydown", onKey);
			returnFocusRef.current?.focus?.();
		};
	}, [open, onClose]);

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		return q
			? names.filter(
					(n) =>
						n.name.toLowerCase().includes(q) || (n.description ?? "").toLowerCase().includes(q),
				)
			: names;
	}, [names, query]);

	if (!open) {
		return null;
	}
	const pickedCount = names.filter((n) => selectedIds.has(String(n.id))).length;

	return (
		<div
			className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-6"
			onClick={onClose}
			role="presentation"
		>
			<div
				role="dialog"
				aria-modal="true"
				aria-labelledby="browser-heading"
				data-dock-footer="true"
				onClick={(e) => e.stopPropagation()}
				onKeyDown={(e) => e.stopPropagation()}
				className="sanctuary-panel flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]"
			>
				<div className="flex items-center justify-between gap-2 px-4 pt-4 sm:px-5">
					<h2 id="browser-heading" className="font-display text-lg font-bold text-foreground">
						All names{" "}
						<span className="text-sm font-semibold tabular-nums text-primary">
							{pickedCount}/{names.length} picked
						</span>
					</h2>
					<button
						type="button"
						onClick={onClose}
						aria-label="Close name list"
						className="flex size-11 items-center justify-center rounded-full text-foreground hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
					>
						<X className="size-5" />
					</button>
				</div>
				<div className="px-4 pt-2 sm:px-5">
					<label className="flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 bg-background/60 px-3.5 focus-within:border-primary">
						<Search className="size-4 text-foreground/75" aria-hidden="true" />
						<span className="sr-only">Search names</span>
						<input
							ref={inputRef}
							type="search"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search names or meanings"
							autoComplete="off"
							spellCheck={false}
							className="h-10 flex-1 bg-transparent text-base text-foreground placeholder:text-foreground/60 focus:outline-none"
						/>
					</label>
				</div>
				<ul className="dock-scroll mt-3 grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto px-4 pb-3 sm:grid-cols-2 sm:px-5">
					{filtered.map((n) => {
						const id = String(n.id);
						const picked = selectedIds.has(id);
						const locked = lockedIds.has(id);
						return (
							<li key={id}>
								<button
									type="button"
									aria-pressed={picked}
									aria-disabled={locked}
									onClick={() => !locked && onToggle(id)}
									className={`flex min-h-14 w-full items-start gap-2.5 rounded-2xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${picked ? "border-primary/60 bg-primary/15" : "border-foreground/15 bg-background/40 hover:border-primary/50"}`}
								>
									<span
										aria-hidden="true"
										className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${picked ? "border-primary bg-primary text-primary-foreground" : "border-foreground/40"}`}
									>
										{picked && <Check className="size-3.5" strokeWidth={3.5} />}
									</span>
									<span className="min-w-0 flex-1">
										<span className="flex items-center gap-1.5 font-display text-sm font-bold text-foreground">
											{formatDisplayName(n.name)}
											{n.pronunciation && (
												<span className="font-sans text-xs font-medium tracking-wide text-foreground/65">
													/{n.pronunciation}/
												</span>
											)}
											{locked && (
												<span className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary">
													<Lock className="size-3" aria-hidden="true" /> locked in
												</span>
											)}
										</span>
										{n.description && (
											<span className="block text-sm leading-snug text-pretty text-foreground/80">
												{n.description}
											</span>
										)}
									</span>
								</button>
							</li>
						);
					})}
					{filtered.length === 0 && (
						<li className="py-6 text-center text-sm text-foreground/80 sm:col-span-2">
							No names match “{query}”. Try a shorter search or a word from its meaning.
							<button
								type="button"
								onClick={() => suggest("suggest", query.trim())}
								className={`${btnGhost} mx-auto mt-3 flex`}
							>
								<Lightbulb className="size-4" aria-hidden="true" /> Suggest “{query.trim()}”
							</button>
						</li>
					)}
				</ul>
				<div className="grid grid-cols-3 gap-2 border-t border-foreground/12 bg-background/45 px-4 py-3 sm:px-5">
					<button type="button" onClick={onClear} className={btnGhost}>
						Clear
					</button>
					<button type="button" onClick={onSelectAll} className={btnGhost}>
						Select all
					</button>
					<button type="button" onClick={onClose} className={btnPrimary}>
						Done
					</button>
				</div>
			</div>
		</div>
	);
}
