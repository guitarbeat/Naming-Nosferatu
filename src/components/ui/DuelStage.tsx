import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Flame, Network, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NameOrb } from "@/components/GlassEffects";
import { PORTRAITS, portraitIndexFor } from "@/lib/portraits";
import { formatDisplayName } from "@/lib/utils";
import { ArenaCallout, type Callout } from "./ArenaCallout";
import { btnDanger, btnGhost, btnQuietCompact } from "./dockStyles";
import { SpeakButton } from "./SpeakButton";

export interface DuelMember {
	id: string;
	name: string;
	description?: string;
	pronunciation?: string;
}

interface DuelStageProps {
	round: number;
	bracketStage: string;
	matchNumber: number;
	totalMatches: number;
	progress: number;
	isPairMatch: boolean;
	left: DuelMember[];
	right: DuelMember[];
	leftElo?: number;
	rightElo?: number;
	votingSide: "left" | "right" | null;
	isVoting: boolean;
	queue: DuelMember[];
	canUndo: boolean;
	isMobile: boolean;
	onVote: (side: "left" | "right") => void;
	onUndo: () => void;
	onExit: () => void;
	onOpenBracket: () => void;
	heat: number;
	leftStreak: number;
	rightStreak: number;
	callout: Callout | null;
}

/** How long "Exit bracket" stays armed for a confirming second tap. */
const EXIT_CONFIRM_MS = 4000;
/** Brackets up to this many matches get one progress tick per match. */
const MAX_TICKS = 24;
/** Names longer than this outgrow the orb, so they also get a caption. */
const ORB_NAME_MAX = 11;
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
/** Sixteen-point studio-flash starburst behind the "vs." seal. */
const VS_STAR = Array.from({ length: 32 }, (_, i) => {
	const r = i % 2 === 0 ? 49 : 36;
	const a = (Math.PI / 16) * i - Math.PI / 2;
	return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");

export function getRoundLabel(round: number, stage: string) {
	const s = (stage || "").trim();
	if (!s || /^round\s*\d+$/i.test(s)) {
		return `Round ${round}`;
	}
	return `Round ${round} · ${s}`;
}

function DuelSide({
	side,
	members,
	matchKey,
	elo,
	isPairMatch,
	isWinner,
	isLoser,
	disabled,
	isMobile,
	streak,
	onVote,
}: {
	side: "left" | "right";
	streak: number;
	members: DuelMember[];
	matchKey: string;
	elo?: number;
	isPairMatch: boolean;
	isWinner: boolean;
	isLoser: boolean;
	disabled: boolean;
	isMobile: boolean;
	onVote: () => void;
}) {
	const isLeft = side === "left";
	const label = members.map((m) => formatDisplayName(m.name)).join(" + ");
	// Phones stack the two sides, so each side gets the full width to itself.
	const orbSize = isPairMatch ? (isMobile ? 72 : 148) : isMobile ? 92 : 224;
	// On mobile pairs, the cue already names the team, so skip the third repetition.
	const showCaption = (!isMobile && isPairMatch) || (!isPairMatch && label.length > ORB_NAME_MAX);
	// A cast-photo cameo on the orb: compact on mobile so it clears the name baseline.
	const headshotSize = Math.round(orbSize * (isMobile ? 0.36 : 0.34));
	const SideArrow = isLeft ? ArrowLeft : ArrowRight;
	const tone = isLeft ? "text-primary" : "text-secondary";
	const speakable = members.map((m) => formatDisplayName(m.name)).join(" and ");
	return (
		<div className="relative flex min-h-0 min-w-0 flex-1 max-sm:flex-none">
			<button
				type="button"
				onClick={() => {
					if (!disabled) {
						onVote();
					}
				}}
				aria-disabled={disabled}
				aria-label={`Vote ${isLeft ? "left" : "right"}: ${label}`}
				aria-keyshortcuts={isLeft ? "ArrowLeft" : "ArrowRight"}
				className={`duel-side ${isLeft ? "duel-side--left focus-visible:ring-primary/70" : "duel-side--right focus-visible:ring-secondary/70"} ${isWinner ? "is-winner" : ""} ${isLoser ? "is-loser" : ""} group relative flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-2 overflow-hidden rounded-[28px] border border-foreground/12 px-3 py-2.5 text-center transition-[background,border-color,opacity] duration-200 focus-visible:outline-none focus-visible:ring-4 sm:gap-4 sm:px-6 sm:py-8`}
			>
				<span
					className={`stage-cue inline-flex max-w-full items-center gap-1.5 font-semibold sm:hidden ${isPairMatch ? "text-base" : "text-sm"} ${tone}`}
				>
					{isWinner ? (
						<>
							<Check className="size-4" aria-hidden="true" /> Your pick
						</>
					) : (
						<span className="truncate">
							Choose{" "}
							{members.map((m, idx) => (
								<span key={m.id}>
									{idx > 0 && (
										<span className="mx-1 font-sans text-[0.95em] not-italic font-bold">+</span>
									)}
									{formatDisplayName(m.name)}
								</span>
							))}
						</span>
					)}
				</span>
				<motion.span
					key={matchKey}
					className="flex w-full flex-col items-center gap-2 sm:gap-4"
					initial={{ opacity: 0, x: isLeft ? -28 : 28, scale: 0.94 }}
					animate={{ opacity: 1, x: 0, scale: 1 }}
					transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
				>
					<span className="relative mb-2 flex items-center justify-center sm:mb-4">
						{members.map((m, idx) => (
							<span key={m.id} className="flex items-center">
								{idx > 0 && (
									<span
										aria-hidden="true"
										className="relative z-10 mx-1.5 shrink-0 font-sans text-xl font-bold text-foreground sm:mx-2.5 sm:text-2xl"
									>
										+
									</span>
								)}
								<span
									className={`duel-orb relative block rounded-full ${isLeft ? "duel-orb--left" : "duel-orb--right"}`}
								>
									<NameOrb orbId={`duel-${m.id}`} name={formatDisplayName(m.name)} size={orbSize} />
									<img
										className="duel-headshot"
										src={PORTRAITS[portraitIndexFor(m.name)]?.src}
										alt=""
										width={headshotSize}
										height={headshotSize}
										decoding="async"
										style={{ width: headshotSize, height: headshotSize }}
									/>
								</span>
							</span>
						))}
					</span>
					{members.some((m) => m.pronunciation) && (
						<span className="-mt-1 text-sm tracking-wide text-foreground/70">
							{members
								.map((m) => m.pronunciation)
								.filter(Boolean)
								.map((p) => `/${p}/`)
								.join(" + ")}
						</span>
					)}
					{showCaption && (
						<span className="font-display text-xl leading-tight font-extrabold text-balance text-foreground sm:text-3xl">
							{label}
						</span>
					)}
					<span className="flex w-full max-w-[34ch] flex-col gap-1">
						{members.map((m) =>
							m.description ? (
								<span
									key={m.id}
									className={`text-sm leading-snug text-pretty text-foreground/85 sm:line-clamp-3 sm:text-base ${isPairMatch ? "duel-desc--pair line-clamp-1" : "line-clamp-3"}`}
								>
									{isPairMatch && (
										<strong className="font-semibold text-foreground">
											{formatDisplayName(m.name)}:{" "}
										</strong>
									)}
									{m.description}
								</span>
							) : null,
						)}
					</span>
					<span className="-mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm empty:hidden sm:-mt-2">
						{typeof elo === "number" && !isMobile && (
							<span className="tabular-nums text-foreground/65">Elo {Math.round(elo)}</span>
						)}
						{streak >= 2 && (
							<span className="streak-chip inline-flex items-center gap-1 font-semibold">
								<Flame className="size-4" aria-hidden="true" />
								<span className="tabular-nums">{streak}</span> wins in a row
							</span>
						)}
					</span>
				</motion.span>
				{isWinner && (
					<span className="ballot-stamp" aria-hidden="true">
						Ballot cast
					</span>
				)}
			</button>
			<div className="pointer-events-none absolute inset-x-0 top-7 z-10 hidden items-center justify-center gap-1.5 sm:flex">
				<span
					className={`stage-cue inline-flex items-center gap-1.5 text-sm font-semibold ${tone}`}
				>
					{isWinner ? (
						<>
							<Check className="size-4" aria-hidden="true" /> Your pick
						</>
					) : isLeft ? (
						<>
							<SideArrow className="size-4" aria-hidden="true" />
							<span>Stage left</span>
						</>
					) : (
						<>
							<span>Stage right</span>
							<SideArrow className="size-4" aria-hidden="true" />
						</>
					)}
				</span>
				<SpeakButton name={speakable} className="pointer-events-auto" />
			</div>
			<SpeakButton name={speakable} className="absolute top-2 right-2 z-10 sm:hidden" />
		</div>
	);
}

function BracketProgress({
	matchNumber,
	totalMatches,
	progress,
}: {
	matchNumber: number;
	totalMatches: number;
	progress: number;
}) {
	const useTicks = totalMatches > 1 && totalMatches <= MAX_TICKS;
	return (
		<div
			className={
				useTicks
					? "flex w-full gap-1"
					: "h-1.5 w-full overflow-hidden rounded-full bg-foreground/12"
			}
			role="progressbar"
			aria-label="Bracket progress"
			aria-valuenow={Math.round(progress)}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuetext={`Match ${matchNumber} of ${totalMatches}`}
		>
			{useTicks ? (
				Array.from({ length: totalMatches }, (_, i) => (
					<span
						key={i}
						className={`bracket-tick ${i < matchNumber - 1 ? "is-done" : i === matchNumber - 1 ? "is-current" : ""}`}
					/>
				))
			) : (
				<div
					className="h-full rounded-full bg-primary transition-[width] duration-300 ease-[var(--ease-out-expo)]"
					style={{ width: `${Math.max(4, progress)}%` }}
				/>
			)}
		</div>
	);
}

export function DuelStage(props: DuelStageProps) {
	const headingRef = useRef<HTMLHeadingElement>(null);
	const [confirmingExit, setConfirmingExit] = useState(false);
	useEffect(() => {
		headingRef.current?.focus({ preventScroll: true });
	}, []);
	useEffect(() => {
		if (!confirmingExit) {
			return;
		}
		const timer = window.setTimeout(() => setConfirmingExit(false), EXIT_CONFIRM_MS);
		return () => window.clearTimeout(timer);
	}, [confirmingExit]);

	const { votingSide, isVoting } = props;
	// Hold the voted pair on screen for the winner/loser beat, then let the next pair step in.
	const shownRef = useRef({
		left: props.left,
		right: props.right,
		leftElo: props.leftElo,
		rightElo: props.rightElo,
		isPairMatch: props.isPairMatch,
	});
	if (votingSide === null) {
		shownRef.current = {
			left: props.left,
			right: props.right,
			leftElo: props.leftElo,
			rightElo: props.rightElo,
			isPairMatch: props.isPairMatch,
		};
	}
	const shown = shownRef.current;
	const roundLabel = getRoundLabel(props.round, props.bracketStage);
	// Votes left, counting the one on screen.
	const remaining = Math.max(1, props.totalMatches - props.matchNumber + 1);
	const matchKey = `${shown.left.map((m) => m.id).join("+")}:${shown.right.map((m) => m.id).join("+")}`;
	// Exiting throws away every vote so far, so the first tap only arms the button.
	const handleExit = () => {
		if (!confirmingExit) {
			setConfirmingExit(true);
			return;
		}
		setConfirmingExit(false);
		props.onExit();
	};
	return (
		<section aria-labelledby="duel-heading" className="flex min-h-0 flex-1 flex-col">
			<div className="duel-head flex flex-col gap-2.5 px-4 pt-4 sm:px-7 sm:pt-5">
				<div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
					<h2
						id="duel-heading"
						ref={headingRef}
						tabIndex={-1}
						className="intertitle-heading font-display text-xl font-bold text-foreground focus:outline-none sm:text-2xl"
					>
						<motion.span
							key={roundLabel}
							className="inline-block"
							initial={{ opacity: 0, y: -8 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
						>
							{roundLabel}
						</motion.span>
					</h2>
					<div className="flex items-center gap-2 text-sm">
						{props.isPairMatch && (
							<span className="whitespace-nowrap text-xs font-bold tracking-wide text-secondary uppercase">
								<span className="max-sm:hidden">Pair match (2v2)</span>
								<span className="sm:hidden">Pairs (2v2)</span>
							</span>
						)}
						<span className="whitespace-nowrap font-semibold tabular-nums text-foreground/90">
							Match {props.matchNumber} of {props.totalMatches}
							<span className="font-normal text-foreground/75">
								{" "}
								· {remaining === 1 ? "last vote" : `${remaining} to go`}
							</span>
						</span>
						<button
							type="button"
							onClick={props.onOpenBracket}
							aria-haspopup="dialog"
							className={btnQuietCompact}
						>
							<Network className="size-4" aria-hidden="true" /> Bracket
						</button>
					</div>
				</div>
				<BracketProgress
					matchNumber={props.matchNumber}
					totalMatches={props.totalMatches}
					progress={props.progress}
				/>
			</div>

			<div className="dock-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 py-3 sm:px-7 sm:py-5">
				<div
					className="duel-arena intertitle-frame relative flex min-h-full flex-1 flex-col items-stretch sm:flex-row sm:gap-5"
					data-heat={props.heat}
				>
					{!props.isMobile && <ArenaCallout callout={props.callout} placement="marquee" />}
					<span className="duel-arena__divider max-sm:hidden" aria-hidden="true" />
					<DuelSide
						side="left"
						members={shown.left}
						matchKey={matchKey}
						elo={shown.leftElo}
						isPairMatch={shown.isPairMatch}
						isWinner={votingSide === "left"}
						isLoser={votingSide === "right"}
						disabled={isVoting}
						isMobile={props.isMobile}
						streak={props.leftStreak}
						onVote={() => props.onVote("left")}
					/>
					{/* Phones: the seal sits in its own band between the stacked sides, clear of both. */}
					<div className="duel-vs-slot pointer-events-none relative z-20 flex shrink-0 items-center justify-center max-sm:h-14 sm:absolute sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2">
						<span
							aria-hidden="true"
							className={`duel-vs size-14 sm:size-20 ${votingSide === "left" ? "is-left" : votingSide === "right" ? "is-right" : ""}`}
						>
							<svg
								className="duel-vs__seal"
								viewBox="0 0 100 100"
								aria-hidden="true"
								focusable="false"
							>
								<polygon points={VS_STAR} />
								<circle cx="50" cy="50" r="27" />
								<circle cx="50" cy="50" r="23" />
							</svg>
							<span className="duel-vs__text font-display">vs.</span>
						</span>
						{props.isMobile && <ArenaCallout callout={props.callout} placement="seal" />}
					</div>
					<DuelSide
						side="right"
						members={shown.right}
						matchKey={matchKey}
						elo={shown.rightElo}
						isPairMatch={shown.isPairMatch}
						isWinner={votingSide === "right"}
						isLoser={votingSide === "left"}
						disabled={isVoting}
						isMobile={props.isMobile}
						streak={props.rightStreak}
						onVote={() => props.onVote("right")}
					/>
				</div>
			</div>

			{props.queue.length > 0 &&
				(() => {
					const maxShown = props.isMobile ? 2 : 5;
					const shownQueue = props.queue.slice(0, maxShown);
					const extra = props.queue.length - shownQueue.length;
					return (
						<div className="duel-queue px-4 pb-1.5 sm:px-7 sm:pb-2">
							<p
								className="duel-queue__list flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-sm text-foreground/75"
								aria-label={`Up next: ${props.queue.map((q) => formatDisplayName(q.name)).join(", ")}`}
							>
								<span className="font-semibold text-foreground/90">Up next:</span>
								<span>{shownQueue.map((q) => formatDisplayName(q.name)).join(", ")}</span>
								{extra > 0 && (
									<span className="tabular-nums text-foreground/60">+{extra} more</span>
								)}
							</p>
						</div>
					);
				})()}

			<div className="flex items-center justify-between gap-2 px-4 py-2 sm:px-7 sm:py-2.5">
				<span className="keyboard-hint text-sm text-foreground/80 max-sm:hidden">
					Press <kbd className="kbd">←</kbd> / <kbd className="kbd">→</kbd> to vote,{" "}
					<kbd className="kbd">U</kbd> to undo
				</span>
				<div className="grid flex-1 grid-cols-2 gap-2 sm:flex sm:flex-none">
					<button
						type="button"
						onClick={props.onUndo}
						disabled={!props.canUndo}
						className={btnGhost}
						aria-keyshortcuts="u"
						title={props.canUndo ? "Undo last vote (U)" : "Nothing to undo yet"}
					>
						<Undo2 className="size-4" aria-hidden="true" /> Undo
					</button>
					<button
						type="button"
						onClick={handleExit}
						className={`${btnDanger} ${confirmingExit ? "text-destructive underline underline-offset-4" : ""}`}
					>
						<X className="size-4" aria-hidden="true" />
						{confirmingExit ? "Tap again to exit" : "Exit bracket"}
					</button>
					<span className="sr-only" aria-live="polite">
						{confirmingExit ? "Exiting discards your votes so far. Press again to confirm." : ""}
					</span>
				</div>
			</div>
		</section>
	);
}
