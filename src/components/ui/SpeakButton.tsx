import { Volume2 } from "lucide-react";
import { canSpeak, speakName } from "@/lib/speech";

/** Tiny "hear it" control; renders nothing when the browser has no speech synthesis. */
export function SpeakButton({ name, className = "" }: { name: string; className?: string }) {
	if (!canSpeak()) {
		return null;
	}
	return (
		<button
			type="button"
			onClick={(e) => {
				e.stopPropagation();
				speakName(name);
			}}
			aria-label={`Hear “${name}”`}
			title="Hear it"
			className={`inline-flex size-8 shrink-0 items-center justify-center rounded-[3px] text-foreground/70 transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary pointer-coarse:size-11 ${className}`}
		>
			<Volume2 className="size-4" aria-hidden="true" />
		</button>
	);
}
