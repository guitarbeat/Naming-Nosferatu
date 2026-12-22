import { Lightbulb, Moon, Palette, Sun, Trophy, Volume2, VolumeX } from "lucide-react";
import { usePresence } from "@/hooks/usePresence";
import { setSoundMuted, useSoundMuted } from "@/lib/sound";
import {
	getNextThemeStyle,
	setTheme,
	setThemeStyle,
	THEME_STYLES,
	useTheme,
	useThemeStyle,
} from "@/lib/theme";
import { useAppDialogs } from "@/store/dialogs";
import { LeaderboardDialog } from "./LeaderboardDialog";
import { SuggestNameDialog } from "./SuggestNameDialog";

const iconBtn =
	"marquee-btn flex size-11 items-center justify-center rounded-[3px] text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function HeaderActions() {
	const muted = useSoundMuted();
	const show = useAppDialogs((s) => s.show);
	const live = usePresence();
	const theme = useTheme();
	const style = useThemeStyle();
	const nextTheme = theme === "day" ? "night" : "day";
	const themeLabel = nextTheme === "day" ? "Switch to day theme" : "Switch to night theme";
	const currentStyleMeta = THEME_STYLES.find((preset) => preset.id === style) ?? THEME_STYLES[0];
	const nextStyleMeta = getNextThemeStyle(style);
	const styleLabel = `Switch visual style to ${nextStyleMeta.label}`;

	return (
		<div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1">
			{live > 1 && (
				<span
					className="flex h-8 items-center gap-1.5 px-2 text-xs font-semibold text-foreground"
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
				aria-label="Mute sound"
				title="Mute sound"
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
				onClick={() => setThemeStyle(nextStyleMeta.id)}
				aria-label={styleLabel}
				title={`${currentStyleMeta.label} style — click for ${nextStyleMeta.label}`}
				className="marquee-btn style-toggle flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[3px] px-2 text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:px-2.5"
			>
				<Palette className="size-4 shrink-0" aria-hidden="true" />
				<span className="hidden sm:inline">{currentStyleMeta.shortLabel}</span>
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
