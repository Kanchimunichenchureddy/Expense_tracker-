import { useEffect, useState } from "react";
import { getAccounts } from "../../api/accounts";
import { getCategories } from "../../api/categories";
import {
    createRecurringRule,
    deleteRecurringRule,
    getRecurringRules,
    processDueRulesNow,
} from "../../api/recurring";
import Icon from "../Icon";
import "./Recurring.css";

function money(value) {
    return `₹${parseFloat(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function Recurring({ onBalanceChange }) {
    const [rules, setRules] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [formData, setFormData] = useState({
        name: "",
        account_id: "",
        category_id: "",
        amount: "",
        day_of_month: 1,
    });

    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [message, setMessage] = useState("");
    const [jobLog, setJobLog] = useState(null);
    const [error, setError] = useState("");

    async function loadData() {
        setLoading(true);
        setError("");
        try {
            const [rulesRes, accsRes, catsRes] = await Promise.all([
                getRecurringRules(),
                getAccounts(),
                getCategories(),
            ]);
            setRules(rulesRes);
            setAccounts(accsRes);
            const expenseCats = catsRes.filter((c) => c.category_type === "expense");
            setCategories(expenseCats);

            if (accsRes.length > 0 && !formData.account_id) {
                setFormData((prev) => ({ ...prev, account_id: String(accsRes[0].id) }));
            }
            if (expenseCats.length > 0 && !formData.category_id) {
                setFormData((prev) => ({ ...prev, category_id: String(expenseCats[0].id) }));
            }
        } catch (err) {
            setError(err.message || "Failed to load recurring data");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    function handleInputChange(e) {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setMessage("");
        setError("");

        try {
            const created = await createRecurringRule({
                name: formData.name.trim(),
                account_id: parseInt(formData.account_id, 10),
                category_id: parseInt(formData.category_id, 10),
                amount: parseFloat(formData.amount),
                day_of_month: parseInt(formData.day_of_month, 10),
            });
            setRules((prev) => [created, ...prev]);
            setMessage(
                `Recurring rule "${created.name}" created for day ${created.day_of_month} of each month.`
            );
            setFormData((prev) => ({ ...prev, name: "", amount: "" }));
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleDelete(id) {
        if (!window.confirm("Delete this recurring rule?")) return;
        try {
            await deleteRecurringRule(id);
            setRules((prev) => prev.filter((r) => r.id !== id));
            setMessage("Rule deleted.");
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleRunJobNow() {
        setProcessing(true);
        setMessage("");
        setError("");
        setJobLog(null);

        try {
            const result = await processDueRulesNow();
            setJobLog(result);
            setMessage(
                `Job finished: ${result.transactions_created} transaction(s) created, ${result.skipped_already_executed} skipped (already processed).`
            );
            if (onBalanceChange) onBalanceChange();
            await loadData();
        } catch (err) {
            setError(err.message);
        } finally {
            setProcessing(false);
        }
    }

    const monthlyTotal = rules.reduce((sum, r) => sum + parseFloat(r.amount || 0), 0);

    return (
        <div className="page">
            <div className="page-head">
                <div>
                    <h1 className="page-title">Recurring expenses</h1>
                    <p className="page-sub">
                        Automate monthly bills such as rent or subscriptions. Each rule runs once per
                        month, so nothing is charged twice.
                    </p>
                </div>

                <div className="page-actions">
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={handleRunJobNow}
                        disabled={processing}
                    >
                        <Icon name="recurring" size={16} />
                        {processing ? "Processing…" : "Run due rules now"}
                    </button>
                </div>
            </div>

            {!loading && rules.length > 0 && (
                <div className="stat-grid">
                    <div className="stat">
                        <span className="stat-label">Active rules</span>
                        <span className="stat-value">{rules.length}</span>
                    </div>
                    <div className="stat expense">
                        <span className="stat-label">Committed each month</span>
                        <span className="stat-value">{money(monthlyTotal)}</span>
                    </div>
                </div>
            )}

            {jobLog && (
                <div className="job-log">
                    <div className="job-log-head">
                        <Icon name="check" size={16} />
                        Background job log
                    </div>
                    <ul>
                        {jobLog.details.map((item, idx) => (
                            <li key={idx} className="job-log-item">
                                {item}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Create a rule */}
            <form className="form-panel" onSubmit={handleSubmit}>
                <div className="form-panel-head">
                    <div>
                        <h2 className="card-title">Add a recurring rule</h2>
                        <span className="card-sub">
                            The expense is recorded automatically on the chosen day of the month.
                        </span>
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="rule-name">Rule name</label>
                        <input
                            id="rule-name"
                            type="text"
                            name="name"
                            className="form-input"
                            placeholder="e.g. House rent, Internet bill"
                            value={formData.name}
                            onChange={handleInputChange}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="rule-amount">Amount (₹)</label>
                        <input
                            id="rule-amount"
                            type="number"
                            step="0.01"
                            min="1"
                            name="amount"
                            className="form-input"
                            placeholder="e.g. 15000"
                            value={formData.amount}
                            onChange={handleInputChange}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="rule-day">Day of month</label>
                        <input
                            id="rule-day"
                            type="number"
                            min="1"
                            max="31"
                            name="day_of_month"
                            className="form-input"
                            value={formData.day_of_month}
                            onChange={handleInputChange}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="rule-account">Deduct from</label>
                        <select
                            id="rule-account"
                            name="account_id"
                            className="form-select"
                            value={formData.account_id}
                            onChange={handleInputChange}
                            required
                        >
                            {accounts.length === 0 && <option value="">No accounts available</option>}
                            {accounts.map((acc) => (
                                <option key={acc.id} value={acc.id}>
                                    {acc.name} ({acc.currency} {acc.current_balance})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="form-group">
                        <label htmlFor="rule-category">Expense category</label>
                        <select
                            id="rule-category"
                            name="category_id"
                            className="form-select"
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
                </div>

                <div className="form-actions">
                    <button
                        type="submit"
                        className="btn-primary"
                        disabled={accounts.length === 0 || categories.length === 0}
                    >
                        <Icon name="plus" size={16} />
                        Save recurring rule
                    </button>
                    {(accounts.length === 0 || categories.length === 0) && (
                        <span className="form-hint">
                            You need at least one account and one expense category first.
                        </span>
                    )}
                </div>
            </form>

            {message && <div className="recurring-alert success">{message}</div>}
            {error && <div className="recurring-alert error">{error}</div>}

            <div className="section-header-row">
                <h2 className="section-title">Active rules</h2>
                <span className="badge">{rules.length}</span>
            </div>

            {loading ? (
                <div className="loading-block">
                    <div className="spinner"></div>
                    <p>Loading rules…</p>
                </div>
            ) : rules.length === 0 ? (
                <div className="empty-state">
                    <strong>No recurring rules yet</strong>
                    Add your rent or a monthly bill above to automate it.
                </div>
            ) : (
                <div className="rule-grid">
                    {rules.map((r) => (
                        <article className="rule-card" key={r.id}>
                            <div className="rule-card-top">
                                <div className="rule-id">
                                    <strong className="rule-name">{r.name}</strong>
                                    <span className="rule-day">
                                        <Icon name="calendar" size={13} />
                                        Day {r.day_of_month} of every month
                                    </span>
                                </div>
                                <strong className="rule-amount">{money(r.amount)}</strong>
                            </div>

                            <div className="rule-meta">
                                <span>
                                    Account <strong>{r.account_name}</strong>
                                </span>
                                <span>
                                    Category <strong>{r.category_name}</strong>
                                </span>
                            </div>

                            <div className="rule-card-foot">
                                <span className="rule-last">
                                    Last run{" "}
                                    <strong>
                                        {r.last_executed_period ? (
                                            r.last_executed_period
                                        ) : (
                                            <span className="muted">never</span>
                                        )}
                                    </strong>
                                </span>
                                <button
                                    type="button"
                                    className="btn-icon-delete"
                                    onClick={() => handleDelete(r.id)}
                                >
                                    <Icon name="trash" size={13} />
                                    Delete
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}

export default Recurring;
