interface ExportRow {
	name: string;
	description?: string;
	pronunciation?: string;
	elo: number;
}

const SITE_URL = "https://naming-nosferatu.vercel.app";

function csvCell(value: string | number) {
	const s = String(value);
	return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadResultsCsv(rows: ExportRow[]) {
	const header = ["rank", "name", "pronunciation", "elo", "description"];
	const lines = rows.map((r, i) =>
		[i + 1, r.name, r.pronunciation ?? "", Math.round(r.elo), r.description ?? ""]
			.map(csvCell)
			.join(","),
	);
	const blob = new Blob([[header.join(","), ...lines].join("\n")], {
		type: "text/csv;charset=utf-8",
	});
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = `name-nosferatu-results-${new Date().toISOString().slice(0, 10)}.csv`;
	document.body.append(a);
	a.click();
	a.remove();
	window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatResultsText(rows: ExportRow[]) {
	const list = rows.slice(0, 10).map((r, i) => `${i + 1}. ${r.name}`);
	const more = rows.length > 10 ? [`…and ${rows.length - 10} more`] : [];
	return [
		`My Name Nosferatu bracket — ${rows[0]?.name ?? ""} wins!`,
		"",
		...list,
		...more,
		"",
		SITE_URL,
	].join("\n");
}

/** Copies the ranking to the clipboard, falling back to the native share sheet. */
export async function copyResults(rows: ExportRow[]): Promise<"copied" | "shared" | "failed"> {
	const text = formatResultsText(rows);
	try {
		await navigator.clipboard.writeText(text);
		return "copied";
	} catch {
		if (typeof navigator.share === "function") {
			try {
				await navigator.share({ text });
				return "shared";
			} catch {
				return "failed";
			}
		}
		return "failed";
	}
}
