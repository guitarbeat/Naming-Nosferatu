import { useSyncExternalStore } from "react";

export type Theme = "day" | "night";

const STORAGE_KEY = "nn-theme";
const THEME_COLOR: Record<Theme, string> = { day: "#fcf0f3", night: "#1e1130" };
const listeners = new Set<() => void>();

function readTheme(): Theme {
	return document.documentElement.dataset.theme === "day" ? "day" : "night";
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

/** Paint a theme: data-theme, Tailwind's dark class, color-scheme and the browser chrome color. */
function applyTheme(theme: Theme) {
	const root = document.documentElement;
	root.dataset.theme = theme;
	root.classList.toggle("dark", theme === "night");
	root.style.colorScheme = theme === "day" ? "light" : "dark";
	document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
	document
		.querySelector('meta[name="color-scheme"]')
		?.setAttribute("content", theme === "day" ? "light" : "dark");
}

export function setTheme(theme: Theme) {
	applyTheme(theme);
	try {
		localStorage.setItem(STORAGE_KEY, theme);
	} catch {
		// Private mode: the theme still applies for this visit.
	}
	for (const listener of listeners) {
		listener();
	}
}

export function useTheme(): Theme {
	return useSyncExternalStore(subscribe, readTheme, () => "night");
}
