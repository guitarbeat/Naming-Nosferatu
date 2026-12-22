import { Check, Lightbulb, Lock, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatDisplayName } from "@/lib/utils";
import { useAppDialogs } from "@/store/dialogs";
import type { NameItem } from "@/types";
import { btnGhost, btnPrimary } from "./dockStyles";
import { SheetDialog } from "./SheetDialog";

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

/** Adding more names than this at once asks for a second tap, so a bracket never balloons by accident. */
const SELECT_ALL_CONFIRM_OVER = 24;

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
	const [confirmingAll, setConfirmingAll] = useState(false);
	const suggest = useAppDialogs((s) => s.show);
	const inputRef = useRef<HTMLInputElement>(null);

	// The native dialog moves focus to its close button; land on search instead.
	useEffect(() => {
		if (open) {
			inputRef.current?.focus();
		} else {
			setConfirmingAll(false);
		}
	}, [open]);

	useEffect(() => {
		if (!confirmingAll) {
			return;
		}
		const timer = window.setTimeout(() => setConfirmingAll(false), 4000);
		return () => window.clearTimeout(timer);
	}, [confirmingAll]);

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		return q
			? names.filter(
					(n) =>
						n.name.toLowerCase().includes(q) || (n.description ?? "").toLowerCase().includes(q),
				)
			: names;
	}, [names, query]);

	const pickedCount = names.filter((n) => selectedIds.has(String(n.id))).length;
	const addableCount = names.filter(
		(n) => !selectedIds.has(String(n.id)) && !lockedIds.has(String(n.id)),
	).length;
	const handleSelectAll = () => {
		if (addableCount === 0) {
			return;
		}
		if (addableCount > SELECT_ALL_CONFIRM_OVER && !confirmingAll) {
			setConfirmingAll(true);
			return;
		}
		setConfirmingAll(false);
		onSelectAll();
	};
	const selectAllLabel =
		addableCount === 0
			? "All picked"
			: confirmingAll
				? `Confirm +${addableCount}`
				: `Add all ${addableCount}`;

	return (
		<SheetDialog
			open={open}
			onClose={onClose}
			titleId="browser-heading"
			wide={true}
			title={
				<>
					All names{" "}
					<span className="text-sm font-semibold tabular-nums text-primary">
						{pickedCount}/{names.length} picked
					</span>
				</>
			}
			footer={
				<div className="grid grid-cols-[1fr_1.5fr_1fr] gap-2">
					<button type="button" onClick={onClear} className={btnGhost}>
						Clear
					</button>
					<button
						type="button"
						onClick={handleSelectAll}
						aria-disabled={addableCount === 0}
						className={`${btnGhost} ${confirmingAll ? "border-primary bg-primary/15" : ""}`}
					>
						{selectAllLabel}
					</button>
					<button type="button" onClick={onClose} className={btnPrimary}>
						Done
					</button>
					<span className="sr-only" aria-live="polite">
						{confirmingAll
							? `This adds ${addableCount} names to your bracket. Press again to confirm.`
							: ""}
					</span>
				</div>
			}
		>
			<div className="pt-1">
				<label className="flex min-h-11 items-center gap-2 rounded-[3px] border border-foreground/25 bg-background/60 px-3.5 focus-within:border-primary">
					<Search className="size-4 text-foreground/75" aria-hidden="true" />
					<span className="sr-only">Search names</span>
					<input
						ref={inputRef}
						type="text"
						role="searchbox"
						enterKeyHint="search"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder="Search names or meanings"
						autoComplete="off"
						spellCheck={false}
						className="h-10 flex-1 bg-transparent text-base text-foreground placeholder:text-foreground/60 focus:outline-none"
					/>
				</label>
			</div>
			<ul className="mt-3 divide-y divide-foreground/10 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:divide-y-0">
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
								className={`flex min-h-12 w-full items-start gap-2.5 rounded-[4px] px-1.5 py-2.5 text-left transition-colors hover:bg-foreground/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:border-b sm:border-foreground/10 ${picked ? "text-primary" : ""}`}
							>
								<span
									aria-hidden="true"
									className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[3px] border-2 ${picked ? "border-primary bg-primary text-primary-foreground" : "border-foreground/40"}`}
								>
									{picked && <Check className="size-3.5" strokeWidth={3.5} />}
								</span>
								<span className="min-w-0 flex-1">
									<span className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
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
		</SheetDialog>
	);
}
