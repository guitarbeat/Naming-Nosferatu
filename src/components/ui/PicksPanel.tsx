import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, List, Lock, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { PORTRAITS, portraitIndexFor } from "@/lib/portraits";
import { formatDisplayName } from "@/lib/utils";
import { resolveTournamentMode } from "@/tournament/tournamentEngine";
import type { NameItem } from "@/types";
import { btnGhost, btnGhostCompact, btnPrimary } from "./dockStyles";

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
	const listRef = useRef<HTMLUListElement>(null);
	const [moreBelow, setMoreBelow] = useState(false);
	const updateScrollCue = useCallback(() => {
		const el = listRef.current;
		setMoreBelow(Boolean(el && el.scrollHeight - el.scrollTop - el.clientHeight > 4));
	}, []);
	useEffect(() => {
		const el = listRef.current;
		void count;
		updateScrollCue();
		if (!el || typeof ResizeObserver === "undefined") {
			return;
		}
		const ro = new ResizeObserver(updateScrollCue);
		ro.observe(el);
		return () => ro.disconnect();
	}, [count, updateScrollCue]);
	const status =
		count === 0
			? "Pick at least 2 names to start a bracket. Tap names on the wall or browse the full list."
			: count === 1
				? "1 picked. Pick 1 more to start."
				: `Ready: ${count} names in the bracket.`;
	const pairHint =
		resolveTournamentMode(count) === "2v2"
			? "Pair matches: you'll vote on a team of two names against another team of two."
			: "";

	return (
		<section aria-labelledby="picks-heading" className="flex min-h-0 flex-1 flex-col">
			<div className="flex items-center justify-between gap-2 px-4 pt-3 sm:px-5">
				<div className="flex min-w-0 items-center gap-2">
					<h2
						id="picks-heading"
						className="font-display text-base font-bold text-foreground sm:text-lg"
					>
						Your picks
					</h2>
					<span
						key={count}
						className="count-pop min-w-6 rounded-[3px] bg-primary/15 px-2 py-0.5 text-center text-sm font-bold tabular-nums text-primary"
						role="img"
						aria-label={`${count} picked`}
					>
						{count}
					</span>
					{lockedCount > 0 && (
						<span
							className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] border border-primary/35 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-foreground/90"
							title={`${lockedCount} locked in — always in the bracket`}
						>
							<Lock className="size-3 text-primary" aria-hidden="true" />
							<span className="sr-only">Locked in: </span>
							{lockedCount}
							<span className="hidden sm:inline"> locked in</span>
						</span>
					)}
				</div>
				<button
					type="button"
					onClick={onBrowse}
					className={`${btnGhostCompact} browse-cta ${canStart ? "" : "browse-cta--lead"}`}
				>
					<List className="size-4" aria-hidden="true" />
					Browse all names
				</button>
			</div>

			{count > 0 && (
				<div className="relative mt-2 flex min-h-0 flex-1 flex-col">
					<ul
						ref={listRef}
						onScroll={updateScrollCue}
						className="dock-scroll grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-2 overflow-y-auto px-4 pb-1 sm:grid-cols-4 sm:px-5 md:grid-cols-5 lg:grid-cols-6"
						aria-label="Picked names"
					>
						<AnimatePresence initial={false}>
							{picks.map((p) => {
								const id = String(p.id);
								const locked = lockedIds.has(id);
								const label = formatDisplayName(p.name);
								return (
									<motion.li
										key={id}
										layout="position"
										className="min-w-0"
										initial={{ opacity: 0, scale: 0.85 }}
										animate={{ opacity: 1, scale: 1 }}
										exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.14 } }}
										transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
									>
										<button
											type="button"
											onClick={() => !locked && onRemove(id)}
											aria-disabled={locked}
											aria-label={
												locked ? `${label} — locked in, always in the bracket` : `Remove ${label}`
											}
											title={locked ? "Locked in — always in the bracket" : `Remove ${label}`}
											className={`pick-card group relative flex h-full min-h-11 w-full sm:min-h-14 flex-col items-start justify-center rounded-[3px] border px-2.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
												locked
													? "cursor-default border-primary/45 bg-primary/12"
													: "border-primary/35 bg-background/55 hover:border-primary hover:bg-primary/15"
											}`}
										>
											<span className="flex w-full items-center gap-2">
												<img
													className="pick-headshot size-7 shrink-0"
													src={PORTRAITS[portraitIndexFor(p.name)]?.src}
													alt=""
													width={28}
													height={28}
													loading="lazy"
													decoding="async"
												/>
												<span className="truncate text-[15px] font-semibold text-foreground">
													{label}
												</span>
												{locked ? (
													<Lock
														className="ml-auto size-3.5 shrink-0 text-primary"
														aria-hidden="true"
													/>
												) : (
													<X
														className="ml-auto size-3.5 shrink-0 text-foreground/70 group-hover:text-foreground"
														aria-hidden="true"
													/>
												)}
											</span>
											{p.description && (
												<span className="hidden w-full line-clamp-1 pl-9 text-[13px] leading-tight text-foreground/75 sm:block">
													{p.description}
												</span>
											)}
										</button>
									</motion.li>
								);
							})}
						</AnimatePresence>
					</ul>
					<div
						aria-hidden="true"
						className={`picks-scroll-cue pointer-events-none absolute inset-x-0 bottom-0 flex h-10 items-end justify-center pb-0.5 transition-opacity duration-300 ${
							moreBelow ? "opacity-100" : "opacity-0"
						}`}
					>
						<span className="inline-flex items-center gap-1 text-sm font-semibold text-foreground/80">
							More <ChevronDown className="size-4" aria-hidden="true" />
						</span>
					</div>
				</div>
			)}

			<div className="mt-2 flex flex-col gap-2 border-t border-foreground/12 bg-background/45 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
				<p className="text-sm text-foreground/85" aria-live="polite">
					{status}
					{count === 0 && (
						<span className="keyboard-hint text-foreground/70">
							{" "}
							Or drag across the wall to net several at once.
						</span>
					)}
					{pairHint && <span className="text-foreground/75"> {pairHint}</span>}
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
						Start bracket
						{canStart && (
							<span className="tabular-nums" aria-hidden="true">
								· {count}
							</span>
						)}
						{canStart && <span className="sr-only"> with {count} names</span>}
					</button>
				</div>
			</div>
		</section>
	);
}
