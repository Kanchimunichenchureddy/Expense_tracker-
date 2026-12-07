/**
 * Light / dark theme helper.
 *
 * The chosen theme is stored in localStorage under "et-theme". If the user has
 * never chosen one we follow the operating system preference.
 *
 * `applyTheme` writes <html data-theme="...">, which is what the CSS variables
 * in index.css react to.
 */
const STORAGE_KEY = "et-theme";

export function readThemePreference() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
        return saved;
    }
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    return prefersDark ? "dark" : "light";
}

export function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEY, theme);
}

// Apply the theme as soon as this module is imported (before React paints),
// so the first frame already uses the right palette.
applyTheme(readThemePreference());
