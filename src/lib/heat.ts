/** Bracket streaks are short (one win per round), so heat starts at two wins in a row. */
export type HeatLevel = 0 | 1 | 2 | 3;

export function heatFromStreak(streak: number): HeatLevel {
	if (streak >= 4) {
		return 3;
	}
	if (streak >= 3) {
		return 2;
	}
	if (streak >= 2) {
		return 1;
	}
	return 0;
}
