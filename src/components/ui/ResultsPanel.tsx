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

function pluralize(count: number, singular: string, plural = `${singular}s`) {
	return `${count} ${count === 1 ? singular : plural}`;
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
						<h2
							id="results-heading"
							ref={headingRef}
							tabIndex={-1}
							className="flex items-center justify-center gap-2 break-words font-display text-3xl leading-tight font-black text-balance text-foreground focus:outline-none sm:justify-start sm:text-4xl"
						>
							<Trophy className="size-6 shrink-0 text-primary sm:size-7" aria-hidden="true" />
							<span className="sr-only">Champion: </span>
							{champLabel}
						</h2>
						{champions.map((c) =>
							c.description ? (
								<p key={c.id} className="mt-1 text-base text-pretty text-foreground/85">
									{champions.length > 1 && (
										<strong className="font-semibold">{formatDisplayName(c.name)}: </strong>
									)}
									{c.description}
								</p>
							) : null,
						)}
						<p className="mt-1.5 text-sm text-foreground/80">
							Crowned after {pluralize(totalMatches, "match", "matches")} ·{" "}
							{pluralize(rows.length, "name")}
						</p>
					</div>
				</div>

				<div className="mt-5 flex items-baseline justify-between gap-2">
					<h3 className="font-display text-lg font-bold text-foreground">Final rankings</h3>
					<span className="flex items-center gap-3 text-sm text-foreground/80">
						<span className="inline-flex items-center gap-1.5">
							<span className="size-2 rounded-full bg-primary" aria-hidden="true" /> Champion
						</span>
						<span className="inline-flex items-center gap-1.5">
							<span className="size-2 rounded-full bg-secondary" aria-hidden="true" /> Podium
						</span>
					</span>
				</div>
				<ol
					className="mt-2 flex flex-col divide-y divide-foreground/12"
					aria-label="Final rankings"
				>
					{rows.map((r) => {
						const tone =
							r.rank === 1 ? "bg-primary/10" : r.rank <= 3 ? "bg-secondary/8" : "bg-transparent";
						const badge =
							r.rank === 1
								? "bg-primary text-primary-foreground"
								: r.rank <= 3
									? "bg-secondary text-secondary-foreground"
									: "bg-foreground/15 text-foreground";
						return (
							<li key={r.id} className={`flex items-center gap-3 px-2 py-2.5 sm:px-3 ${tone}`}>
								<span
									className={`flex h-7 min-w-9 shrink-0 items-center justify-center rounded-full px-2 text-sm font-bold tabular-nums ${badge}`}
								>
									#{r.rank}
								</span>
								<div className="min-w-0 flex-1">
									<p className="font-display text-base font-bold text-foreground">
										{formatDisplayName(r.name)}
									</p>
									{r.description && (
										<p className="line-clamp-2 text-sm leading-snug text-pretty text-foreground/80">
											{r.description}
										</p>
									)}
								</div>
								<span className="shrink-0 text-sm tabular-nums text-foreground/85">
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
					<RotateCcw className="size-4" aria-hidden="true" /> New bracket
				</button>
			</div>
		</section>
	);
}
