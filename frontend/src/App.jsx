import { useEffect, useState } from "react";
import { getCurrentUser, removeAccessToken } from "./api/auth";
import { applyTheme, readThemePreference } from "./theme";
import AuthScreen from "./components/auth/AuthScreen";
import Accounts from "./components/accounts/Accounts";
import Categories from "./components/categories/Categories";
import Reports from "./components/reports/Reports";
import Dashboard from "./components/dashboard/Dashboard";
import Budgets from "./components/budgets/Budgets";
import Recurring from "./components/recurring/Recurring";
import Icon from "./components/Icon";
import "./App.css";
import "./styles/ui.css";

// Every screen in the app. The sidebar and the mobile menu are both built from
// this list, so adding a new module is a one-line change here.
const NAV_ITEMS = [
    { key: "dashboard", label: "Dashboard", icon: "dashboard" },
    { key: "expenses", label: "Income & Expenses", icon: "transactions" },
    { key: "accounts", label: "Accounts", icon: "wallet" },
    { key: "budgets", label: "Budgets", icon: "budget" },
    { key: "recurring", label: "Recurring", icon: "recurring" },
    { key: "reports", label: "Reports", icon: "reports" },
];

function App() {
    const [currentUser, setCurrentUser] = useState(null);
    const [authChecking, setAuthChecking] = useState(true);
    const [activeTab, setActiveTab] = useState("dashboard");
    const [accountRefreshTrigger, setAccountRefreshTrigger] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);
    const [theme, setTheme] = useState(readThemePreference);

    // Check if the user is already logged in on page refresh.
    useEffect(() => {
        async function verifyUser() {
            try {
                const user = await getCurrentUser();
                setCurrentUser(user);
            } catch {
                setCurrentUser(null);
            } finally {
                setAuthChecking(false);
            }
        }
        verifyUser();
    }, []);

    // Keep the <html data-theme> attribute in sync with the chosen theme.
    useEffect(() => {
        applyTheme(theme);
    }, [theme]);

    // Single place to change screens: closes the mobile menu and scrolls up.
    function goToTab(key) {
        setActiveTab(key);
        setMenuOpen(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function handleBalanceChange() {
        setAccountRefreshTrigger((prev) => prev + 1);
    }

    function handleLogout() {
        removeAccessToken();
        setCurrentUser(null);
        setActiveTab("dashboard");
    }

    function toggleTheme() {
        setTheme((current) => (current === "dark" ? "light" : "dark"));
    }

    // 1. Initial authentication check loader
    if (authChecking) {
        return (
            <div className="app-boot">
                <div className="app-boot-mark">₹</div>
                <div className="spinner"></div>
                <p>Securing your session…</p>
            </div>
        );
    }

    // 2. Not logged in: show the login / register screen
    if (!currentUser) {
        return <AuthScreen onLoginSuccess={(user) => setCurrentUser(user)} />;
    }

    const userInitials = currentUser.name
        ? currentUser.name
              .split(" ")
              .filter(Boolean)
              .map((part) => part[0])
              .join("")
              .toUpperCase()
              .slice(0, 2)
        : "U";

    const activeLabel = NAV_ITEMS.find((item) => item.key === activeTab)?.label ?? "";

    return (
        <div className="app-shell">
            {/* ---------------------------- Sidebar ---------------------------- */}
            <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
                <div className="sidebar-brand">
                    <span className="brand-mark">₹</span>
                    <div>
                        <div className="brand-name">ExpenseTracker</div>
                        <div className="brand-sub">Personal finance</div>
                    </div>
                    <button
                        type="button"
                        className="icon-btn sidebar-close"
                        onClick={() => setMenuOpen(false)}
                        aria-label="Close menu"
                    >
                        <Icon name="close" />
                    </button>
                </div>

                <nav className="sidebar-nav" aria-label="Main navigation">
                    <span className="nav-label">Workspace</span>
                    {NAV_ITEMS.map((item) => (
                        <button
                            key={item.key}
                            type="button"
                            className={`nav-item ${activeTab === item.key ? "active" : ""}`}
                            onClick={() => goToTab(item.key)}
                            aria-current={activeTab === item.key ? "page" : undefined}
                        >
                            <Icon name={item.icon} />
                            <span>{item.label}</span>
                        </button>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <div className="user-chip">
                        <span className="avatar">{userInitials}</span>
                        <div className="user-meta">
                            <span className="user-name">{currentUser.name}</span>
                            <span className="user-email">{currentUser.email}</span>
                        </div>
                    </div>

                    <div className="sidebar-tools">
                        <button
                            type="button"
                            className="icon-btn"
                            onClick={toggleTheme}
                            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                            aria-label="Toggle colour theme"
                        >
                            <Icon name={theme === "dark" ? "sun" : "moon"} />
                        </button>
                        <button
                            type="button"
                            className="btn-secondary logout-btn"
                            onClick={handleLogout}
                        >
                            <Icon name="logout" size={16} />
                            Log out
                        </button>
                    </div>
                </div>
            </aside>

            {/* Click-away layer for the mobile drawer */}
            {menuOpen && (
                <button
                    type="button"
                    className="sidebar-backdrop"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close menu"
                ></button>
            )}

            <div className="app-body">
                {/* ------------------------- Mobile top bar ---------------------- */}
                <header className="topbar">
                    <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setMenuOpen(true)}
                        aria-label="Open menu"
                    >
                        <Icon name="menu" />
                    </button>
                    <span className="topbar-title">{activeLabel}</span>
                    <button
                        type="button"
                        className="icon-btn"
                        onClick={toggleTheme}
                        aria-label="Toggle colour theme"
                    >
                        <Icon name={theme === "dark" ? "sun" : "moon"} />
                    </button>
                </header>

                {/* --------------------------- Screens -------------------------- */}
                <main className="main-content">
                    {activeTab === "dashboard" && (
                        <Dashboard
                            currentUser={currentUser}
                            onNavigate={goToTab}
                            refreshTrigger={accountRefreshTrigger}
                        />
                    )}

                    {activeTab === "expenses" && (
                        <Categories onBalanceChange={handleBalanceChange} />
                    )}

                    {activeTab === "accounts" && (
                        <Accounts refreshTrigger={accountRefreshTrigger} />
                    )}

                    {activeTab === "reports" && (
                        <Reports refreshTrigger={accountRefreshTrigger} />
                    )}

                    {activeTab === "budgets" && (
                        <Budgets refreshTrigger={accountRefreshTrigger} />
                    )}

                    {activeTab === "recurring" && (
                        <Recurring onBalanceChange={handleBalanceChange} />
                    )}
                </main>
            </div>
        </div>
    );
}

export default App;
