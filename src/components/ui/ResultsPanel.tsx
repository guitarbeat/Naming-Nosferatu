import { ListRestart, RotateCcw, Trophy } from "lucide-react";
import { useEffect, useRef } from "react";
import { NameOrb } from "@/components/GlassEffects";
import { formatDisplayName } from "@/lib/utils";
import { btnGhost, btnPrimary } from "./dockStyles";

export interface LeaderboardRow {
	id: string;
	name: string;
	description?: string;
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
	const champLabel = champions.map((c) => formatDisplayName(c.name)).join(" & ") || "—";
	return (
		<section aria-labelledby="results-heading" className="flex min-h-0 flex-1 flex-col">
			<div className="dock-scroll min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-3 sm:px-6">
				<div className="champion-banner flex flex-col items-center gap-3 rounded-3xl border border-primary/45 bg-primary/12 px-4 py-4 text-center sm:flex-row sm:gap-6 sm:px-6 sm:text-left">
					<div className="flex shrink-0 items-center">
						{champions.map((c, idx) => (
							<div key={c.id} className="flex items-center">
								{idx > 0 && (
									<span
										aria-hidden="true"
										className="mx-1 font-display text-xl font-black text-foreground"
									>
										+
									</span>
								)}
								<NameOrb
									orbId={`champ-${c.id}`}
									name={formatDisplayName(c.name)}
									size={champions.length > 1 ? (isMobile ? 72 : 96) : isMobile ? 88 : 120}
								/>
							</div>
						))}
					</div>
					<div className="min-w-0">
						<p className="flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider text-primary uppercase sm:justify-start">
							<Trophy className="size-4" aria-hidden="true" /> Champion
						</p>
						<h2
							id="results-heading"
							ref={headingRef}
							tabIndex={-1}
							className="mt-1 break-words font-display text-3xl font-black leading-tight text-foreground focus:outline-none sm:text-4xl"
						>
							{champLabel}
						</h2>
						{champions.map((c) =>
							c.description ? (
								<p key={c.id} className="mt-1 text-sm text-foreground/85">
									{champions.length > 1 && (
										<strong className="font-semibold">{formatDisplayName(c.name)}: </strong>
									)}
									{c.description}
								</p>
							) : null,
						)}
						<p className="mt-1.5 text-xs text-foreground/75">
							{totalMatches} matches · {rows.length} names
						</p>
					</div>
				</div>

				<div className="mt-4 flex items-baseline justify-between gap-2">
					<h3 className="font-display text-base font-bold text-foreground">Final rankings</h3>
					<span className="text-xs text-foreground/75">
						<span className="text-primary">●</span> champion ·{" "}
						<span className="text-secondary">●</span> podium
					</span>
				</div>
				<ol className="mt-2 flex flex-col gap-1.5" aria-label="Final rankings">
					{rows.map((r) => {
						const tone =
							r.rank === 1
								? "border-primary/50 bg-primary/10"
								: r.rank <= 3
									? "border-secondary/45 bg-secondary/8"
									: "border-foreground/12 bg-background/40";
						const badge =
							r.rank === 1
								? "bg-primary text-primary-foreground"
								: r.rank <= 3
									? "bg-secondary text-secondary-foreground"
									: "bg-foreground/15 text-foreground";
						return (
							<li
								key={r.id}
								className={`flex items-center gap-3 rounded-2xl border px-3 py-2 ${tone}`}
							>
								<span
									className={`flex h-7 min-w-9 shrink-0 items-center justify-center rounded-full px-2 font-mono text-sm font-bold ${badge}`}
								>
									#{r.rank}
								</span>
								<div className="min-w-0 flex-1">
									<p className="font-display text-base font-bold text-foreground">
										{formatDisplayName(r.name)}
									</p>
									{r.description && (
										<p className="line-clamp-2 text-xs leading-snug text-foreground/80">
											{r.description}
										</p>
									)}
								</div>
								<span className="shrink-0 font-mono text-xs text-foreground/85">
									Elo {Math.round(r.elo)}
								</span>
							</li>
						);
					})}
				</ol>
			</div>
			<div className="grid grid-cols-2 gap-2 border-t border-foreground/12 bg-background/45 px-4 py-2.5 sm:flex sm:justify-end sm:px-6">
				<button type="button" onClick={onBackToPicks} className={btnGhost}>
					<ListRestart className="size-4" aria-hidden="true" /> Back to picks
				</button>
				<button type="button" onClick={onPlayAgain} className={btnPrimary}>
					<RotateCcw className="size-4" aria-hidden="true" /> New Bracket
				</button>
			</div>
		</section>
	);
}
