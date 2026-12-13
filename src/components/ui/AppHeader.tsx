import { Check, User, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import useAppStore from "@/store";

interface AppHeaderProps {
	phase: "setup" | "duel" | "results";
}

const INSTRUCTIONS: Record<AppHeaderProps["phase"], string> = {
	setup: "Tap floating names to pick them, tap a pick to remove, then Start a bracket.",
	duel: "Pick the name you like more — tap a side.",
	results: "Your champion is crowned! Play the same bracket again or change your picks.",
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
				className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-primary/40 bg-background/85 p-1 pl-3 backdrop-blur-md"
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
					className="h-9 w-32 bg-transparent text-sm text-foreground placeholder:text-foreground/60 focus:outline-none sm:w-40"
				/>
				<button
					type="submit"
					aria-label="Save name"
					className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
				>
					<Check className="size-4" />
				</button>
				<button
					type="button"
					aria-label="Cancel"
					onClick={() => setEditing(false)}
					className="flex size-9 items-center justify-center rounded-full text-foreground/80 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
				>
					<X className="size-4" />
				</button>
			</form>
		);
	}

	if (userName) {
		return (
			<div className="pointer-events-auto flex items-center gap-1 rounded-full border border-secondary/40 bg-background/80 py-1 pr-1 pl-3 text-sm backdrop-blur-md">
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
						className="ml-1 min-h-9 rounded-full px-3 text-xs font-semibold text-foreground/85 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
			className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 bg-background/80 px-3.5 text-sm text-foreground backdrop-blur-md transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-default disabled:hover:border-foreground/25"
		>
			<User className="size-4 text-primary" aria-hidden="true" />
			<span>
				Guest
				{editable && (
					<span className="hidden text-foreground/75 sm:inline"> · add name to save</span>
				)}
				{editable && <span className="text-foreground/75 sm:hidden"> · add name</span>}
			</span>
		</button>
	);
}

export function AppHeader({ phase }: AppHeaderProps) {
	return (
		<header className="flex w-full items-start justify-between gap-3 px-4 pt-3 pb-2 sm:px-6 sm:pt-4">
			<div className="min-w-0 pointer-events-auto">
				<h1 className="font-display text-2xl font-black leading-none tracking-tight text-foreground drop-shadow sm:text-3xl">
					Name <span className="text-primary">Nosferatu</span>
				</h1>
				<p className="mt-1.5 max-w-xl text-[13px] leading-snug text-foreground/85 sm:text-sm">
					{phase === "duel" ? (
						<>
							Pick the name you like more — tap a side
							<span className="keyboard-hint">, or press ← / → (U to undo)</span>.
						</>
					) : (
						INSTRUCTIONS[phase]
					)}
				</p>
			</div>
			<div className="shrink-0">
				<PlayerNamePill editable={phase === "setup"} />
			</div>
		</header>
	);
}
