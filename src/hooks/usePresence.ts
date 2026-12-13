import type { RealtimeChannel } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

const ROOM = "naming-nosferatu";

/** Counts visitors on the site via Supabase Realtime presence. Returns 0 when unavailable. */
export function usePresence() {
	const [count, setCount] = useState(0);

	useEffect(() => {
		const supabase = getSupabase();
		if (!supabase || typeof window === "undefined" || !navigator.onLine) {
			return;
		}
		let channel: RealtimeChannel | null = null;
		let active = true;
		try {
			const key =
				typeof crypto.randomUUID === "function"
					? crypto.randomUUID()
					: Math.random().toString(36).slice(2);
			const ch = supabase.channel(ROOM, { config: { presence: { key } } });
			channel = ch;
			ch.on("presence", { event: "sync" }, () => {
				if (active) {
					setCount(Object.keys(ch.presenceState()).length);
				}
			});
			ch.subscribe((status) => {
				if (status === "SUBSCRIBED" && active) {
					void ch.track({ joinedAt: Date.now() }).catch(() => undefined);
				} else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
					setCount(0);
				}
			});
		} catch {
			channel = null;
		}
		return () => {
			active = false;
			if (channel) {
				void supabase.removeChannel(channel).catch(() => undefined);
			}
		};
	}, []);

	return count;
}
