/**
 * Tiny inline icon set.
 *
 * Usage: <Icon name="wallet" size={18} />
 *
 * All icons share one 24x24 grid and use `currentColor`, so they inherit the
 * text colour of whatever they sit inside. Keeping them local avoids adding an
 * icon dependency to the project.
 */
const PATHS = {
    dashboard: "M4 4h6v6H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 14h6v6H4z",
    transactions: "M7 4v13M4 14l3 3 3-3M17 20V7M14 10l3-3 3 3",
    wallet:
        "M3 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2M3 8v9a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5a2 2 0 0 1-2-2zM16.5 12.5h.01",
    budget: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 12l4.5-4.5M12 8v4h4",
    recurring: "M17 3l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 21l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3",
    reports: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    menu: "M3 6h18M3 12h18M3 18h18",
    close: "M6 6l12 12M18 6L6 18",
    logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
    sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
    moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
    plus: "M12 5v14M5 12h14",
    edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
    trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6",
    refresh: "M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6",
    arrowRight: "M5 12h14M13 6l6 6-6 6",
    arrowUpRight: "M7 17L17 7M9 7h8v8",
    spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
    calendar: "M8 2v4M16 2v4M3 10h18M5 6h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z",
    check: "M20 6L9 17l-5-5",
};

function Icon({ name, size = 18, className = "", strokeWidth = 1.8 }) {
    const path = PATHS[name];

    if (!path) {
        return null;
    }

    return (
        <svg
            className={`icon ${className}`.trim()}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
        >
            <path d={path} />
        </svg>
    );
}

export default Icon;
