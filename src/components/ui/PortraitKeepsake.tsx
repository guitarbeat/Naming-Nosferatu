import { PORTRAITS, portraitIndexFor } from "@/lib/portraits";
import { formatDisplayName } from "@/lib/utils";
import { usePortraitViewer } from "./PortraitLightbox";

/** A pinned instant-photo of the cat, paired with the crowned name. */
export function PortraitKeepsake({ name }: { name: string }) {
	const open = usePortraitViewer((s) => s.open);
	const index = portraitIndexFor(name);
	const portrait = PORTRAITS[index];
	if (!portrait) {
		return null;
	}
	return (
		<button
			type="button"
			onClick={() => open(index)}
			aria-label={`Official portrait of ${formatDisplayName(name)}. Open the gallery.`}
			className="keepsake"
		>
			<span className="keepsake__card">
				<span className="keepsake__photo">
					<img src={portrait.src} alt="" loading="lazy" decoding="async" />
				</span>
				<span className="keepsake__caption">Official portrait</span>
			</span>
		</button>
	);
}
