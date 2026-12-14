export function canSpeak() {
	return (
		typeof window !== "undefined" &&
		"speechSynthesis" in window &&
		typeof window.SpeechSynthesisUtterance === "function"
	);
}

/** Reads a name aloud with the browser's built-in voice. */
export function speakName(text: string) {
	if (!canSpeak()) {
		return;
	}
	try {
		window.speechSynthesis.cancel();
		const utterance = new SpeechSynthesisUtterance(text);
		utterance.rate = 0.9;
		utterance.pitch = 1.05;
		window.speechSynthesis.speak(utterance);
	} catch {
		// Speech is optional.
	}
}
