import { useState } from "react";
import { getCurrentUser, loginUser, registerUser, saveAccessToken } from "../../api/auth";
import Icon from "../Icon";
import "./Auth.css";

const HIGHLIGHTS = [
    {
        icon: "wallet",
        title: "All accounts in one place",
        text: "Bank, cash and wallet balances that update with every entry.",
    },
    {
        icon: "budget",
        title: "Budgets that warn you early",
        text: "A gentle nudge at 80% and a clear alert when a limit is crossed.",
    },
    {
        icon: "reports",
        title: "Reports you can trust",
        text: "Monthly and category breakdowns, grouped by your timezone.",
    },
];

function AuthScreen({ onLoginSuccess }) {
    const [isLogin, setIsLogin] = useState(true);
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    function handleChange(e) {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    }

    function switchMode(loginMode) {
        setIsLogin(loginMode);
        setError("");
        setSuccessMessage("");
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setSuccessMessage("");
        setLoading(true);

        try {
            if (isLogin) {
                const res = await loginUser({
                    email: formData.email,
                    password: formData.password,
                });
                saveAccessToken(res.access_token);
                const user = await getCurrentUser();
                onLoginSuccess(user);
            } else {
                await registerUser({
                    name: formData.name,
                    email: formData.email,
                    password: formData.password,
                });
                setSuccessMessage("Account created. Signing you in…");
                // Automatically log the user in right after registering.
                const res = await loginUser({
                    email: formData.email,
                    password: formData.password,
                });
                saveAccessToken(res.access_token);
                const user = await getCurrentUser();
                onLoginSuccess(user);
            }
        } catch (err) {
            setError(err.message || "Authentication failed");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="auth-page">
            <div className="auth-layout">
                {/* -------------------------- Brand panel ------------------------- */}
                <aside className="auth-aside">
                    <div className="auth-brand-row">
                        <span className="brand-mark">₹</span>
                        <span className="auth-brand-name">ExpenseTracker</span>
                    </div>

                    <div className="auth-aside-copy">
                        <h1 className="auth-headline">Every rupee, clearly accounted for.</h1>
                        <p className="auth-lead">
                            A calm, private place to track income, expenses, budgets and monthly
                            bills — without spreadsheets.
                        </p>

                        <ul className="auth-points">
                            {HIGHLIGHTS.map((item) => (
                                <li key={item.title} className="auth-point">
                                    <span className="auth-point-icon">
                                        <Icon name={item.icon} size={16} />
                                    </span>
                                    <div>
                                        <strong>{item.title}</strong>
                                        <span>{item.text}</span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <p className="auth-aside-foot">
                        Your data stays in your own database. No ads, no selling.
                    </p>
                </aside>

                {/* --------------------------- Form panel ------------------------- */}
                <section className="auth-panel">
                    <div className="auth-panel-head">
                        <h2 className="auth-title">
                            {isLogin ? "Welcome back" : "Create your account"}
                        </h2>
                        <p className="auth-sub">
                            {isLogin
                                ? "Sign in to pick up where you left off."
                                : "It takes less than a minute to get started."}
                        </p>
                    </div>

                    <div className="segmented auth-tabs" role="group" aria-label="Authentication mode">
                        <button
                            type="button"
                            className={`segmented-btn ${isLogin ? "active" : ""}`}
                            onClick={() => switchMode(true)}
                        >
                            Sign in
                        </button>
                        <button
                            type="button"
                            className={`segmented-btn ${!isLogin ? "active" : ""}`}
                            onClick={() => switchMode(false)}
                        >
                            Create account
                        </button>
                    </div>

                    {error && <div className="auth-alert error">{error}</div>}
                    {successMessage && <div className="auth-alert success">{successMessage}</div>}

                    <form className="auth-form" onSubmit={handleSubmit}>
                        {!isLogin && (
                            <div className="auth-field">
                                <label htmlFor="auth-name">Full name</label>
                                <input
                                    id="auth-name"
                                    className="auth-input"
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="e.g. Teja Kanchi"
                                    autoComplete="name"
                                    required
                                />
                            </div>
                        )}

                        <div className="auth-field">
                            <label htmlFor="auth-email">Email address</label>
                            <input
                                id="auth-email"
                                className="auth-input"
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="name@example.com"
                                autoComplete="email"
                                required
                            />
                        </div>

                        <div className="auth-field">
                            <label htmlFor="auth-password">Password</label>
                            <input
                                id="auth-password"
                                className="auth-input"
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="••••••••"
                                autoComplete={isLogin ? "current-password" : "new-password"}
                                minLength={isLogin ? undefined : 8}
                                required
                            />
                        </div>

                        <button className="btn-primary auth-submit" type="submit" disabled={loading}>
                            {loading
                                ? isLogin
                                    ? "Signing in…"
                                    : "Creating account…"
                                : isLogin
                                  ? "Sign in"
                                  : "Create account"}
                        </button>
                    </form>

                    <p className="auth-switch">
                        {isLogin ? "New here? " : "Already have an account? "}
                        <button
                            type="button"
                            className="btn-link"
                            onClick={() => switchMode(!isLogin)}
                        >
                            {isLogin ? "Create an account" : "Sign in instead"}
                        </button>
                    </p>
                </section>
            </div>
        </div>
    );
}

export default AuthScreen;
