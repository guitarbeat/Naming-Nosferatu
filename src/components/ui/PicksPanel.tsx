import { List, Lock, Play, X } from "lucide-react";
import { formatDisplayName } from "@/lib/utils";
import type { NameItem } from "@/types";
import { btnGhost, btnPrimary } from "./dockStyles";

interface PicksPanelProps {
	picks: NameItem[];
	lockedIds: Set<string>;
	onRemove: (id: string) => void;
	onClear: () => void;
	onBrowse: () => void;
	onStart: () => void;
}

export function PicksPanel({
	picks,
	lockedIds,
	onRemove,
	onClear,
	onBrowse,
	onStart,
}: PicksPanelProps) {
	const count = picks.length;
	const lockedCount = picks.filter((p) => lockedIds.has(String(p.id))).length;
	const removable = count - lockedCount;
	const canStart = count >= 2;
	const status =
		count === 0
			? "No picks yet — tap floating names or browse the list."
			: count === 1
				? "Pick at least 1 more name to start."
				: `Ready: ${count} names in the bracket${count >= 8 && count % 2 === 0 && count > 8 ? " (pair matches)" : ""}.`;

	return (
		<section aria-labelledby="picks-heading" className="flex min-h-0 flex-1 flex-col">
			<div className="flex items-center justify-between gap-2 px-4 pt-3 sm:px-5">
				<div className="flex min-w-0 items-baseline gap-2">
					<h2
						id="picks-heading"
						className="font-display text-base font-bold text-foreground sm:text-lg"
					>
						Your picks
					</h2>
					<span className="font-mono text-sm font-bold tabular-nums text-primary">{count}</span>
					{lockedCount > 0 && (
						<span className="hidden items-center gap-1 text-xs text-foreground/80 sm:inline-flex">
							<Lock className="size-3" aria-hidden="true" /> {lockedCount} locked in
						</span>
					)}
				</div>
				<button
					type="button"
					onClick={onBrowse}
					className={`${btnGhost} min-h-9 px-3 text-xs sm:text-sm`}
				>
					<List className="size-4" aria-hidden="true" />
					Browse all names
				</button>
			</div>

			{count > 0 && (
				<ul
					className="dock-scroll mt-2 grid min-h-0 flex-1 auto-rows-min grid-cols-3 gap-2 overflow-y-auto px-4 pb-1 sm:grid-cols-4 sm:px-5 md:grid-cols-5 lg:grid-cols-6"
					aria-label="Picked names"
				>
					{picks.map((p) => {
						const id = String(p.id);
						const locked = lockedIds.has(id);
						const label = formatDisplayName(p.name);
						return (
							<li key={id} className="min-w-0">
								<button
									type="button"
									onClick={() => !locked && onRemove(id)}
									aria-disabled={locked}
									aria-label={
										locked ? `${label} — locked in, always in the bracket` : `Remove ${label}`
									}
									title={locked ? "Locked in — always in the bracket" : `Remove ${label}`}
									className={`pick-card group relative flex h-full min-h-14 w-full flex-col items-start justify-center rounded-2xl border px-2.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
										locked
											? "cursor-default border-primary/45 bg-primary/12"
											: "border-primary/35 bg-background/55 hover:border-primary hover:bg-primary/15"
									}`}
								>
									<span className="flex w-full items-center gap-1">
										<span className="truncate font-display text-sm font-bold text-foreground">
											{label}
										</span>
										{locked ? (
											<Lock className="ml-auto size-3.5 shrink-0 text-primary" aria-hidden="true" />
										) : (
											<X
												className="ml-auto size-3.5 shrink-0 text-foreground/70 group-hover:text-foreground"
												aria-hidden="true"
											/>
										)}
									</span>
									{p.description && (
										<span className="line-clamp-1 w-full text-xs leading-tight text-foreground/75">
											{p.description}
										</span>
									)}
								</button>
							</li>
						);
					})}
				</ul>
			)}

			<div className="mt-2 flex flex-col gap-2 border-t border-foreground/12 bg-background/45 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
				<p className="text-sm text-foreground/85" aria-live="polite">
					{status}
					{lockedCount > 0 && removable === 0 && count > 0 && (
						<span className="text-foreground/75"> Locked picks stay.</span>
					)}
				</p>
				<div className="grid grid-cols-2 gap-2 sm:flex">
					<button
						type="button"
						onClick={onClear}
						disabled={removable === 0}
						className={btnGhost}
						title={
							lockedCount > 0
								? `Clears your picks — ${lockedCount} locked picks stay`
								: "Clear all picks"
						}
					>
						<X className="size-4" aria-hidden="true" />
						{lockedCount > 0
							? removable === 0
								? "Only locked left"
								: `Clear ${removable}`
							: "Clear"}
					</button>
					<button type="button" onClick={onStart} disabled={!canStart} className={btnPrimary}>
						<Play className="size-4 fill-current" aria-hidden="true" />
						Start · {count}
					</button>
				</div>
			</div>
		</section>
	);
}
