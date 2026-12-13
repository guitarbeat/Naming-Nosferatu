import { Check, User, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { PORTRAIT_AVATAR } from "@/lib/portraits";
import useAppStore from "@/store";
import { HeaderActions } from "./HeaderActions";
import { PortraitLightbox, usePortraitViewer } from "./PortraitLightbox";

interface AppHeaderProps {
	phase: "setup" | "duel" | "results";
}

const INSTRUCTIONS: Record<AppHeaderProps["phase"], string> = {
	setup: "Tap floating names to pick them, tap a pick to remove, then Start a bracket.",
	duel: "Pick the name you like more.",
	results: "Bracket complete. Play it again or change your picks.",
};

/** Phones get a two-line version; the duel and results screens carry their own headings there. */
const PHONE_INSTRUCTIONS: Record<AppHeaderProps["phase"], string> = {
	setup: "Tap names to pick them. Tap a pick to drop it.",
	duel: INSTRUCTIONS.duel,
	results: INSTRUCTIONS.results,
};

function PlayerNamePill({ editable }: { editable: boolean }) {
	const userName = useAppStore((s) => s.user.name);
	const login = useAppStore((s) => s.userActions.login);
	const logout = useAppStore((s) => s.userActions.logout);
	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState("");

	const submit = (e: FormEvent) => {
		e.preventDefault();
		const name = draft.trim().slice(0, 30);
		if (name) {
			login(name);
		}
		setEditing(false);
		setDraft("");
	};

	if (editing && editable) {
		return (
			<form
				onSubmit={submit}
				className="ticket pointer-events-auto flex items-center gap-1.5 rounded-[3px] border border-primary/40 bg-background/85 p-1 pl-3"
			>
				<label htmlFor="player-name" className="sr-only">
					Your name
				</label>
				<input
					id="player-name"
					autoFocus={true}
					value={draft}
					onChange={(e) => setDraft(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Escape") {
							setEditing(false);
						}
					}}
					maxLength={30}
					placeholder="Your name"
					className="h-9 w-32 bg-transparent text-base text-foreground placeholder:text-foreground/60 focus:outline-none sm:w-40"
				/>
				<button
					type="submit"
					aria-label="Save name"
					className="flex size-9 items-center justify-center rounded-[3px] bg-primary text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
				>
					<Check className="size-4" />
				</button>
				<button
					type="button"
					aria-label="Cancel"
					onClick={() => setEditing(false)}
					className="flex size-9 items-center justify-center rounded-[3px] text-foreground/80 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
				>
					<X className="size-4" />
				</button>
			</form>
		);
	}

	if (userName) {
		return (
			<div className="ticket pointer-events-auto flex items-center gap-1 rounded-[3px] border border-secondary/40 bg-background/80 py-1 pr-1 pl-3 text-sm">
				<User className="size-4 text-secondary" aria-hidden="true" />
				<span
					className="max-w-[9rem] truncate text-foreground"
					title="Your votes save to the shared leaderboard"
				>
					Playing as <strong className="font-bold">{userName}</strong>
				</span>
				{editable && (
					<button
						type="button"
						onClick={() => logout()}
						className="ml-1 min-h-9 rounded-[3px] px-3 text-xs font-semibold text-foreground/85 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
					>
						Switch to guest
					</button>
				)}
			</div>
		);
	}

	return (
		<button
			type="button"
			disabled={!editable}
			onClick={() => setEditing(true)}
			title={
				editable
					? "Guests vote locally. Add a name to save your ratings."
					: "Finish or exit the bracket to change players"
			}
			className="ticket pointer-events-auto flex min-h-11 items-center gap-2 rounded-[3px] border border-foreground/25 bg-background/80 px-3.5 text-sm text-foreground transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-default disabled:hover:border-foreground/25"
		>
			<User className="size-4 text-primary" aria-hidden="true" />
			<span>
				Guest
				{editable && (
					<span className="hidden text-foreground/75 sm:inline"> · add name to save</span>
				)}
				{editable && <span className="sr-only sm:hidden"> — add your name to save ratings</span>}
			</span>
		</button>
	);
}

function PortraitMedallion() {
	const open = usePortraitViewer((s) => s.open);
	return (
		<button
			type="button"
			onClick={() => open(0)}
			aria-label="Open kitten portrait gallery"
			aria-haspopup="dialog"
			className="portrait-medallion -my-1 relative size-11 shrink-0 sm:size-12 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background before:absolute before:-inset-1.5 before:content-[''] sm:-my-0.5 sm:size-12"
		>
			<img
				src={PORTRAIT_AVATAR}
				alt=""
				width={96}
				height={96}
				decoding="async"
				className="portrait-medallion__img size-full rounded-full object-cover"
			/>
		</button>
	);
}

export function AppHeader({ phase }: AppHeaderProps) {
	return (
		<header className="masthead flex w-full items-start justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 sm:px-7 sm:pt-5">
			<div className="min-w-0 pointer-events-auto">
				<div className="flex items-center gap-2.5 sm:gap-3.5">
					<PortraitMedallion />
					<h1 className="masthead__title whitespace-nowrap font-display leading-none text-foreground">
						<span className="masthead__pre">Name</span>{" "}
						<span className="masthead__name">Nosferatu</span>
					</h1>
				</div>
				<p
					className={`masthead__tagline mt-2 max-w-xl text-sm leading-snug text-pretty text-foreground/85 sm:text-base ${phase === "setup" ? "" : "max-sm:sr-only"}`}
				>
					<span className="max-sm:hidden">{INSTRUCTIONS[phase]}</span>
					<span className="sm:hidden">{PHONE_INSTRUCTIONS[phase]}</span>
				</p>
			</div>
			<div className="flex shrink-0 flex-col items-end gap-2">
				<PlayerNamePill editable={phase === "setup"} />
				<HeaderActions />
			</div>
			<PortraitLightbox />
		</header>
	);
}
