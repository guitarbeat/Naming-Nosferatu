import { CAT_IMAGES } from "@/lib/utils";

export interface Portrait {
	src: string;
	alt: string;
	caption?: string;
}

/** Small, square crop of the hero portrait for header-size use. */
export const PORTRAIT_AVATAR = "/assets/images/cats/smeemo-avatar.webp";

const DETAILS: readonly Omit<Portrait, "src">[] = [
	{
		alt: "Smeemo, a black kitten in a crochet cherry collar, in an 80s glamour-shot double exposure with sparkles",
		caption: "Smeemo, 80s glamour shot",
	},
	{ alt: "A black kitten lounging on white bedding" },
	{ alt: "Three kittens snuggled together on a bed" },
	{ alt: "A black kitten peeking out of a torn cardboard box" },
	{ alt: "A black kitten sitting inside an open cardboard box" },
	{ alt: "A black kitten curled up beside a tabby" },
	{ alt: "A dark kitten resting on a lap in a green sweatshirt" },
	{ alt: "A black kitten in a green lace collar with red pom-poms" },
	{ alt: "A black kitten in a lace collar looking sideways" },
	{ alt: "A black kitten in a lace collar looking up at the camera" },
	{ alt: "A black kitten in a lace collar sitting upright" },
	{ alt: "A black kitten standing on a braided rug" },
	{ alt: "A tiny kitten on a bath mat" },
	{
		alt: "A stylized, red-lit portrait of the black kitten in a red bandana",
		caption: "Smeemo, in red",
	},
];

export const PORTRAITS: readonly Portrait[] = DETAILS.map((d, i) => ({
	...d,
	src: CAT_IMAGES[i] ?? CAT_IMAGES[0] ?? "",
}));

/** Stable pick per name: Nosferatu always gets the glamour shot. */
export function portraitIndexFor(name: string): number {
	const key = name.trim().toLowerCase();
	if (key === "" || key.includes("nosferatu") || key.includes("smeemo")) {
		return 0;
	}
	let h = 0;
	for (let i = 0; i < key.length; i++) {
		h = (h * 31 + key.charCodeAt(i)) >>> 0;
	}
	return 1 + (h % (PORTRAITS.length - 1));
}
