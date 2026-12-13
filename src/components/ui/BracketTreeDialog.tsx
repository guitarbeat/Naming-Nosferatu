import { Check, Crown } from "lucide-react";
import { useAppDialogs } from "@/store/dialogs";
import { getBracketStageLabel, getMatchSideId } from "@/tournament/tournamentEngine";
import type { MatchRecord } from "@/types";
import { SheetDialog } from "./SheetDialog";

interface BracketTreeDialogProps {
	history: MatchRecord[];
	current: { left: string; right: string } | null;
	round: number;
	totalRounds: number;
	isComplete: boolean;
	labelFor: (id: string) => string;
}

interface BracketMatch {
	key: string;
	left: string;
	right: string;
	winner: string | null;
	live: boolean;
}

function Slot({ label, state }: { label: string; state: "won" | "lost" | "open" }) {
	return (
		<span
			className={`flex min-h-9 items-center justify-between gap-2 px-3 text-sm ${state === "won" ? "font-bold text-foreground" : state === "lost" ? "text-foreground/55 line-through decoration-foreground/30" : "text-foreground"}`}
		>
			<span className="min-w-0 truncate">{label}</span>
			{state === "won" && <Check className="size-4 shrink-0 text-secondary" aria-label="won" />}
		</span>
	);
}

export function BracketTreeDialog({
	history,
	current,
	round,
	totalRounds,
	isComplete,
	labelFor,
}: BracketTreeDialogProps) {
	const open = useAppDialogs((s) => s.open === "bracket");
	const close = useAppDialogs((s) => s.close);

	const rounds = new Map<number, BracketMatch[]>();
	for (let r = 1; r <= Math.max(1, totalRounds); r++) {
		rounds.set(r, []);
	}
	history.forEach((rec, i) => {
		if (!rec?.match) {
			return;
		}
		const list = rounds.get(rec.roundNumber) ?? [];
		list.push({
			key: `m-${i}`,
			left: getMatchSideId(rec.match, "left"),
			right: getMatchSideId(rec.match, "right"),
			winner: rec.winner ? String(rec.winner) : null,
			live: false,
		});
		rounds.set(rec.roundNumber, list);
	});
	if (current && !isComplete) {
		const list = rounds.get(round) ?? [];
		list.push({ key: "live", left: current.left, right: current.right, winner: null, live: true });
		rounds.set(round, list);
	}
	const finalWinner = isComplete ? history[history.length - 1]?.winner : null;

	return (
		<SheetDialog open={open} onClose={close} titleId="bracket-heading" title="Bracket" wide={true}>
			<div className="flex flex-col gap-5 sm:grid sm:auto-cols-[minmax(12.5rem,1fr)] sm:grid-flow-col sm:gap-4 sm:overflow-x-auto sm:pb-2">
				{[...rounds.entries()].map(([r, matches]) => (
					<section key={r} aria-label={getBracketStageLabel(r, totalRounds)} className="min-w-0">
						<h3 className="mb-2 flex items-baseline justify-between text-sm font-semibold text-foreground/85">
							{getBracketStageLabel(r, totalRounds)}
							{r === round && !isComplete && (
								<span className="text-xs font-semibold text-primary">Now playing</span>
							)}
						</h3>
						<ul className="flex flex-col gap-2 sm:h-[calc(100%-1.75rem)] sm:justify-around">
							{matches.map((m) => (
								<li
									key={m.key}
									className={`divide-y divide-foreground/10 overflow-hidden rounded-[3px] border bg-background/50 ${m.live ? "border-primary/70" : "border-foreground/15"}`}
								>
									<Slot
										label={labelFor(m.left)}
										state={m.winner ? (m.winner === m.left ? "won" : "lost") : "open"}
									/>
									<Slot
										label={labelFor(m.right)}
										state={m.winner ? (m.winner === m.right ? "won" : "lost") : "open"}
									/>
								</li>
							))}
							{matches.length === 0 && (
								<li className="rounded-[3px] border border-dashed border-foreground/20 px-3 py-3 text-sm text-foreground/60">
									Waiting on earlier rounds
								</li>
							)}
						</ul>
					</section>
				))}
				{finalWinner && (
					<section aria-label="Champion" className="min-w-0 sm:self-center">
						<h3 className="mb-2 text-sm font-semibold text-foreground/85">Champion</h3>
						<p className="flex items-center gap-2 rounded-[3px] border border-primary/60 bg-primary/12 px-3 py-2.5 font-display text-lg font-bold text-foreground">
							<Crown className="size-5 shrink-0 text-primary" aria-hidden="true" />
							<span className="min-w-0 truncate">{labelFor(String(finalWinner))}</span>
						</p>
					</section>
				)}
			</div>
		</SheetDialog>
	);
}
