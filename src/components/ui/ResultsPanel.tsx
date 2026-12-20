import { motion } from "framer-motion";
import {
	ChevronDown,
	ChevronUp,
	ClipboardCopy,
	Download,
	Globe,
	ListRestart,
	Network,
	RotateCcw,
	Trophy,
} from "lucide-react";
import type { CSSProperties } from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { NameOrb } from "@/components/GlassEffects";
import { copyResults, downloadResultsCsv } from "@/lib/exportResults";
import { formatDisplayName } from "@/lib/utils";
import { useAppDialogs } from "@/store/dialogs";
import { CatConfetti } from "./CatConfetti";
import { btnGhost, btnPrimary, btnQuietCompact } from "./dockStyles";
import { PortraitKeepsake } from "./PortraitKeepsake";
import { SpeakButton } from "./SpeakButton";

export interface LeaderboardRow {
	id: string;
	name: string;
	description?: string;
	pronunciation?: string;
	rank: number;
	elo: number;
}

interface ResultsPanelProps {
	champions: LeaderboardRow[];
	rows: LeaderboardRow[];
	totalMatches: number;
	isMobile: boolean;
	onPlayAgain: () => void;
	onBackToPicks: () => void;
}

const SPARK_COUNT = 14;
/** Rosette edge for the "Best in Show" seal. */
const SEAL_EDGE = Array.from({ length: 48 }, (_, i) => {
	const r = i % 2 === 0 ? 49 : 44;
	const a = (Math.PI / 24) * i;
	return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");
const ROMAN: [number, string][] = [
	[1000, "M"],
	[900, "CM"],
	[500, "D"],
	[400, "CD"],
	[100, "C"],
	[90, "XC"],
	[50, "L"],
	[40, "XL"],
	[10, "X"],
	[9, "IX"],
	[5, "V"],
	[4, "IV"],
	[1, "I"],
];
function toRoman(value: number) {
	let n = Math.max(1, Math.floor(value));
	let out = "";
	for (const [v, s] of ROMAN) {
		while (n >= v) {
			out += s;
			n -= v;
		}
	}
	return out;
}
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

function pluralize(count: number, singular: string, plural = `${singular}s`) {
	return `${count} ${count === 1 ? singular : plural}`;
}

/** A single burst of pink and mint sparks around the crowned orb. */
function Sparks({ distance }: { distance: number }) {
	return (
		<>
			{Array.from({ length: SPARK_COUNT }, (_, i) => {
				const style = {
					"--spark-angle": `${(360 / SPARK_COUNT) * i + (i % 2) * 9}deg`,
					"--spark-distance": `${distance + (i % 3) * 14}px`,
					"--spark-delay": `${140 + (i % 4) * 40}ms`,
					"--spark-color": ["#ffc24a", "#ff5a7a", "#2ed3c0"][i % 3],
				} as CSSProperties;
				return <span key={i} className="champion-spark" style={style} aria-hidden="true" />;
			})}
		</>
	);
}

export function ResultsPanel({
	champions,
	rows,
	totalMatches,
	isMobile,
	onPlayAgain,
	onBackToPicks,
}: ResultsPanelProps) {
	const headingRef = useRef<HTMLHeadingElement>(null);
	useEffect(() => {
		headingRef.current?.focus({ preventScroll: true });
	}, []);
	const show = useAppDialogs((s) => s.show);
	const [order, setOrder] = useState(() => rows.map((r) => r.id));
	useEffect(() => {
		setOrder(rows.map((r) => r.id));
	}, [rows]);
	const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
	const ordered = order.map((id) => byId.get(id)).filter((r): r is LeaderboardRow => Boolean(r));
	const adjusted = order.some((id, i) => id !== rows[i]?.id);
	const listRef = useRef<HTMLOListElement>(null);
	// Which nudge button to put focus back on once the reordered list has rendered.
	const refocusRef = useRef<{ id: string; dir: "up" | "down" } | null>(null);
	const [rankNote, setRankNote] = useState("");
	const move = (index: number, delta: number) => {
		const id = order[index];
		const target = index + delta;
		if (id === undefined || target < 0 || target >= order.length) {
			return;
		}
		refocusRef.current = { id, dir: delta < 0 ? "up" : "down" };
		const label = formatDisplayName(byId.get(id)?.name ?? "");
		setRankNote(`${label} moved to position ${target + 1} of ${order.length}.`);
		setOrder((prev) => {
			const next = [...prev];
			const target = index + delta;
			if (target < 0 || target >= next.length) {
				return prev;
			}
			[next[index], next[target]] = [next[target] as string, next[index] as string];
			return next;
		});
	};
	useLayoutEffect(() => {
		void order;
		const pending = refocusRef.current;
		if (!pending) {
			return;
		}
		refocusRef.current = null;
		const selector = `[data-move="${pending.dir}"][data-row-id="${CSS.escape(pending.id)}"]`;
		listRef.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
	}, [order]);
	const [copyState, setCopyState] = useState<"idle" | "copied" | "shared" | "failed">("idle");
	useEffect(() => {
		if (copyState === "idle") {
			return;
		}
		const timer = window.setTimeout(
			() => setCopyState("idle"),
			copyState === "failed" ? 7000 : 2600,
		);
		return () => window.clearTimeout(timer);
	}, [copyState]);
	const exportRows = ordered.map((r) => ({ ...r, name: formatDisplayName(r.name) }));
	const copyLabel =
		copyState === "copied"
			? "Copied"
			: copyState === "shared"
				? "Shared"
				: copyState === "failed"
					? "Copy failed"
					: "Copy results";
	const copyNote =
		copyState === "copied"
			? "Results copied to your clipboard."
			: copyState === "shared"
				? "Results shared."
				: copyState === "failed"
					? "Couldn't copy here. Use Export CSV to save your results instead."
					: "";
	const champLabel = champions.map((c) => formatDisplayName(c.name)).join(" & ") || "—";
	const isPair = champions.length > 1;
	const orbSize = isPair ? (isMobile ? 84 : 128) : isMobile ? 112 : 176;
	return (
		<section aria-labelledby="results-heading" className="flex min-h-0 flex-1 flex-col">
			<div className="relative flex min-h-0 flex-1 flex-col">
				<div className="dock-scroll min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:overflow-hidden">
					<div className="champion-stage certificate relative flex flex-col items-center justify-center px-4 pt-5 pb-4 text-center sm:px-8 sm:pt-6 sm:pb-5 lg:min-h-0 lg:py-8">
						<CatConfetti />
						<span className="certificate__seal" aria-hidden="true">
							<svg viewBox="0 0 100 100" focusable="false">
								<polygon points={SEAL_EDGE} />
								<circle cx="50" cy="50" r="38" />
							</svg>
							<span className="certificate__seal-text">
								Best
								<br />
								in Show
							</span>
						</span>
						<div className="champion-crown">
							{!isPair && <span className="champion-crown__halo" aria-hidden="true" />}
							<Sparks distance={orbSize * 0.62} />
							<div className="champion-crown__orbs">
								{champions.map((c, idx) => (
									<div key={c.id} className="flex items-center">
										{idx > 0 && (
											<span
												aria-hidden="true"
												className="mx-1.5 font-display text-2xl font-black text-foreground"
											>
												+
											</span>
										)}
										<NameOrb
											orbId={`champ-${c.id}`}
											name={formatDisplayName(c.name)}
											size={orbSize}
										/>
									</div>
								))}
							</div>
							{champions[0] && <PortraitKeepsake name={champions[0].name} />}
						</div>
						<h2
							id="results-heading"
							ref={headingRef}
							tabIndex={-1}
							className="champion-name mt-4 flex max-w-full items-center justify-center gap-3 font-display text-4xl leading-[1.05] font-black tracking-[-0.02em] text-balance break-words text-foreground focus:outline-none sm:text-6xl"
						>
							<Trophy className="champion-trophy size-8 shrink-0 sm:size-10" aria-hidden="true" />
							<span className="sr-only">Champion: </span>
							{champLabel}
							{!isPair && champions[0] && (
								<SpeakButton name={formatDisplayName(champions[0].name)} />
							)}
						</h2>
						<div className="champion-name mt-3 flex max-w-[44ch] flex-col gap-1">
							{champions.map((c) =>
								c.description ? (
									<p key={c.id} className="text-base text-pretty text-foreground/85 sm:text-lg">
										{isPair && (
											<strong className="font-semibold">{formatDisplayName(c.name)}: </strong>
										)}
										{c.description}
									</p>
								) : null,
							)}
							<p className="mt-1 text-sm text-foreground/70">
								Officially christened after {pluralize(totalMatches, "match", "matches")} ·{" "}
								{pluralize(rows.length, "name")}
							</p>
						</div>
					</div>

					<div className="flex min-h-0 flex-col px-4 pb-3 sm:px-8 lg:overflow-y-auto lg:border-l lg:border-foreground/10 lg:py-6">
						<div className="flex items-baseline justify-between gap-2">
							<h3 className="font-display text-lg font-bold text-foreground sm:text-xl">
								{adjusted ? "Your order" : "Final rankings"}
							</h3>
							<span className="flex items-center gap-3 text-sm text-foreground/80">
								<span className="inline-flex items-center gap-1.5">
									<span className="size-2 rotate-45 bg-[#e6c37a]" aria-hidden="true" /> Champion
								</span>
								<span className="inline-flex items-center gap-1.5">
									<span className="size-2 rotate-45 bg-secondary" aria-hidden="true" /> Podium
								</span>
							</span>
						</div>
						<div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 sm:mt-2 sm:flex sm:flex-wrap">
							<button
								type="button"
								onClick={() => downloadResultsCsv(exportRows)}
								className={btnQuietCompact}
							>
								<Download className="size-4" aria-hidden="true" /> Export CSV
							</button>
							<button
								type="button"
								onClick={() => void copyResults(exportRows).then(setCopyState)}
								className={btnQuietCompact}
							>
								<ClipboardCopy className="size-4" aria-hidden="true" /> {copyLabel}
							</button>
							<button
								type="button"
								onClick={() => show("bracket")}
								aria-haspopup="dialog"
								className={btnQuietCompact}
							>
								<Network className="size-4" aria-hidden="true" /> Bracket
							</button>
							<button
								type="button"
								onClick={() => show("leaderboard")}
								aria-haspopup="dialog"
								className={btnQuietCompact}
							>
								<Globe className="size-4" aria-hidden="true" /> Global
							</button>
							{adjusted && (
								<button
									type="button"
									onClick={() => setOrder(rows.map((r) => r.id))}
									className={btnQuietCompact}
								>
									<RotateCcw className="size-4" aria-hidden="true" /> Reset order
								</button>
							)}
						</div>
						<p
							className={`text-sm ${copyNote ? "mt-1.5" : "sr-only"} ${copyState === "failed" ? "field-error" : "text-foreground/80"}`}
							role="status"
							aria-live="polite"
						>
							{copyNote}
						</p>
						<p className="text-sm text-foreground/70 max-sm:hidden">
							Nudge names up or down to fine-tune your order before you share it.
						</p>
						<span className="sr-only" role="status" aria-live="polite">
							{rankNote}
						</span>
						<ol
							ref={listRef}
							className="mt-1.5 flex flex-col divide-y divide-foreground/10 pb-8"
							aria-label="Final rankings"
						>
							{ordered.map((r, i) => {
								const rank = adjusted ? i + 1 : r.rank;
								const podium = rank <= 3;
								const tone = rank === 1 ? "ledger-row--champ" : podium ? "ledger-row--podium" : "";
								const badge =
									rank === 1 ? "text-[#e6c37a]" : podium ? "text-secondary" : "text-foreground/75";
								return (
									<motion.li
										key={r.id}
										className={`ledger-row flex items-center gap-3 px-2 sm:px-3 ${podium ? "py-3" : "py-2.5"} ${tone}`}
										initial={{ opacity: 0, y: 8 }}
										animate={{ opacity: 1, y: 0 }}
										transition={{
											duration: 0.36,
											ease: EASE_OUT_EXPO,
											delay: 0.35 + Math.min(i, 8) * 0.045,
										}}
									>
										<span
											className={`ledger-rank flex h-7 min-w-9 shrink-0 items-center justify-center px-1 font-display text-base font-bold ${badge}`}
											title={`Rank ${rank}`}
										>
											<span className="sr-only">Rank {rank}</span>
											<span aria-hidden="true">{toRoman(rank)}</span>
										</span>
										<div className="min-w-0 flex-1">
											<p
												className={`font-display font-bold text-foreground ${podium ? "text-lg" : "text-base"}`}
											>
												{formatDisplayName(r.name)}
												{r.pronunciation && (
													<span className="ml-2 font-sans text-xs font-medium tracking-wide text-foreground/65 max-sm:hidden">
														/{r.pronunciation}/
													</span>
												)}
											</p>
											{r.description && (
												<p className="line-clamp-2 text-sm leading-snug text-pretty text-foreground/75">
													{r.description}
												</p>
											)}
										</div>
										<SpeakButton name={formatDisplayName(r.name)} className="max-sm:hidden" />
										<span className="shrink-0 text-sm tabular-nums text-foreground/75 max-sm:hidden">
											Elo {Math.round(r.elo)}
										</span>
										<span className="flex shrink-0 gap-1">
											<button
												type="button"
												onClick={() => move(i, -1)}
												aria-disabled={i === 0}
												data-move="up"
												data-row-id={r.id}
												aria-label={`Move ${formatDisplayName(r.name)} up`}
												className="reorder-btn"
											>
												<ChevronUp className="size-4" aria-hidden="true" />
											</button>
											<button
												type="button"
												onClick={() => move(i, 1)}
												aria-disabled={i === ordered.length - 1}
												data-move="down"
												data-row-id={r.id}
												aria-label={`Move ${formatDisplayName(r.name)} down`}
												className="reorder-btn"
											>
												<ChevronDown className="size-4" aria-hidden="true" />
											</button>
										</span>
									</motion.li>
								);
							})}
						</ol>
					</div>
				</div>
				<div
					aria-hidden="true"
					className="results-scroll-fade pointer-events-none absolute inset-x-0 bottom-0 z-10 h-10"
				/>
			</div>
			<div className="grid grid-cols-2 gap-2 px-4 py-2.5 sm:flex sm:justify-end sm:px-7">
				<button type="button" onClick={onBackToPicks} className={btnGhost}>
					<ListRestart className="size-4" aria-hidden="true" /> Back to picks
				</button>
				<button type="button" onClick={onPlayAgain} className={btnPrimary}>
					<RotateCcw className="size-4" aria-hidden="true" /> New bracket
				</button>
			</div>
		</section>
	);
}
