import { useEffect, useState } from "react";
import { deleteBudget, getBudgets, setBudget } from "../../api/budgets";
import { getCategories } from "../../api/categories";
import Icon from "../Icon";
import "./Budgets.css";

function getCurrentMonthString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
}

// "2026-07" -> "July 2026"
function formatMonth(value) {
    if (!value || !value.includes("-")) return value;
    const [year, month] = value.split("-");
    return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
    });
}

function money(value) {
    return `₹${parseFloat(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function Budgets({ refreshTrigger }) {
    const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthString());
    const [budgets, setBudgets] = useState([]);
    const [categories, setCategories] = useState([]);
    const [formData, setFormData] = useState({
        category_id: "",
        amount: "",
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function loadData() {
        setLoading(true);
        setError("");
        try {
            const [budgetRes, catRes] = await Promise.all([
                getBudgets(selectedMonth),
                getCategories(),
            ]);
            setBudgets(budgetRes);
            const expenseCats = catRes.filter((c) => c.category_type === "expense");
            setCategories(expenseCats);

            if (expenseCats.length > 0 && !formData.category_id) {
                setFormData((prev) => ({ ...prev, category_id: String(expenseCats[0].id) }));
            }
        } catch (err) {
            setError(err.message || "Failed to load budget data");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();
    }, [selectedMonth, refreshTrigger]);

    function handleInputChange(e) {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setMessage("");
        setError("");
        setSaving(true);

        try {
            await setBudget({
                category_id: parseInt(formData.category_id, 10),
                month: selectedMonth,
                amount: parseFloat(formData.amount),
            });
            setMessage("Budget saved. Existing limits for this category were updated.");
            setFormData((prev) => ({ ...prev, amount: "" }));
            await loadData();
        } catch (err) {
            setError(err.message || "Failed to save budget");
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(id) {
        if (!window.confirm("Delete this budget limit?")) return;
        try {
            await deleteBudget(id);
            setBudgets((prev) => prev.filter((b) => b.id !== id));
            setMessage("Budget removed.");
        } catch (err) {
            setError(err.message);
        }
    }

    const totalLimit = budgets.reduce((sum, b) => sum + parseFloat(b.amount || 0), 0);
    const totalSpent = budgets.reduce((sum, b) => sum + parseFloat(b.spent || 0), 0);

    return (
        <div className="page">
            <div className="page-head">
                <div>
                    <h1 className="page-title">Budgets</h1>
                    <p className="page-sub">
                        Set a monthly spending cap per category. You get a warning at 80% and an
                        alert when a limit is crossed.
                    </p>
                </div>

                <div className="page-actions">
                    <label className="month-picker">
                        <span className="toolbar-label">Month</span>
                        <input
                            type="month"
                            className="month-input"
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(e.target.value)}
                        />
                    </label>
                </div>
            </div>

            {!loading && budgets.length > 0 && (
                <div className="stat-grid">
                    <div className="stat">
                        <span className="stat-label">Total budget</span>
                        <span className="stat-value">{money(totalLimit)}</span>
                        <span className="stat-note">{formatMonth(selectedMonth)}</span>
                    </div>
                    <div className="stat expense">
                        <span className="stat-label">Spent</span>
                        <span className="stat-value">{money(totalSpent)}</span>
                        <span className="stat-note">
                            {totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0}% of
                            total budget
                        </span>
                    </div>
                    <div className="stat income">
                        <span className="stat-label">Remaining</span>
                        <span className="stat-value">{money(totalLimit - totalSpent)}</span>
                        <span className="stat-note">Left to spend this month</span>
                    </div>
                </div>
            )}

            {/* Set / update a limit */}
            <form className="form-panel" onSubmit={handleSubmit}>
                <div className="form-panel-head">
                    <div>
                        <h2 className="card-title">Set a category limit</h2>
                        <span className="card-sub">
                            Saving the same category again replaces its limit for this month.
                        </span>
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="budget-category">Expense category</label>
                        <select
                            id="budget-category"
                            className="form-select"
                            name="category_id"
                            value={formData.category_id}
                            onChange={handleInputChange}
                            required
                        >
                            {categories.length === 0 && (
                                <option value="">No expense categories yet</option>
                            )}
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="form-group">
                        <label htmlFor="budget-amount">Monthly limit (₹)</label>
                        <input
                            id="budget-amount"
                            type="number"
                            step="0.01"
                            min="1"
                            name="amount"
                            className="form-input"
                            placeholder="e.g. 5000"
                            value={formData.amount}
                            onChange={handleInputChange}
                            required
                        />
                    </div>
                </div>

                <div className="form-actions">
                    <button
                        type="submit"
                        className="btn-primary"
                        disabled={saving || categories.length === 0}
                    >
                        {saving ? (
                            "Saving…"
                        ) : (
                            <>
                                <Icon name="check" size={16} />
                                Save limit
                            </>
                        )}
                    </button>
                    {categories.length === 0 && (
                        <span className="form-hint">
                            Record an expense first — its category will appear here.
                        </span>
                    )}
                </div>
            </form>

            {message && <div className="budget-alert success">{message}</div>}
            {error && <div className="budget-alert error">{error}</div>}

            <div className="section-header-row">
                <div>
                    <h2 className="section-title">Budgets for {formatMonth(selectedMonth)}</h2>
                    <span className="section-subtitle">
                        Progress is calculated from this month&apos;s expenses
                    </span>
                </div>
                <span className="badge">{budgets.length}</span>
            </div>

            {loading ? (
                <div className="loading-block">
                    <div className="spinner"></div>
                    <p>Loading budgets…</p>
                </div>
            ) : budgets.length === 0 ? (
                <div className="empty-state">
                    <strong>No budgets for {formatMonth(selectedMonth)}</strong>
                    Add your first category limit above.
                </div>
            ) : (
                <div className="budget-grid">
                    {budgets.map((b) => {
                        const isExceeded = b.alert_level === "EXCEEDED";
                        const isWarning = b.alert_level === "WARNING";
                        const state = isExceeded ? "exceeded" : isWarning ? "warning" : "healthy";

                        return (
                            <article className={`budget-card ${state}`} key={b.id}>
                                <div className="budget-card-top">
                                    <div className="budget-card-id">
                                        <strong className="budget-cat-name">{b.category_name}</strong>
                                        <span className={`badge budget-status ${state}`}>
                                            {isExceeded
                                                ? "Limit exceeded"
                                                : isWarning
                                                  ? "Warning · 80%+"
                                                  : "On track"}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        className="icon-btn budget-delete"
                                        onClick={() => handleDelete(b.id)}
                                        title="Delete budget"
                                        aria-label={`Delete budget for ${b.category_name}`}
                                    >
                                        <Icon name="trash" size={15} />
                                    </button>
                                </div>

                                <div className="budget-figures">
                                    <span className="budget-spent">{money(b.spent)}</span>
                                    <span className="budget-of">of {money(b.amount)}</span>
                                </div>

                                <div className="budget-progress">
                                    <div className="budget-track">
                                        <div
                                            className={`budget-fill ${state}`}
                                            style={{ width: `${Math.min(Number(b.percentage), 100)}%` }}
                                        ></div>
                                    </div>
                                    <span className="budget-percent">{b.percentage}%</span>
                                </div>

                                <div className="budget-foot">
                                    Remaining{" "}
                                    <strong className={parseFloat(b.remaining) < 0 ? "text-expense" : ""}>
                                        {money(b.remaining)}
                                    </strong>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default Budgets;
