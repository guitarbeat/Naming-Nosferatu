import { Flame, Sparkles, Swords } from "lucide-react";

export interface Callout {
	id: number;
	kind: "open" | "round" | "streak";
	title: string;
	detail?: string;
}

const ICONS = { open: Sparkles, round: Swords, streak: Flame } as const;

/** Brief, non-blocking banner over the arena for the bracket reveal, new rounds and streaks. */
export function ArenaCallout({ callout }: { callout: Callout | null }) {
	const Icon = callout ? ICONS[callout.kind] : null;
	return (
		<div
			className="pointer-events-none absolute inset-x-0 top-[calc(50%-5.75rem)] z-20 flex justify-center px-3"
			aria-live="polite"
		>
			{callout && Icon && (
				<p key={callout.id} className={`arena-callout arena-callout--${callout.kind}`}>
					<Icon className="size-4 shrink-0" aria-hidden="true" />
					<span className="truncate">{callout.title}</span>
					{callout.detail && (
						<span className="hidden truncate font-medium text-foreground/75 sm:inline">
							· {callout.detail}
						</span>
					)}
				</p>
			)}
		</div>
	);
}
