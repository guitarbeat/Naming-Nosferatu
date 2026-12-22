const btnShape =
	"pageant-btn inline-flex items-center justify-center gap-1.5 rounded-[3px] font-semibold whitespace-nowrap transition-[background-color,border-color,color,filter,transform] duration-150 ease-[var(--ease-out-expo)] motion-safe:active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed motion-safe:disabled:active:scale-100";
const btnSizeDefault = "min-h-11 px-4 text-sm";
// Compact controls stay 36px for a mouse and grow to a 44px target for touch.
const btnSizeCompact = "min-h-9 px-3 text-xs pointer-coarse:min-h-11 sm:text-sm";

const toneGhost = "pageant-ghost";

export const btnBase = `${btnShape} ${btnSizeDefault}`;
export const btnPrimary = `${btnBase} pageant-primary bg-primary text-primary-foreground font-bold hover:brightness-110 disabled:bg-foreground/15 disabled:text-foreground/70 disabled:shadow-none`;
export const btnGhost = `${btnBase} ${toneGhost}`;
export const btnGhostCompact = `${btnShape} ${btnSizeCompact} ${toneGhost}`;
export const btnQuiet = `${btnBase} pageant-quiet`;
export const btnQuietCompact = `${btnShape} ${btnSizeCompact} pageant-quiet`;
export const btnDanger = `${btnBase} pageant-quiet text-foreground/70 hover:text-foreground`;
