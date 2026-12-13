import { useSyncExternalStore } from "react";

/** Short UI sounds. File-backed kinds fall back to a Web Audio synth when the file can't play. */
export type SfxKind =
	| "select"
	| "start"
	| "vote"
	| "undo"
	| "streak"
	| "level-up"
	| "wow"
	| "surprise";

const FILE_SFX: ReadonlySet<SfxKind> = new Set([
	"vote",
	"undo",
	"streak",
	"level-up",
	"wow",
	"surprise",
]);
const VOLUME: Partial<Record<SfxKind, number>> = {
	vote: 0.3,
	undo: 0.28,
	streak: 0.38,
	"level-up": 0.36,
	wow: 0.42,
	surprise: 0.4,
};
const MUTE_KEY = "nn:sound-muted";

function readMuted() {
	try {
		return typeof localStorage !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";
	} catch {
		return false;
	}
}

let muted = readMuted();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function setSoundMuted(next: boolean) {
	muted = next;
	try {
		localStorage.setItem(MUTE_KEY, next ? "1" : "0");
	} catch {
		// Private mode: the toggle still works for this visit.
	}
	for (const listener of listeners) {
		listener();
	}
}

export function useSoundMuted() {
	return useSyncExternalStore(
		subscribe,
		() => muted,
		() => false,
	);
}

/* ---------- Web Audio synth fallback ---------- */

let audioCtx: AudioContext | null = null;

type Note = [freq: number, offset: number, duration: number, gain?: number, type?: OscillatorType];

const SYNTH: Record<SfxKind, Note[]> = {
	select: [
		[523.25, 0, 0.14, 0.035],
		[659.25, 0.045, 0.16, 0.03, "triangle"],
	],
	start: [
		[440, 0, 0.18, 0.04, "triangle"],
		[554.37, 0.06, 0.2, 0.04, "triangle"],
		[659.25, 0.12, 0.28, 0.048],
	],
	vote: [
		[587.33, 0, 0.14, 0.045, "triangle"],
		[880, 0.05, 0.22, 0.042],
	],
	undo: [
		[587.33, 0, 0.12, 0.035],
		[440, 0.05, 0.16, 0.035],
	],
	streak: [
		[659.25, 0, 0.12, 0.04, "triangle"],
		[783.99, 0.06, 0.12, 0.04, "triangle"],
		[987.77, 0.12, 0.24, 0.045],
	],
	"level-up": [
		[392, 0, 0.16, 0.04, "triangle"],
		[523.25, 0.08, 0.16, 0.04, "triangle"],
		[659.25, 0.16, 0.16, 0.044, "triangle"],
		[783.99, 0.24, 0.3, 0.048],
	],
	wow: [
		[523.25, 0, 0.22, 0.048, "triangle"],
		[659.25, 0.08, 0.24, 0.048, "triangle"],
		[783.99, 0.16, 0.28, 0.05, "triangle"],
		[1046.5, 0.25, 0.45, 0.055],
	],
	surprise: [
		[880, 0, 0.1, 0.04],
		[1174.66, 0.07, 0.22, 0.045],
	],
};

function playSynth(kind: SfxKind) {
	try {
		const Ctor =
			window.AudioContext ||
			(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!Ctor) {
			return;
		}
		audioCtx ??= new Ctor();
		const ctx = audioCtx;
		if (ctx.state === "suspended") {
			void ctx.resume().catch(() => undefined);
		}
		const now = ctx.currentTime;
		for (const [freq, offset, duration, peak = 0.04, type = "sine"] of SYNTH[kind]) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = type;
			osc.frequency.setValueAtTime(freq, now + offset);
			gain.gain.setValueAtTime(0.0001, now + offset);
			gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.018);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(now + offset);
			osc.stop(now + offset + duration + 0.02);
		}
	} catch {
		// Audio is decoration; never let it break a vote.
	}
}

/* ---------- File playback ---------- */

const elements = new Map<SfxKind, HTMLAudioElement>();
const broken = new Set<SfxKind>();

function getElement(kind: SfxKind) {
	let el = elements.get(kind);
	if (!el) {
		el = new Audio(`${import.meta.env.BASE_URL}assets/sounds/${kind}.mp3`);
		el.preload = "auto";
		el.volume = VOLUME[kind] ?? 0.35;
		el.addEventListener("error", () => broken.add(kind), { once: true });
		elements.set(kind, el);
	}
	return el;
}

export function playSfx(kind: SfxKind) {
	if (muted || typeof window === "undefined") {
		return;
	}
	if (!FILE_SFX.has(kind) || broken.has(kind) || typeof Audio === "undefined") {
		playSynth(kind);
		return;
	}
	try {
		const el = getElement(kind);
		el.currentTime = 0;
		const pending = el.play();
		pending?.catch((err: unknown) => {
			// Autoplay blocked: stay quiet until the next gesture. Anything else: use the synth.
			if (err instanceof DOMException && err.name === "NotAllowedError") {
				return;
			}
			broken.add(kind);
			playSynth(kind);
		});
	} catch {
		broken.add(kind);
		playSynth(kind);
	}
}
