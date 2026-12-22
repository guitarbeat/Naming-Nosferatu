import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { namesQueryOptions } from "@/lib/api";
import { playSfx } from "@/lib/sound";
import { getSupabase } from "@/lib/supabase";
import useAppStore from "@/store";
import { useAppDialogs } from "@/store/dialogs";
import { btnPrimary } from "./dockStyles";
import { SheetDialog } from "./SheetDialog";

const COOLDOWN_KEY = "nn:last-suggestion";
const COOLDOWN_MS = 60_000;
const NAME_RE = /^[\p{L}][\p{L}\p{M} '’.-]*$/u;

type Status =
	| { kind: "idle" }
	| { kind: "sending" }
	| { kind: "done"; name: string }
	| { kind: "error"; message: string; field?: "name" };

function cooldownLeft() {
	try {
		const last = Number(localStorage.getItem(COOLDOWN_KEY) ?? 0);
		return Math.max(0, last + COOLDOWN_MS - Date.now());
	} catch {
		return 0;
	}
}

function explain(error: { message?: string; code?: string } | null) {
	const msg = (error?.message ?? "").toLowerCase();
	if (error?.code === "23505" || msg.includes("duplicate") || msg.includes("exists")) {
		return "That name is already on the list.";
	}
	if (msg.includes("rate") || msg.includes("too many")) {
		return "Lots of suggestions lately. Give it a minute and try again.";
	}
	return "Couldn't send that suggestion right now. Check your connection and try again.";
}

export function SuggestNameDialog() {
	const open = useAppDialogs((s) => s.open === "suggest");
	const draft = useAppDialogs((s) => s.suggestDraft);
	const close = useAppDialogs((s) => s.close);
	const isAdmin = useAppStore((s) => s.user.isAdmin);
	const namesQuery = useQuery({ ...namesQueryOptions(isAdmin), enabled: open });
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [status, setStatus] = useState<Status>({ kind: "idle" });
	const nameRef = useRef<HTMLInputElement>(null);
	const nameInvalid = status.kind === "error" && status.field === "name";
	const failNameField = (message: string) => {
		setStatus({ kind: "error", message, field: "name" });
		nameRef.current?.focus();
	};

	useEffect(() => {
		if (open) {
			setName(draft.slice(0, 30));
			setDescription("");
			setStatus({ kind: "idle" });
		}
	}, [open, draft]);

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		const clean = name.trim().replace(/\s+/g, " ");
		if (clean.length < 2 || clean.length > 30 || !NAME_RE.test(clean)) {
			failNameField("Use 2–30 letters (spaces, hyphens and apostrophes are fine).");
			return;
		}
		const taken = namesQuery.data?.names.some(
			(n) => n.name.trim().toLowerCase() === clean.toLowerCase(),
		);
		if (taken) {
			failNameField(`“${clean}” is already on the list.`);
			return;
		}
		const wait = cooldownLeft();
		if (wait > 0) {
			setStatus({
				kind: "error",
				message: `You just suggested one. Try again in ${Math.ceil(wait / 1000)}s.`,
			});
			return;
		}
		const supabase = getSupabase();
		if (!supabase) {
			setStatus({
				kind: "error",
				message: "Suggestions need the shared database, which is offline.",
			});
			return;
		}
		setStatus({ kind: "sending" });
		const { error } = await supabase.rpc("add_cat_name", {
			p_name: clean,
			p_description: description.trim().slice(0, 140),
		});
		if (error) {
			const duplicate = error.code === "23505";
			setStatus({ kind: "error", message: explain(error), field: duplicate ? "name" : undefined });
			if (duplicate) {
				nameRef.current?.focus();
			}
			return;
		}
		try {
			localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
		} catch {
			// Cooldown is a courtesy, not a guarantee.
		}
		playSfx("surprise");
		setStatus({ kind: "done", name: clean });
		void queryClient.invalidateQueries({ queryKey: namesQueryOptions(isAdmin).queryKey });
	};

	const field =
		"mt-1.5 h-11 w-full rounded-[3px] border border-foreground/25 bg-background/60 px-3.5 text-base text-foreground placeholder:text-foreground/55 focus:border-primary focus:outline-none";

	return (
		<SheetDialog open={open} onClose={close} titleId="suggest-heading" title="Suggest a name">
			{status.kind === "done" ? (
				<div className="flex flex-col items-start gap-3 py-2" aria-live="polite">
					<p className="text-base text-pretty text-foreground">
						Thanks! <strong className="font-bold text-primary">{status.name}</strong> was sent to
						the shortlist.
					</p>
					<button type="button" onClick={close} className={btnPrimary}>
						Done
					</button>
				</div>
			) : (
				<form onSubmit={submit} className="flex flex-col gap-3.5" noValidate={true}>
					<p className="text-sm text-pretty text-foreground/80">
						Have a name that suits a black cat? Add it and it can join future brackets.
					</p>
					<label className="block text-sm font-semibold text-foreground">
						Name
						<input
							ref={nameRef}
							value={name}
							onChange={(e) => setName(e.target.value)}
							aria-invalid={nameInvalid}
							aria-describedby={status.kind === "error" ? "suggest-error" : undefined}
							maxLength={30}
							required={true}
							autoComplete="off"
							placeholder="e.g. Vesper"
							className={field}
						/>
					</label>
					<label className="block text-sm font-semibold text-foreground">
						Why it fits <span className="font-normal text-foreground/65">(optional)</span>
						<input
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							maxLength={140}
							autoComplete="off"
							placeholder="A short meaning or story"
							className={field}
						/>
					</label>
					<div className="flex items-center justify-between gap-3">
						<p
							id="suggest-error"
							className={`min-h-5 text-sm text-pretty ${status.kind === "error" ? "field-error" : "text-foreground/70"}`}
							aria-live="polite"
						>
							{status.kind === "error" ? status.message : ""}
						</p>
						<button
							type="submit"
							aria-disabled={status.kind === "sending"}
							onClick={(e) => {
								if (status.kind === "sending") {
									e.preventDefault();
								}
							}}
							className={btnPrimary}
						>
							<Send className="size-4" aria-hidden="true" />
							{status.kind === "sending" ? "Sending…" : "Send"}
						</button>
					</div>
				</form>
			)}
		</SheetDialog>
	);
}
