import { Cat } from "lucide-react";
import type { CSSProperties } from "react";

const PIECES = 18;

/** One-shot shower of tiny cats behind the champion. Hidden under reduced motion via CSS. */
export function CatConfetti() {
	return (
		<span className="cat-confetti" aria-hidden="true">
			{Array.from({ length: PIECES }, (_, i) => {
				const style = {
					"--x": `${(i * 53) % 100}%`,
					"--drift": `${((i % 5) - 2) * 18}px`,
					"--spin": `${(i % 2 ? 1 : -1) * (120 + (i % 4) * 60)}deg`,
					"--delay": `${(i % 6) * 90}ms`,
					"--dur": `${1700 + (i % 5) * 220}ms`,
					"--size": `${14 + (i % 3) * 5}px`,
					color: i % 2 === 0 ? "var(--primary)" : "var(--secondary)",
				} as CSSProperties;
				return (
					<span key={i} className="cat-confetti__piece" style={style}>
						<Cat className="size-full" strokeWidth={2.4} />
					</span>
				);
			})}
		</span>
	);
}
