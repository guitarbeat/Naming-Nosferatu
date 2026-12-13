import { motion } from "framer-motion";
import { ListRestart, RotateCcw, Trophy } from "lucide-react";
import type { CSSProperties } from "react";
import { useEffect, useRef } from "react";
import { NameOrb } from "@/components/GlassEffects";
import { formatDisplayName } from "@/lib/utils";
import { btnGhost, btnPrimary } from "./dockStyles";
import { PortraitKeepsake } from "./PortraitKeepsake";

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

const SPARK_COUNT = 14;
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
					"--spark-color": i % 2 === 0 ? "var(--primary)" : "var(--secondary)",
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
	const champLabel = champions.map((c) => formatDisplayName(c.name)).join(" & ") || "—";
	const isPair = champions.length > 1;
	const orbSize = isPair ? (isMobile ? 92 : 128) : isMobile ? 132 : 176;
	return (
		<section aria-labelledby="results-heading" className="flex min-h-0 flex-1 flex-col">
			<div className="dock-scroll min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:overflow-hidden">
				<div className="champion-stage flex flex-col items-center justify-center px-4 pt-6 pb-5 text-center sm:px-8 lg:min-h-0 lg:py-8">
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
						<Trophy className="size-8 shrink-0 text-primary sm:size-11" aria-hidden="true" />
						<span className="sr-only">Champion: </span>
						{champLabel}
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
							Crowned after {pluralize(totalMatches, "match", "matches")} ·{" "}
							{pluralize(rows.length, "name")}
						</p>
					</div>
				</div>

				<div className="flex min-h-0 flex-col px-4 pb-3 sm:px-8 lg:overflow-y-auto lg:border-l lg:border-foreground/10 lg:py-6">
					<div className="flex items-baseline justify-between gap-2">
						<h3 className="font-display text-lg font-bold text-foreground sm:text-xl">
							Final rankings
						</h3>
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
						className="mt-3 flex flex-col divide-y divide-foreground/10"
						aria-label="Final rankings"
					>
						{rows.map((r, i) => {
							const podium = r.rank <= 3;
							const tone = r.rank === 1 ? "bg-primary/10" : podium ? "bg-secondary/8" : "";
							const badge =
								r.rank === 1
									? "bg-primary text-primary-foreground"
									: podium
										? "bg-secondary text-secondary-foreground"
										: "bg-foreground/12 text-foreground";
							return (
								<motion.li
									key={r.id}
									className={`flex items-center gap-3 rounded-xl px-2 sm:px-3 ${podium ? "py-3" : "py-2.5"} ${tone}`}
									initial={{ opacity: 0, y: 8 }}
									animate={{ opacity: 1, y: 0 }}
									transition={{
										duration: 0.36,
										ease: EASE_OUT_EXPO,
										delay: 0.35 + Math.min(i, 8) * 0.045,
									}}
								>
									<span
										className={`flex h-7 min-w-9 shrink-0 items-center justify-center rounded-full px-2 text-sm font-bold tabular-nums ${badge}`}
									>
										#{r.rank}
									</span>
									<div className="min-w-0 flex-1">
										<p
											className={`font-display font-bold text-foreground ${podium ? "text-lg" : "text-base"}`}
										>
											{formatDisplayName(r.name)}
										</p>
										{r.description && (
											<p className="line-clamp-2 text-sm leading-snug text-pretty text-foreground/75">
												{r.description}
											</p>
										)}
									</div>
									<span className="shrink-0 text-sm tabular-nums text-foreground/75">
										Elo {Math.round(r.elo)}
									</span>
								</motion.li>
							);
						})}
					</ol>
				</div>
			</div>
			<div className="grid grid-cols-2 gap-2 border-t border-foreground/12 bg-background/45 px-4 py-2.5 sm:flex sm:justify-end sm:px-7">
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
