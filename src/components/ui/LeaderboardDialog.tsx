import { useQuery } from "@tanstack/react-query";
import { RefreshCw, WifiOff } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import { formatDisplayName } from "@/lib/utils";
import { useAppDialogs } from "@/store/dialogs";
import { btnGhostCompact } from "./dockStyles";
import { SheetDialog } from "./SheetDialog";

interface GlobalRow {
	id: string;
	name: string;
	rating: number;
	wins: number;
	losses: number;
}

interface SiteStats {
	users: number;
	names: number;
	ratings: number;
}

type Raw = Record<string, unknown>;
const num = (v: unknown, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

async function fetchGlobalLeaderboard(): Promise<{ rows: GlobalRow[]; stats: SiteStats | null }> {
	const supabase = getSupabase();
	if (!supabase) {
		throw new Error("offline");
	}
	const [board, site] = await Promise.all([
		supabase.rpc("get_leaderboard_stats", { limit_count: 50 }),
		supabase.rpc("get_site_stats"),
	]);
	let rows: GlobalRow[];
	if (!board.error && Array.isArray(board.data)) {
		rows = (board.data as Raw[]).map((r) => ({
			id: String(r.name_id ?? r.name),
			name: String(r.name ?? ""),
			rating: num(r.avg_rating, 1500),
			wins: num(r.wins),
			losses: num(r.losses),
		}));
	} else {
		const { data, error } = await supabase
			.from("cat_names")
			.select("id,name,avg_rating,global_wins,global_losses")
			.eq("is_hidden", false)
			.eq("is_deleted", false)
			.order("avg_rating", { ascending: false })
			.limit(50);
		if (error) {
			throw error;
		}
		rows = ((data ?? []) as Raw[]).map((r) => ({
			id: String(r.id),
			name: String(r.name ?? ""),
			rating: num(r.avg_rating, 1500),
			wins: num(r.global_wins),
			losses: num(r.global_losses),
		}));
	}
	const s = !site.error && Array.isArray(site.data) ? (site.data[0] as Raw | undefined) : undefined;
	return {
		rows: rows.filter((r) => r.name),
		stats: s
			? { users: num(s.total_users), names: num(s.total_cats), ratings: num(s.total_ratings) }
			: null,
	};
}

export function LeaderboardDialog() {
	const open = useAppDialogs((s) => s.open === "leaderboard");
	const close = useAppDialogs((s) => s.close);
	const query = useQuery({
		queryKey: ["global-leaderboard"],
		queryFn: fetchGlobalLeaderboard,
		enabled: open,
		staleTime: 60_000,
		retry: 1,
	});
	const stats = query.data?.stats;

	return (
		<SheetDialog
			open={open}
			onClose={close}
			titleId="leaderboard-heading"
			title="Global leaderboard"
		>
			<p className="text-sm text-foreground/80">Every visitor's votes, pooled. Ratings use Elo.</p>
			{stats && (
				<dl className="mt-3 grid grid-cols-3 gap-2 text-center">
					{[
						["Players", stats.users],
						["Names", stats.names],
						["Ratings", stats.ratings],
					].map(([label, value]) => (
						<div key={label} className="rounded-[3px] bg-foreground/6 px-2 py-2.5">
							<dt className="text-xs font-semibold text-foreground/70">{label}</dt>
							<dd className="font-display text-xl font-bold tabular-nums text-foreground">
								{Number(value).toLocaleString()}
							</dd>
						</div>
					))}
				</dl>
			)}
			{query.isPending && (
				<ul className="mt-4 flex flex-col gap-2" aria-label="Loading leaderboard">
					{Array.from({ length: 6 }, (_, i) => (
						<li key={i} className="h-11 animate-pulse rounded-[3px] bg-foreground/8" />
					))}
				</ul>
			)}
			{query.isError && (
				<div className="mt-5 flex flex-col items-center gap-3 rounded-[3px] border border-foreground/12 px-4 py-6 text-center">
					<WifiOff className="size-6 text-foreground/70" aria-hidden="true" />
					<p className="text-sm text-pretty text-foreground/85">
						The shared leaderboard is offline right now. Your bracket still works on this device.
					</p>
					<button type="button" onClick={() => void query.refetch()} className={btnGhostCompact}>
						<RefreshCw className="size-4" aria-hidden="true" /> Try again
					</button>
				</div>
			)}
			{query.data && (
				<ol
					className="mt-4 flex flex-col divide-y divide-foreground/10"
					aria-label="Global rankings"
				>
					{query.data.rows.map((r, i) => {
						const badge =
							i === 0
								? "bg-primary text-primary-foreground"
								: i < 3
									? "bg-secondary text-secondary-foreground"
									: "bg-foreground/12 text-foreground";
						return (
							<li key={r.id} className="flex items-center gap-3 px-1 py-2.5">
								<span
									className={`flex h-7 min-w-9 shrink-0 items-center justify-center rounded-[3px] px-2 text-sm font-bold tabular-nums ${badge}`}
								>
									#{i + 1}
								</span>
								<span className="min-w-0 flex-1 truncate font-display text-base font-bold text-foreground">
									{formatDisplayName(r.name)}
								</span>
								<span className="shrink-0 text-sm tabular-nums text-foreground/70">
									{r.wins}–{r.losses}
								</span>
								<span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">
									{Math.round(r.rating)}
								</span>
							</li>
						);
					})}
					{query.data.rows.length === 0 && (
						<li className="py-6 text-center text-sm text-foreground/80">
							No shared votes yet. Finish a bracket to put a name on the board.
						</li>
					)}
				</ol>
			)}
		</SheetDialog>
	);
}
