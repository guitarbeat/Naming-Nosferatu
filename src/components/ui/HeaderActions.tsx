import { Lightbulb, Trophy, Volume2, VolumeX } from "lucide-react";
import { usePresence } from "@/hooks/usePresence";
import { setSoundMuted, useSoundMuted } from "@/lib/sound";
import { useAppDialogs } from "@/store/dialogs";
import { LeaderboardDialog } from "./LeaderboardDialog";
import { SuggestNameDialog } from "./SuggestNameDialog";

const iconBtn =
	"flex size-10 items-center justify-center rounded-full border border-foreground/20 bg-background/75 text-foreground backdrop-blur-md transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary pointer-coarse:size-11";

export function HeaderActions() {
	const muted = useSoundMuted();
	const show = useAppDialogs((s) => s.show);
	const live = usePresence();
	return (
		<div className="pointer-events-auto flex items-center gap-1.5">
			{live > 1 && (
				<span
					className="flex h-8 items-center gap-1.5 rounded-full border border-secondary/40 bg-background/75 px-2.5 text-xs font-semibold text-foreground backdrop-blur-md"
					title="People on the site right now"
				>
					<span className="presence-dot size-2 rounded-full bg-secondary" aria-hidden="true" />
					<span className="tabular-nums">{live}</span>
					<span className="max-sm:sr-only">voting now</span>
				</span>
			)}
			<button
				type="button"
				onClick={() => show("leaderboard")}
				aria-label="Global leaderboard"
				aria-haspopup="dialog"
				title="Global leaderboard"
				className={iconBtn}
			>
				<Trophy className="size-4" aria-hidden="true" />
			</button>
			<button
				type="button"
				onClick={() => show("suggest")}
				aria-label="Suggest a name"
				aria-haspopup="dialog"
				title="Suggest a name"
				className={iconBtn}
			>
				<Lightbulb className="size-4" aria-hidden="true" />
			</button>
			<button
				type="button"
				onClick={() => setSoundMuted(!muted)}
				aria-pressed={muted}
				aria-label={muted ? "Turn sound on" : "Mute sound"}
				title={muted ? "Sound off" : "Sound on"}
				className={iconBtn}
			>
				{muted ? (
					<VolumeX className="size-4 text-foreground/70" aria-hidden="true" />
				) : (
					<Volume2 className="size-4" aria-hidden="true" />
				)}
			</button>
			<LeaderboardDialog />
			<SuggestNameDialog />
		</div>
	);
}
