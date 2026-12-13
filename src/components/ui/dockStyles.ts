const btnShape =
	"inline-flex items-center justify-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition-[background-color,border-color,color,filter,transform] duration-150 ease-[var(--ease-out-expo)] motion-safe:active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed motion-safe:disabled:active:scale-100";
const btnSizeDefault = "min-h-11 px-4 text-sm";
// Compact controls stay 36px for a mouse and grow to a 44px target for touch.
const btnSizeCompact = "min-h-9 px-3 text-xs pointer-coarse:min-h-11 sm:text-sm";

const toneGhost =
	"border border-foreground/25 bg-foreground/8 text-foreground hover:bg-foreground/15 disabled:border-foreground/15 disabled:bg-transparent disabled:text-foreground/60";

export const btnBase = `${btnShape} ${btnSizeDefault}`;
export const btnPrimary = `${btnBase} bg-primary text-primary-foreground font-bold shadow-md hover:brightness-110 disabled:bg-foreground/15 disabled:text-foreground/70 disabled:shadow-none`;
export const btnGhost = `${btnBase} ${toneGhost}`;
export const btnGhostCompact = `${btnShape} ${btnSizeCompact} ${toneGhost}`;
export const btnDanger = `${btnBase} border border-destructive/50 bg-destructive/15 text-[oklch(0.85_0.09_25)] hover:bg-destructive/25`;
