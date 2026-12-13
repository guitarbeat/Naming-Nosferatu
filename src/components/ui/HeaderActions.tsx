import { Lightbulb, Moon, Sun, Trophy, Volume2, VolumeX } from "lucide-react";
import { usePresence } from "@/hooks/usePresence";
import { setSoundMuted, useSoundMuted } from "@/lib/sound";
import { setTheme, useTheme } from "@/lib/theme";
import { useAppDialogs } from "@/store/dialogs";
import { LeaderboardDialog } from "./LeaderboardDialog";
import { SuggestNameDialog } from "./SuggestNameDialog";

const iconBtn =
	"marquee-btn flex size-10 items-center justify-center rounded-[3px] border border-foreground/20 bg-background/75 text-foreground transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary pointer-coarse:size-11";

export function HeaderActions() {
	const muted = useSoundMuted();
	const show = useAppDialogs((s) => s.show);
	const live = usePresence();
	const theme = useTheme();
	const nextTheme = theme === "day" ? "night" : "day";
	const themeLabel = nextTheme === "day" ? "Switch to day theme" : "Switch to night theme";
	return (
		<div className="pointer-events-auto flex items-center gap-1.5">
			{live > 1 && (
				<span
					className="ticket flex h-8 items-center gap-1.5 rounded-[3px] border border-secondary/40 bg-background/75 px-2.5 text-xs font-semibold text-foreground"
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
			<button
				type="button"
				onClick={() => setTheme(nextTheme)}
				aria-label={themeLabel}
				title={themeLabel}
				className={`${iconBtn} theme-toggle`}
			>
				{theme === "day" ? (
					<Moon className="size-4" aria-hidden="true" />
				) : (
					<Sun className="size-4" aria-hidden="true" />
				)}
			</button>
			<LeaderboardDialog />
			<SuggestNameDialog />
		</div>
	);
}
