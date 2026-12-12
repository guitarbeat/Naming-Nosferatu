export const btnBase =
	"inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:active:scale-100";
export const btnPrimary = `${btnBase} bg-primary text-primary-foreground font-bold shadow-md hover:brightness-110 disabled:bg-foreground/15 disabled:text-foreground/70 disabled:shadow-none`;
export const btnGhost = `${btnBase} border border-foreground/25 bg-foreground/8 text-foreground hover:bg-foreground/15 disabled:border-foreground/15 disabled:bg-transparent disabled:text-foreground/60`;
export const btnDanger = `${btnBase} border border-destructive/50 bg-destructive/15 text-[oklch(0.85_0.09_25)] hover:bg-destructive/25`;
