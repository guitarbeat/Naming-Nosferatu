import { ArrowLeft, ArrowRight, Check, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NameOrb } from "@/components/GlassEffects";
import { formatDisplayName } from "@/lib/utils";
import { btnDanger, btnGhost } from "./dockStyles";

export interface DuelMember {
	id: string;
	name: string;
	description?: string;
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
}

/** How long "Exit bracket" stays armed for a confirming second tap. */
const EXIT_CONFIRM_MS = 4000;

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
	elo,
	isPairMatch,
	isWinner,
	dimmed,
	disabled,
	isMobile,
	onVote,
}: {
	side: "left" | "right";
	members: DuelMember[];
	elo?: number;
	isPairMatch: boolean;
	isWinner: boolean;
	dimmed: boolean;
	disabled: boolean;
	isMobile: boolean;
	onVote: () => void;
}) {
	const isLeft = side === "left";
	const label = members.map((m) => formatDisplayName(m.name)).join(" + ");
	const orbSize = isPairMatch ? (isMobile ? 54 : 128) : isMobile ? 112 : 176;
	const SideArrow = isLeft ? ArrowLeft : ArrowRight;
	return (
		<button
			type="button"
			onClick={onVote}
			disabled={disabled}
			aria-label={`Vote ${isLeft ? "left" : "right"}: ${label}`}
			aria-keyshortcuts={isLeft ? "ArrowLeft" : "ArrowRight"}
			className={`duel-side group relative flex min-w-0 flex-1 flex-col items-center gap-2 rounded-3xl border-2 px-1.5 py-3 text-center transition-[background-color,border-color,opacity,transform] duration-200 ease-[var(--ease-out-expo)] focus-visible:outline-none focus-visible:ring-4 sm:gap-3 sm:px-4 sm:py-5 ${
				isLeft
					? "border-primary/45 focus-visible:ring-primary/70 hover:border-primary hover:bg-primary/10"
					: "border-secondary/45 focus-visible:ring-secondary/70 hover:border-secondary hover:bg-secondary/10"
			} ${isWinner ? (isLeft ? "motion-safe:scale-[1.03] border-primary bg-primary/20" : "motion-safe:scale-[1.03] border-secondary bg-secondary/20") : "bg-background/35"} ${dimmed ? "opacity-50" : ""}`}
		>
			<span
				className={`inline-flex items-center gap-1 text-sm font-semibold ${isLeft ? "text-primary" : "text-secondary"}`}
			>
				{isWinner ? (
					<>
						<Check className="size-4" aria-hidden="true" /> Your pick
					</>
				) : isLeft ? (
					<>
						<SideArrow className="size-4" aria-hidden="true" /> Left
					</>
				) : (
					<>
						Right <SideArrow className="size-4" aria-hidden="true" />
					</>
				)}
			</span>
			<div className="relative flex items-center justify-center">
				{members.map((m, idx) => (
					<div key={m.id} className="flex items-center">
						{idx > 0 && (
							<span
								aria-hidden="true"
								className="relative z-10 -mx-1 flex size-6 shrink-0 items-center justify-center rounded-full border border-foreground/30 bg-background font-display text-base font-black text-foreground sm:mx-2 sm:size-8"
							>
								+
							</span>
						)}
						<div
							className={`duel-orb rounded-full ${isLeft ? "duel-orb--left" : "duel-orb--right"}`}
						>
							<NameOrb orbId={`duel-${m.id}`} name={formatDisplayName(m.name)} size={orbSize} />
						</div>
					</div>
				))}
			</div>
			<span className="font-display text-lg font-extrabold leading-tight text-balance text-foreground sm:text-2xl">
				{label}
			</span>
			<div className="flex w-full flex-col gap-0.5">
				{members.map((m) =>
					m.description ? (
						<span
							key={m.id}
							className="line-clamp-3 text-sm leading-snug text-pretty text-foreground/85"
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
			</div>
			{typeof elo === "number" && (
				<span className="rounded-full border border-foreground/20 bg-background/60 px-2.5 py-0.5 text-sm tabular-nums text-foreground/85">
					Elo {Math.round(elo)}
				</span>
			)}
		</button>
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
			<div className="flex flex-col gap-2 px-4 pt-3 sm:px-6 sm:pt-4">
				<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
					<h2
						id="duel-heading"
						ref={headingRef}
						tabIndex={-1}
						className="font-display text-lg font-bold text-foreground focus:outline-none sm:text-xl"
					>
						{getRoundLabel(props.round, props.bracketStage)}
					</h2>
					<div className="flex items-center gap-2 text-sm">
						{props.isPairMatch && (
							<span className="rounded-full border border-secondary/50 bg-secondary/15 px-2.5 py-0.5 text-xs font-semibold text-foreground">
								Pair match (2v2)
							</span>
						)}
						<span className="font-semibold tabular-nums text-foreground/90">
							Match {props.matchNumber} of {props.totalMatches}
						</span>
					</div>
				</div>
				<div
					className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/12"
					role="progressbar"
					aria-label="Bracket progress"
					aria-valuenow={Math.round(props.progress)}
					aria-valuemin={0}
					aria-valuemax={100}
				>
					<div
						className="h-full rounded-full bg-primary transition-[width] duration-300 ease-[var(--ease-out-expo)]"
						style={{ width: `${Math.max(4, props.progress)}%` }}
					/>
				</div>
			</div>

			<div className="dock-scroll flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-2.5 py-4 sm:px-6 sm:py-6">
				<div className="flex items-stretch gap-1.5 sm:gap-6">
					<DuelSide
						side="left"
						members={props.left}
						elo={props.leftElo}
						isPairMatch={props.isPairMatch}
						isWinner={votingSide === "left"}
						dimmed={votingSide === "right"}
						disabled={isVoting}
						isMobile={props.isMobile}
						onVote={() => props.onVote("left")}
					/>
					<div className="flex shrink-0 items-center">
						<span
							aria-hidden="true"
							className="flex size-8 items-center justify-center rounded-full border border-foreground/30 bg-background/90 font-display text-xs font-black text-foreground shadow-lg sm:size-12 sm:text-sm"
						>
							VS
						</span>
					</div>
					<DuelSide
						side="right"
						members={props.right}
						elo={props.rightElo}
						isPairMatch={props.isPairMatch}
						isWinner={votingSide === "right"}
						dimmed={votingSide === "left"}
						disabled={isVoting}
						isMobile={props.isMobile}
						onVote={() => props.onVote("right")}
					/>
				</div>
			</div>

			{props.queue.length > 0 && (
				<div className="px-4 pb-2 sm:px-6">
					<h3 className="mb-1.5 text-sm font-semibold text-foreground/85">
						Up next · {props.queue.length} waiting
					</h3>
					<ul
						className="dock-scroll flex gap-2 overflow-x-auto pb-1"
						aria-label="Names waiting for their match"
					>
						{props.queue.map((q) => (
							<li
								key={q.id}
								className="shrink-0 rounded-full border border-primary/35 bg-background/60 px-3 py-1 text-sm font-semibold text-foreground"
							>
								{formatDisplayName(q.name)}
							</li>
						))}
					</ul>
				</div>
			)}

			<div className="flex items-center justify-between gap-2 border-t border-foreground/12 bg-background/45 px-4 py-2.5 sm:px-6">
				<span className="keyboard-hint text-sm text-foreground/80">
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
						className={`${btnDanger} ${confirmingExit ? "border-destructive bg-destructive/30" : ""}`}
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
