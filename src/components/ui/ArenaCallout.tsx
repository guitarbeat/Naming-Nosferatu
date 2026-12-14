import { Flame, Sparkles, Swords } from "lucide-react";

export interface Callout {
	id: number;
	kind: "open" | "round" | "streak";
	title: string;
	detail?: string;
}

const ICONS = { open: Sparkles, round: Swords, streak: Flame } as const;

/** Brief, non-blocking banner for the bracket reveal, new rounds and streaks, placed clear of both contenders. */
export function ArenaCallout({
	callout,
	placement,
}: {
	callout: Callout | null;
	/** "seal": centered on the phone "vs." band. "marquee": a tab on the arena's top rule. */
	placement: "seal" | "marquee";
}) {
	const Icon = callout ? ICONS[callout.kind] : null;
	return (
		<div
			className={`arena-callout-slot arena-callout-slot--${placement} pointer-events-none absolute z-20 flex justify-center`}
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
