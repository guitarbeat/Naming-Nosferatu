import { QueryClient, queryOptions } from "@tanstack/react-query";
import { getStorageString, parseJsonValue, writeStorageJson } from "@/lib/storage";
import { getSupabase, isUuid, SUPABASE_TIMEOUT_MS } from "@/lib/supabase";
import { DEFAULT_SAMPLE_NAMES } from "@/lib/utils";
import type { NameItem } from "@/types";

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 30_000,
			gcTime: 1000 * 60 * 5,
			retry: 1,
			refetchOnWindowFocus: false,
		},
	},
});

/* ==========================================================================
   Constants & Error Utilities
   ========================================================================== */
export const SUPABASE_UNAVAILABLE_MSG = "Database is unavailable. Running in local mode.";

/* ==========================================================================
   Names API Types & Queries
   ========================================================================== */
type NamesDataSource = "local" | "supabase";

interface NamesQueryResult {
	names: NameItem[];
	source: NamesDataSource;
}

const DEFAULT_CANDIDATE_NAMES: NameItem[] = DEFAULT_SAMPLE_NAMES.map((sample, idx) => {
	const initialWins = Math.max(0, 14 - Math.floor(idx * 0.25));
	const initialLosses = Math.max(1, 2 + Math.floor(idx * 0.2));
	const rating = Math.max(1300, 1650 - idx * 6);
	return {
		id: sample.id,
		name: sample.name,
		description: sample.description,
		avgRating: rating,
		avg_rating: rating,
		isHidden: false,
		is_hidden: false,
		isActive: true,
		is_active: true,
		lockedIn: false,
		locked_in: false,
		wins: initialWins,
		losses: initialLosses,
		status: "candidate" as const,
	};
});

const CANDIDATE_STORAGE_KEY = "nosferatu-candidates";

function deduplicateNamesList(items: NameItem[]): NameItem[] {
	const seen = new Set<string>();
	const unique: NameItem[] = [];
	for (const item of items) {
		const key = item.name?.trim().toLowerCase();
		if (!key || seen.has(key)) {
			continue;
		}
		seen.add(key);
		unique.push(item);
	}
	return unique;
}

function getStoredNames(): NameItem[] {
	if (typeof window === "undefined") {
		return DEFAULT_CANDIDATE_NAMES;
	}
	try {
		const raw = getStorageString(CANDIDATE_STORAGE_KEY);
		if (raw) {
			const parsed = parseJsonValue<NameItem[] | null>(raw, null);
			if (Array.isArray(parsed) && parsed.length > 0) {
				const dedupedParsed = deduplicateNamesList(parsed);
				const existingNames = new Set(
					dedupedParsed.map((item: NameItem) => item.name?.trim().toLowerCase()),
				);
				const missing = DEFAULT_CANDIDATE_NAMES.filter(
					(def) => !existingNames.has(def.name?.trim().toLowerCase()),
				);
				if (missing.length > 0 || dedupedParsed.length !== parsed.length) {
					const merged = deduplicateNamesList([...dedupedParsed, ...missing]);
					saveStoredNames(merged);
					return merged;
				}
				return dedupedParsed;
			}
		}
	} catch {
		// fallback
	}
	return DEFAULT_CANDIDATE_NAMES;
}

function saveStoredNames(names: NameItem[]): void {
	if (typeof window === "undefined") {
		return;
	}
	try {
		writeStorageJson(CANDIDATE_STORAGE_KEY, names);
	} catch (e) {
		console.warn("Failed to persist candidates:", e);
	}
}

const namesQueryKeys = {
	all: ["names"] as const,
	lists: () => [...namesQueryKeys.all, "list"] as const,
	list: (includeHidden: boolean) => [...namesQueryKeys.lists(), { includeHidden }] as const,
} as const;

interface CatNameRow {
	id: string;
	name: string;
	description: string | null;
	pronunciation: string | null;
	avg_rating: number | string | null;
	is_active: boolean | null;
	is_hidden: boolean;
	locked_in: boolean;
	sort_order: number | null;
	global_wins: number;
	global_losses: number;
	created_at: string | null;
	status: NameItem["status"] | null;
}

const CAT_NAME_COLUMNS =
	"id,name,description,pronunciation,avg_rating,is_active,is_hidden,locked_in,sort_order,global_wins,global_losses,created_at,status";

function mapCatNameRow(row: CatNameRow): NameItem {
	const rating = Math.round(Number(row.avg_rating ?? 1500)) || 1500;
	return {
		id: row.id,
		name: row.name,
		description: row.description ?? "",
		pronunciation: row.pronunciation ?? undefined,
		avgRating: rating,
		avg_rating: rating,
		isHidden: row.is_hidden,
		is_hidden: row.is_hidden,
		isActive: row.is_active ?? true,
		is_active: row.is_active ?? true,
		lockedIn: row.locked_in,
		locked_in: row.locked_in,
		sortOrder: row.sort_order ?? 0,
		sort_order: row.sort_order ?? 0,
		wins: row.global_wins,
		losses: row.global_losses,
		createdAt: row.created_at,
		created_at: row.created_at,
		status: row.status ?? "candidate",
	};
}

/** Loads names from Supabase. Returns null when unconfigured, unreachable, or empty. */
async function fetchSupabaseNames(includeHidden: boolean): Promise<NameItem[] | null> {
	const supabase = getSupabase();
	if (!supabase) {
		return null;
	}
	try {
		let query = supabase
			.from("cat_names")
			.select(CAT_NAME_COLUMNS)
			.eq("is_deleted", false)
			.eq("is_active", true);
		if (!includeHidden) {
			query = query.eq("is_hidden", false);
		}
		const { data, error } = await query
			.order("sort_order", { ascending: true })
			.order("name", { ascending: true })
			.abortSignal(AbortSignal.timeout(SUPABASE_TIMEOUT_MS));
		if (error || !data || data.length === 0) {
			if (error) {
				console.warn(SUPABASE_UNAVAILABLE_MSG, error.message);
			}
			return null;
		}
		return deduplicateNamesList((data as CatNameRow[]).map(mapCatNameRow));
	} catch (e) {
		console.warn(SUPABASE_UNAVAILABLE_MSG, e);
		return null;
	}
}

async function fetchNames(includeHidden: boolean): Promise<NamesQueryResult> {
	const remote = await fetchSupabaseNames(includeHidden);
	if (remote) {
		return { names: remote, source: "supabase" };
	}
	const all = getStoredNames();
	const names = includeHidden ? all : all.filter((n) => !n.isHidden && !n.is_hidden);
	return { names, source: "local" };
}

export const namesQueryOptions = (includeHidden: boolean) =>
	queryOptions({
		queryKey: namesQueryKeys.list(includeHidden),
		queryFn: () => fetchNames(includeHidden),
		staleTime: 30_000,
	});

/* ==========================================================================
   Ratings & Tournament API
   ========================================================================== */
interface TournamentMatchRatingParams {
	matchId?: string;
	winnerId?: string;
	loserId?: string;
	newWinnerRating?: number;
	newLoserRating?: number;
	userName?: string;
	leftNameIds?: string[];
	rightNameIds?: string[];
	winnerSide?: string;
	[key: string]: unknown;
}

export const ratingsAPI = {
	applyTournamentMatch: async (params: TournamentMatchRatingParams) => {
		const supabase = getSupabase();
		const userName = params.userName?.trim();
		const left = params.leftNameIds ?? [];
		const right = params.rightNameIds ?? [];
		if (
			!supabase ||
			!userName ||
			userName === "anonymous" ||
			left.length === 0 ||
			right.length === 0 ||
			![...left, ...right].every(isUuid) ||
			(params.winnerSide !== "left" && params.winnerSide !== "right" && params.winnerSide !== "tie")
		) {
			return;
		}
		const { error } = await supabase
			.rpc("apply_tournament_match_elo", {
				p_user_name: userName,
				p_left_name_ids: left,
				p_right_name_ids: right,
				p_winner_side: params.winnerSide,
			})
			.abortSignal(AbortSignal.timeout(SUPABASE_TIMEOUT_MS));
		if (error) {
			console.warn("Failed to record match remotely:", error.message);
		}
	},
	saveRatings: async (
		userId: string,
		ratings: Record<string, { rating: number; wins: number; losses: number }>,
		userName?: string,
	): Promise<{ remote: "saved" | "failed" | "skipped" }> => {
		let remote: "saved" | "failed" | "skipped" = "skipped";
		if (typeof window === "undefined") {
			return { remote };
		}
		const supabase = getSupabase();
		const remoteUser = userName?.trim();
		if (supabase && remoteUser && remoteUser !== "anonymous") {
			const payload = Object.entries(ratings)
				.filter(([nameId]) => isUuid(nameId))
				.map(([nameId, r]) => ({
					nameId,
					rating: Math.min(2400, Math.max(800, Math.round(r.rating))),
					wins: r.wins ?? 0,
					losses: r.losses ?? 0,
				}))
				.slice(0, 200);
			if (payload.length > 0) {
				try {
					const { error } = await supabase
						.rpc("save_user_ratings", { p_user_name: remoteUser, p_ratings: payload })
						.abortSignal(AbortSignal.timeout(SUPABASE_TIMEOUT_MS));
					if (error) {
						console.warn("Failed to save ratings remotely:", error.message);
					}
					remote = error ? "failed" : "saved";
				} catch (e) {
					console.warn("Failed to save ratings remotely:", e);
					remote = "failed";
				}
			}
		}
		try {
			writeStorageJson(`nosferatu-ratings-${userId}`, ratings);
			const all = getStoredNames();
			const updated = all.map((item) => {
				const r = ratings[item.id] || ratings[item.name];
				if (r) {
					return {
						...item,
						avgRating: Math.round(r.rating),
						avg_rating: Math.round(r.rating),
						wins: (item.wins ?? 0) + (r.wins ?? 0),
						losses: (item.losses ?? 0) + (r.losses ?? 0),
					};
				}
				return item;
			});
			saveStoredNames(updated);
		} catch (e) {
			console.warn("Failed to persist ratings:", e);
		}
		return { remote };
	},
};
