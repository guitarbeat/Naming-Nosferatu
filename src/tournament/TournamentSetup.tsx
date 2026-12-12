import { useMutation, useQuery } from "@tanstack/react-query";
import type React from "react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DriftWall, type DriftWallItem } from "@/components/DriftWall";
import { Button, Loading } from "@/components/UiPrimitives";
import { AppHeader } from "@/components/ui/AppHeader";
import { DuelStage } from "@/components/ui/DuelStage";
import { NameBrowser } from "@/components/ui/NameBrowser";
import { PicksPanel } from "@/components/ui/PicksPanel";
import { ResultsPanel } from "@/components/ui/ResultsPanel";
import { useTimedState } from "@/hooks/useCommonHooks";
import { useTournamentState } from "@/hooks/useTournamentState";
import { namesQueryOptions, ratingsAPI, SUPABASE_UNAVAILABLE_MSG } from "@/lib/api";
import {
	DEFAULT_SAMPLE_NAMES,
	formatDisplayName,
	getLockedNames,
	getVisibleNames,
	hapticNavTap,
	hapticVoteTap,
	isNameLocked,
	normalizeRatingsWithStats,
} from "@/lib/utils";
import useAppStore, { useTournamentSetupState } from "@/store";
import type { NameItem, RatingData } from "@/types";
import { TournamentArena } from "./TournamentArena";
import {
	createIdToNameMap,
	extractMatchData,
	getMatchSideId,
	normalizeParticipant,
} from "./tournamentEngine";

/* ==========================================================================
   SYNTHESIZED WEB AUDIO FEEDBACK (ZERO-DEPENDENCY GAME CHIMES)
   ========================================================================== */

let sharedAudioCtx: AudioContext | null = null;

function playSanctuaryTone(kind: "select" | "start" | "vote" | "undo" | "champion") {
	if (typeof window === "undefined") {
		return;
	}
	try {
		const AudioCtor =
			window.AudioContext ||
			(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtor) {
			return;
		}
		if (!sharedAudioCtx) {
			sharedAudioCtx = new AudioCtor();
		}
		const ctx = sharedAudioCtx;
		if (ctx.state === "suspended") {
			void ctx.resume();
		}
		const now = ctx.currentTime;

		const playNote = (
			freq: number,
			startOffset: number,
			duration: number,
			gainPeak = 0.045,
			type: OscillatorType = "sine",
		) => {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = type;
			osc.frequency.setValueAtTime(freq, now + startOffset);
			gain.gain.setValueAtTime(0.0001, now + startOffset);
			gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.018);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(now + startOffset);
			osc.stop(now + startOffset + duration + 0.02);
		};

		if (kind === "select") {
			playNote(523.25, 0, 0.14, 0.035, "sine");
			playNote(659.25, 0.045, 0.16, 0.03, "triangle");
		} else if (kind === "start") {
			playNote(440, 0, 0.18, 0.04, "triangle");
			playNote(554.37, 0.06, 0.2, 0.04, "triangle");
			playNote(659.25, 0.12, 0.28, 0.048, "sine");
		} else if (kind === "vote") {
			playNote(587.33, 0, 0.14, 0.045, "triangle");
			playNote(880, 0.05, 0.22, 0.042, "sine");
		} else if (kind === "undo") {
			playNote(587.33, 0, 0.12, 0.035, "sine");
			playNote(440, 0.05, 0.16, 0.035, "sine");
		} else if (kind === "champion") {
			playNote(523.25, 0, 0.22, 0.048, "triangle");
			playNote(659.25, 0.08, 0.24, 0.048, "triangle");
			playNote(783.99, 0.16, 0.28, 0.05, "triangle");
			playNote(1046.5, 0.25, 0.45, 0.055, "sine");
		}
	} catch {
		// Ignore audio context restrictions
	}
}

/* ==========================================================================
   1. TOURNAMENT STATUS WIDGET (RETAINED FOR EXTERNAL CONSUMERS)
   ========================================================================== */

export type { TournamentStatusWidgetProps } from "@/components/ui/TournamentStatusWidget";
export { TournamentStatusWidget } from "@/components/ui/TournamentStatusWidget";

/* ==========================================================================
   2. CONTINUOUS FLOATING ARENA & EXPANDING SANCTUARY STAGE
   ========================================================================== */

export const NameSelector = memo(function NameSelector({
	onTournamentComplete,
}: {
	onTournamentComplete?: (ratings: Record<string, RatingData>) => void;
}) {
	const isAdmin = useAppStore((state) => state.user.isAdmin);
	const userName = useAppStore((state) => state.user.name);
	const storeSelectedNames = useAppStore((state) => state.tournament.selectedNames);
	const storeTournamentNames = useAppStore((state) => state.tournament.names);
	const tournamentActions = useAppStore((state) => state.tournamentActions);

	const namesQuery = useQuery({ ...namesQueryOptions(isAdmin), retry: 2 });
	const error =
		namesQuery.error instanceof Error
			? namesQuery.error.message
			: namesQuery.error
				? "Failed to load names"
				: null;
	const isSupabaseUnavailable = error === SUPABASE_UNAVAILABLE_MSG;
	const names =
		namesQuery.data?.names && namesQuery.data.names.length > 0
			? namesQuery.data.names
			: DEFAULT_SAMPLE_NAMES;
	const isLoading = namesQuery.isPending && !namesQuery.data;

	const [isMobile, setIsMobile] = useState(false);
	useEffect(() => {
		if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
			return;
		}
		const mq = window.matchMedia("(max-width: 639px)");
		setIsMobile(mq.matches);
		const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
		mq.addEventListener?.("change", onChange);
		return () => mq.removeEventListener?.("change", onChange);
	}, []);

	const selectedIds = useMemo(
		() => new Set(storeSelectedNames.map((item) => String(item.id))),
		[storeSelectedNames],
	);
	const namesById = useMemo(() => createIdToNameMap(names), [names]);
	const availableNames = useMemo(() => getVisibleNames(names), [names]);
	const lockedInNames = useMemo(() => getLockedNames(names), [names]);
	const lockedIds = useMemo(() => new Set(lockedInNames.map((n) => String(n.id))), [lockedInNames]);

	const activeTournamentNames = useMemo(
		() =>
			storeTournamentNames && storeTournamentNames.length >= 2
				? getVisibleNames(storeTournamentNames)
				: [],
		[storeTournamentNames],
	);
	const isTournamentActive = activeTournamentNames.length >= 2;

	const ts = useTournamentState(activeTournamentNames, userName || undefined);
	const { value: votingSide, setTimed: setVotingSide } = useTimedState<"left" | "right" | null>(
		null,
	);
	const [browserOpen, setBrowserOpen] = useState(false);
	const [restartPending, setRestartPending] = useState(false);

	const hasNotifiedCompleteRef = useRef(false);
	useEffect(() => {
		if (!isTournamentActive || !ts.isComplete || ts.totalMatches === 0) {
			hasNotifiedCompleteRef.current = false;
			return;
		}
		if (!hasNotifiedCompleteRef.current) {
			hasNotifiedCompleteRef.current = true;
			playSanctuaryTone("champion");
			onTournamentComplete?.(normalizeRatingsWithStats(ts.ratings));
		}
	}, [isTournamentActive, ts.isComplete, ts.totalMatches, ts.ratings, onTournamentComplete]);

	useEffect(() => {
		if (lockedInNames.length === 0) {
			return;
		}
		const missingLocked = lockedInNames.filter((n) => !selectedIds.has(String(n.id)));
		if (missingLocked.length > 0) {
			tournamentActions.setSelection([...storeSelectedNames, ...missingLocked]);
		}
	}, [lockedInNames, storeSelectedNames, tournamentActions, selectedIds]);

	const handleToggleName = useCallback(
		(nameId: string) => {
			if (isTournamentActive && !ts.isComplete) {
				return;
			}
			if (ts.isComplete) {
				ts.handleQuit();
			}
			const nameItem = namesById.get(String(nameId));
			if (!nameItem || isNameLocked(nameItem)) {
				return;
			}
			hapticNavTap();
			playSanctuaryTone("select");
			const nextSelection = selectedIds.has(String(nameId))
				? storeSelectedNames.filter((n) => String(n.id) !== String(nameId))
				: [...storeSelectedNames, nameItem];
			tournamentActions.setSelection(nextSelection);
		},
		[isTournamentActive, ts, namesById, selectedIds, storeSelectedNames, tournamentActions],
	);

	const handleItemClick = useCallback(
		(item: DriftWallItem) => handleToggleName(item.id),
		[handleToggleName],
	);

	const addToSelection = useCallback(
		(ids: string[]) => {
			if (isTournamentActive && !ts.isComplete) {
				return;
			}
			const additions: NameItem[] = [];
			const seen = new Set(selectedIds);
			for (const id of ids) {
				const nameItem = namesById.get(String(id));
				if (nameItem && !isNameLocked(nameItem) && !seen.has(String(nameItem.id))) {
					seen.add(String(nameItem.id));
					additions.push(nameItem);
				}
			}
			if (additions.length > 0) {
				hapticNavTap();
				playSanctuaryTone("select");
				tournamentActions.setSelection([...storeSelectedNames, ...additions]);
			}
		},
		[
			isTournamentActive,
			ts.isComplete,
			namesById,
			selectedIds,
			storeSelectedNames,
			tournamentActions,
		],
	);

	const handleBatchSelectNames = useCallback(
		(captured: DriftWallItem[]) => addToSelection(captured.map((c) => c.id)),
		[addToSelection],
	);

	const handleSelectAll = useCallback(
		() => addToSelection(availableNames.map((n) => String(n.id))),
		[addToSelection, availableNames],
	);

	const handleClearSelection = useCallback(() => {
		tournamentActions.setSelection(storeSelectedNames.filter((n) => isNameLocked(n)));
	}, [storeSelectedNames, tournamentActions]);

	const handleStartSelected = useCallback(() => {
		if (storeSelectedNames.length >= 2) {
			hapticNavTap();
			playSanctuaryTone("start");
			tournamentActions.setNames(storeSelectedNames);
		}
	}, [storeSelectedNames, tournamentActions]);

	// "New Bracket" from results: quit, then start fresh once the old bracket has unmounted.
	useEffect(() => {
		if (restartPending && !isTournamentActive) {
			setRestartPending(false);
			handleStartSelected();
		}
	}, [restartPending, isTournamentActive, handleStartSelected]);

	const handlePlayAgain = useCallback(() => {
		ts.handleQuit();
		setRestartPending(true);
	}, [ts]);

	const onVoteSide = useCallback(
		(side: "left" | "right") => {
			if (!isTournamentActive || !ts.currentMatch || ts.isVoting) {
				return;
			}
			hapticVoteTap(15);
			playSanctuaryTone("vote");
			setVotingSide(side, 290);
			const leftId = getMatchSideId(ts.currentMatch, "left");
			const rightId = getMatchSideId(ts.currentMatch, "right");
			ts.handleVoteWithAnimation(
				side === "left" ? leftId : rightId,
				side === "left" ? rightId : leftId,
			);
		},
		[isTournamentActive, ts, setVotingSide],
	);

	const handleUndoMove = useCallback(() => {
		if (!isTournamentActive || !ts.canUndo) {
			return;
		}
		hapticNavTap();
		playSanctuaryTone("undo");
		ts.handleUndo();
	}, [isTournamentActive, ts]);

	const handleExitTournament = useCallback(() => {
		hapticNavTap();
		ts.handleQuit();
	}, [ts]);

	// Keyboard voting: ← / → vote, U undoes. Works immediately after Start (no click needed).
	useEffect(() => {
		if (!isTournamentActive || ts.isComplete) {
			return;
		}
		const handleKeyDown = (e: KeyboardEvent) => {
			if (ts.isVoting || browserOpen || e.metaKey || e.ctrlKey || e.altKey) {
				return;
			}
			const target = e.target as HTMLElement | null;
			if (
				target &&
				(target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
			) {
				return;
			}
			if (e.key === "ArrowLeft" && ts.currentMatch) {
				e.preventDefault();
				onVoteSide("left");
			} else if (e.key === "ArrowRight" && ts.currentMatch) {
				e.preventDefault();
				onVoteSide("right");
			} else if ((e.key === "u" || e.key === "U") && ts.canUndo) {
				e.preventDefault();
				handleUndoMove();
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [
		isTournamentActive,
		ts.isVoting,
		ts.currentMatch,
		ts.isComplete,
		ts.canUndo,
		browserOpen,
		onVoteSide,
		handleUndoMove,
	]);

	const tournamentRosterIds = useMemo(
		() => new Set(activeTournamentNames.map((n) => String(n.id))),
		[activeTournamentNames],
	);

	const eliminatedNameIds = useMemo(() => {
		const set = new Set<string>();
		if (!isTournamentActive) {
			return set;
		}
		const teamsById = new Map(ts.teams.map((t) => [t.id, t]));
		for (const rec of ts.matchHistory) {
			if (!rec?.loser) {
				continue;
			}
			const losingTeam = teamsById.get(String(rec.loser));
			if (losingTeam) {
				for (const memberId of losingTeam.memberIds) {
					set.add(String(memberId));
				}
			} else {
				set.add(String(rec.loser));
			}
		}
		return set;
	}, [isTournamentActive, ts.matchHistory, ts.teams]);

	const duel = useMemo(() => {
		if (!isTournamentActive || ts.isComplete || !ts.currentMatch) {
			return null;
		}
		const toMembers = (ids: (string | number)[], fallbackName: string, desc?: string) =>
			ids.map((id) => {
				const n = namesById.get(String(id));
				return {
					id: String(id),
					name: n?.name ?? fallbackName,
					description: n?.description ?? desc,
				};
			});
		const left = normalizeParticipant(ts.currentMatch.left);
		const right = normalizeParticipant(ts.currentMatch.right);
		const m = extractMatchData(ts.currentMatch);
		const inDuel = new Set([...left.memberIds, ...right.memberIds].map(String));
		const queue = activeTournamentNames
			.filter((n) => !eliminatedNameIds.has(String(n.id)) && !inDuel.has(String(n.id)))
			.map((n) => ({ id: String(n.id), name: n.name }));
		return {
			left: toMembers(left.memberIds, m.leftName, m.leftDescription),
			right: toMembers(right.memberIds, m.rightName, m.rightDescription),
			leftElo: ts.ratings[m.leftId] ?? ts.ratings[String(left.memberIds[0])],
			rightElo: ts.ratings[m.rightId] ?? ts.ratings[String(right.memberIds[0])],
			isPair: left.memberIds.length > 1 || right.memberIds.length > 1,
			queue,
		};
	}, [
		isTournamentActive,
		ts.isComplete,
		ts.currentMatch,
		ts.ratings,
		namesById,
		activeTournamentNames,
		eliminatedNameIds,
	]);

	// Final standings: champion first, then by how late each name was eliminated, then Elo.
	const results = useMemo(() => {
		if (!isTournamentActive || !ts.isComplete || ts.matchHistory.length === 0) {
			return null;
		}
		const teamsById = new Map(ts.teams.map((t) => [t.id, t]));
		const membersOf = (id: string) => teamsById.get(id)?.memberIds.map(String) ?? [id];
		const finalRecord = ts.matchHistory[ts.matchHistory.length - 1];
		const champIds = new Set(finalRecord?.winner ? membersOf(String(finalRecord.winner)) : []);
		const lossIndex = new Map<string, number>();
		ts.matchHistory.forEach((rec, idx) => {
			if (rec?.loser) {
				for (const id of membersOf(String(rec.loser))) {
					lossIndex.set(id, idx);
				}
			}
		});
		const groupKey = (id: string) =>
			champIds.has(id) ? Number.POSITIVE_INFINITY : (lossIndex.get(id) ?? -1);
		const participants = activeTournamentNames.map((n) => {
			const id = String(n.id);
			return {
				id,
				name: n.name,
				description: n.description,
				elo: ts.ratings[id] ?? n.rating ?? 1500,
				key: groupKey(id),
			};
		});
		participants.sort((a, b) => (b.key === a.key ? b.elo - a.elo : b.key - a.key));
		const rows = participants.map((p) => ({
			id: p.id,
			name: p.name,
			description: p.description,
			elo: p.elo,
			rank: 1 + participants.filter((q) => q.key > p.key).length,
		}));
		return { rows, champions: rows.filter((r) => champIds.has(r.id)) };
	}, [
		isTournamentActive,
		ts.isComplete,
		ts.matchHistory,
		ts.teams,
		ts.ratings,
		activeTournamentNames,
	]);

	const driftWallItems = useMemo<DriftWallItem[]>(
		() =>
			availableNames.map((nameItem) => {
				const id = String(nameItem.id);
				const inBracket = isTournamentActive && tournamentRosterIds.has(id);
				return {
					id,
					title: formatDisplayName(nameItem.name),
					subtitle:
						nameItem.description ||
						(nameItem.pronunciation ? `/${nameItem.pronunciation}/` : undefined),
					selected: isTournamentActive
						? ts.isComplete
							? inBracket
							: inBracket && !eliminatedNameIds.has(id)
						: selectedIds.has(id),
					locked: isNameLocked(nameItem),
				};
			}),
		[
			availableNames,
			isTournamentActive,
			tournamentRosterIds,
			eliminatedNameIds,
			selectedIds,
			ts.isComplete,
		],
	);

	const picks = useMemo(
		() => storeSelectedNames.map((n) => namesById.get(String(n.id)) ?? n),
		[storeSelectedNames, namesById],
	);

	if (isLoading) {
		return (
			<div className="w-full min-h-screen flex items-center justify-center">
				<Loading variant="spinner" text="Loading contenders..." />
			</div>
		);
	}

	if (error && !isSupabaseUnavailable && availableNames.length === 0) {
		return (
			<div className="w-full min-h-screen flex flex-col items-center justify-center text-center px-4">
				<div className="p-6 rounded-3xl bg-destructive/10 border border-destructive/20 max-w-md space-y-4">
					<h2 className="font-display text-xl font-bold text-foreground">
						Could not load shortlist
					</h2>
					<p className="text-sm text-muted-foreground leading-relaxed">{error}</p>
					<Button onClick={() => void namesQuery.refetch()} variant="outline" size="small">
						Try Again
					</Button>
				</div>
			</div>
		);
	}

	const phase: "setup" | "duel" | "results" = isTournamentActive
		? ts.isComplete
			? "results"
			: "duel"
		: "setup";

	let dock: React.ReactNode;
	if (phase === "results" && results) {
		dock = (
			<ResultsPanel
				champions={results.champions}
				rows={results.rows}
				totalMatches={ts.totalMatches}
				isMobile={isMobile}
				onPlayAgain={handlePlayAgain}
				onBackToPicks={handleExitTournament}
			/>
		);
	} else if (phase === "duel" && duel) {
		dock = (
			<DuelStage
				round={ts.round}
				bracketStage={ts.bracketStage}
				matchNumber={ts.matchNumber}
				totalMatches={ts.totalMatches}
				progress={ts.progress}
				isPairMatch={duel.isPair}
				left={duel.left}
				right={duel.right}
				leftElo={duel.leftElo}
				rightElo={duel.rightElo}
				votingSide={votingSide}
				isVoting={ts.isVoting}
				queue={duel.queue}
				canUndo={ts.canUndo}
				isMobile={isMobile}
				onVote={onVoteSide}
				onUndo={handleUndoMove}
				onExit={handleExitTournament}
			/>
		);
	} else if (phase === "setup") {
		dock = (
			<PicksPanel
				picks={picks}
				lockedIds={lockedIds}
				onRemove={handleToggleName}
				onClear={handleClearSelection}
				onBrowse={() => setBrowserOpen(true)}
				onStart={handleStartSelected}
			/>
		);
	} else {
		dock = (
			<div className="flex flex-1 items-center justify-center p-6">
				<Loading variant="spinner" text="Setting up matches..." />
			</div>
		);
	}

	return (
		<div className="relative w-full min-h-screen overflow-hidden select-none flex flex-col">
			<div className="absolute inset-0 w-full h-full overflow-hidden">
				<DriftWall
					items={driftWallItems}
					header={<AppHeader phase={phase} />}
					dock={dock}
					mode={phase === "setup" ? "dock" : "stage"}
					pulseKey={phase === "setup" ? selectedIds.size : `${phase}-${ts.matchNumber}`}
					onItemClick={handleItemClick}
					onItemsBatchSelect={handleBatchSelectNames}
					speed={22}
					gap={22}
					className="w-full h-full"
				/>
			</div>
			<NameBrowser
				open={browserOpen && phase !== "duel"}
				names={availableNames}
				selectedIds={selectedIds}
				lockedIds={lockedIds}
				onToggle={handleToggleName}
				onSelectAll={handleSelectAll}
				onClear={handleClearSelection}
				onClose={() => setBrowserOpen(false)}
			/>
		</div>
	);
});

export { TournamentArena };

/* ==========================================================================
   3. TOURNAMENT SETUP CONTAINER
   ========================================================================== */

export function TournamentSetup() {
	const { isComplete, ratings, userId, userName } = useTournamentSetupState();
	const tournamentActions = useAppStore((s) => s.tournamentActions);
	const hasSavedRef = useRef(false);

	const saveRatingsMutation = useMutation({
		mutationFn: ({ userId, ratings }: { userId: string; ratings: Record<string, RatingData> }) =>
			ratingsAPI.saveRatings(userId, ratings, userName || undefined),
		onError: (error) => {
			console.error("Tournament ratings save failed:", error);
		},
	});

	useEffect(() => {
		if (!isComplete) {
			hasSavedRef.current = false;
			return;
		}
		if (hasSavedRef.current) {
			return;
		}
		if (Object.keys(ratings).length > 0) {
			hasSavedRef.current = true;
			const effectiveUserId = userId || userName || "anonymous";
			saveRatingsMutation.mutate({
				userId: effectiveUserId,
				ratings: normalizeRatingsWithStats(ratings),
			});
		}
	}, [isComplete, ratings, userId, userName, saveRatingsMutation.mutate]);

	const handleArenaComplete = useCallback(
		(completedRatings: Record<string, RatingData>) => {
			tournamentActions.completeTournament(completedRatings);
		},
		[tournamentActions],
	);

	return (
		<div className="w-full flex flex-col flex-1 min-h-screen">
			<NameSelector onTournamentComplete={handleArenaComplete} />
		</div>
	);
}
