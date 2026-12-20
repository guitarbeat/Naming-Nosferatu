import { useSyncExternalStore } from "react";

export type Theme = "day" | "night";
export type ThemeStyle = "electron" | "playbill";

export interface ThemeStyleMeta {
	id: ThemeStyle;
	label: string;
	shortLabel: string;
	description: string;
	themeColor: Record<Theme, string>;
}

export const THEME_STYLES: readonly ThemeStyleMeta[] = [
	{
		id: "electron",
		label: "Electron",
		shortLabel: "Electron",
		description: "Crisp slate & sky-indigo architectural theme inspired by electron.alw.lol",
		themeColor: { night: "#090d16", day: "#f8fafc" },
	},
	{
		id: "playbill",
		label: "Playbill",
		shortLabel: "Playbill",
		description: "Theatrical midnight velvet & matinee playbill paper",
		themeColor: { night: "#1e1130", day: "#fcf0f3" },
	},
] as const;

const DEFAULT_STYLE: ThemeStyle = "electron";
const THEME_STORAGE_KEY = "nn-theme";
const STYLE_STORAGE_KEY = "nn-style";

const themeListeners = new Set<() => void>();
const styleListeners = new Set<() => void>();

function isThemeStyle(value: string | undefined | null): value is ThemeStyle {
	return THEME_STYLES.some((preset) => preset.id === value);
}

function getStyleMeta(style: ThemeStyle): ThemeStyleMeta {
	return THEME_STYLES.find((preset) => preset.id === style) ?? THEME_STYLES[0];
}

function readTheme(): Theme {
	return document.documentElement.dataset.theme === "day" ? "day" : "night";
}

function readThemeStyle(): ThemeStyle {
	const raw = document.documentElement.dataset.style;
	return isThemeStyle(raw) ? raw : DEFAULT_STYLE;
}

function syncDocumentChrome(style: ThemeStyle, theme: Theme) {
	const root = document.documentElement;
	root.dataset.style = style;
	root.dataset.theme = theme;
	root.classList.toggle("dark", theme === "night");
	root.style.colorScheme = theme === "day" ? "light" : "dark";
	const meta = getStyleMeta(style);
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute("content", meta.themeColor[theme]);
	document
		.querySelector('meta[name="color-scheme"]')
		?.setAttribute("content", theme === "day" ? "light" : "dark");
}

function subscribeTheme(listener: () => void) {
	themeListeners.add(listener);
	return () => {
		themeListeners.delete(listener);
	};
}

function subscribeStyle(listener: () => void) {
	styleListeners.add(listener);
	return () => {
		styleListeners.delete(listener);
	};
}

export function setTheme(theme: Theme) {
	syncDocumentChrome(readThemeStyle(), theme);
	try {
		localStorage.setItem(THEME_STORAGE_KEY, theme);
	} catch {
		// Private mode: the theme still applies for this visit.
	}
	for (const listener of themeListeners) {
		listener();
	}
}

export function setThemeStyle(style: ThemeStyle) {
	syncDocumentChrome(style, readTheme());
	try {
		localStorage.setItem(STYLE_STORAGE_KEY, style);
	} catch {
		// Private mode: the style still applies for this visit.
	}
	for (const listener of styleListeners) {
		listener();
	}
}

export function getNextThemeStyle(current: ThemeStyle): ThemeStyleMeta {
	const idx = THEME_STYLES.findIndex((preset) => preset.id === current);
	return THEME_STYLES[(idx + 1) % THEME_STYLES.length];
}

export function useTheme(): Theme {
	return useSyncExternalStore(subscribeTheme, readTheme, () => "night");
}

export function useThemeStyle(): ThemeStyle {
	return useSyncExternalStore(subscribeStyle, readThemeStyle, () => DEFAULT_STYLE);
}
