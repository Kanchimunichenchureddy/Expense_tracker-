import { useEffect, useState } from "react";
import { getAccounts } from "../../api/accounts";
import { getCategoryReport, getMonthlyReport, getReportSummary, getUserTimezone } from "../../api/reports";
import { getTransactions } from "../../api/transactions";
import Icon from "../Icon";
import "./Dashboard.css";

// Formats a number as ₹1,23,456.78
function money(value) {
    return `₹${parseFloat(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

// Turns "2026-07" into "July 2026" (falls back to the raw value).
function monthLabel(value) {
    if (!value || !/^\d{4}-\d{2}$/.test(value)) return value || "";
    const [year, month] = value.split("-");
    return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
    });
}

// Turns "2026-07" into { name: "Jul", year: "26" } for compact chart labels.
function shortMonth(value) {
    if (!value || !/^\d{4}-\d{2}$/.test(value)) return { name: value || "", year: "" };
    const [year, month] = value.split("-");
    return {
        name: new Date(Number(year), Number(month) - 1, 1).toLocaleDateString("en-US", {
            month: "short",
        }),
        year: year.slice(2),
    };
}

// Computed once when the module loads so rendering stays predictable.
const PAGE_LOADED_AT = new Date();
const GREETING =
    PAGE_LOADED_AT.getHours() < 12
        ? "Good morning"
        : PAGE_LOADED_AT.getHours() < 17
          ? "Good afternoon"
          : "Good evening";
const TODAY_LABEL = PAGE_LOADED_AT.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
});

function Dashboard({ currentUser, onNavigate, refreshTrigger }) {
    const [accounts, setAccounts] = useState([]);
    const [recentTxns, setRecentTxns] = useState([]);
    const [summary, setSummary] = useState(null);
    const [monthlyData, setMonthlyData] = useState([]);
    const [topCategories, setTopCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const userTimezone = getUserTimezone();

    async function loadDashboardData() {
        setLoading(true);
        setError("");
        try {
            const [accs, txns, sumRes, monthRes, catRes] = await Promise.all([
                getAccounts(),
                getTransactions({ limit: 5 }),
                getReportSummary(),
                getMonthlyReport(userTimezone),
                getCategoryReport("expense"),
            ]);

            setAccounts(accs);
            setRecentTxns(txns);
            setSummary(sumRes);
            setMonthlyData(monthRes);
            setTopCategories(catRes.slice(0, 4));
        } catch (err) {
            setError(err.message || "Failed to load dashboard data");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadDashboardData();
    }, [refreshTrigger]);

    // Total money across every account.
    const totalBalance = accounts.reduce(
        (sum, acc) => sum + parseFloat(acc.current_balance || 0),
        0
    );

    // Latest month from the monthly report, with a summary fallback.
    const currentMonth = monthlyData[0] || {
        month: "All time",
        total_income: summary?.total_income || 0,
        total_expense: summary?.total_expense || 0,
        net_savings: summary?.net_balance || 0,
    };

    const currentMonthExpense = parseFloat(currentMonth.total_expense || 0);

    if (loading) {
        return (
            <div className="page">
                <div className="loading-block">
                    <div className="spinner"></div>
                    <p>Loading your financial dashboard…</p>
                </div>
            </div>
        );
    }

    return (
        <div className="page">
            {/* Page header */}
            <div className="page-head">
                <div>
                    <h1 className="page-title">
                        {GREETING}
                        {currentUser?.name ? `, ${currentUser.name.split(" ")[0]}` : ""} 👋
                    </h1>
                    <p className="page-sub">Here is how your money is doing today · {TODAY_LABEL}</p>
                </div>

                <div className="page-actions">
                    <button type="button" className="btn-primary" onClick={() => onNavigate("expenses")}>
                        <Icon name="plus" size={16} />
                        Add transaction
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => onNavigate("accounts")}>
                        Manage accounts
                    </button>
                </div>
            </div>

            {error && <div className="dash-alert error">{error}</div>}

            {/* Key numbers */}
            <div className="stat-grid">
                <div className="stat">
                    <span className="stat-label">Total net worth</span>
                    <span className="stat-value">{money(totalBalance)}</span>
                    <span className="stat-note">
                        Across {accounts.length} account{accounts.length === 1 ? "" : "s"}
                    </span>
                </div>

                <div className="stat income">
                    <span className="stat-label">Income · {monthLabel(currentMonth.month)}</span>
                    <span className="stat-value">+{money(currentMonth.total_income)}</span>
                    <span className="stat-note">Money coming in</span>
                </div>

                <div className="stat expense">
                    <span className="stat-label">Expenses · {monthLabel(currentMonth.month)}</span>
                    <span className="stat-value">-{money(currentMonth.total_expense)}</span>
                    <span className="stat-note">Money going out</span>
                </div>

                <div className="stat net">
                    <span className="stat-label">Savings rate</span>
                    <span className="stat-value">{summary?.savings_rate_percent || 0}%</span>
                    <span className="stat-note">
                        Net {parseFloat(summary?.net_balance || 0) >= 0 ? "+" : "-"}
                        {money(Math.abs(parseFloat(summary?.net_balance || 0)))}
                    </span>
                </div>
            </div>

            {/* Cash flow + accounts */}
            <div className="dash-grid">
                <section className="card dash-panel">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title">Monthly cash flow</h2>
                            <span className="card-sub">
                                Income vs expenses grouped by month ({userTimezone})
                            </span>
                        </div>
                        <button type="button" className="btn-link" onClick={() => onNavigate("reports")}>
                            Details <Icon name="arrowRight" size={14} />
                        </button>
                    </div>

                    <div className="card-pad">
                        {monthlyData.length === 0 ? (
                            <div className="empty-state">
                                <strong>No activity yet</strong>
                                Record your first transaction to see the chart.
                            </div>
                        ) : (
                            <>
                                <div className="flow-chart">
                                    {monthlyData.slice(0, 6).map((m) => {
                                        const inc = parseFloat(m.total_income || 0);
                                        const exp = parseFloat(m.total_expense || 0);
                                        const maxVal = Math.max(inc, exp, 1);
                                        const incHeight = Math.max((inc / maxVal) * 100, 3);
                                        const expHeight = Math.max((exp / maxVal) * 100, 3);

                                        return (
                                            <div className="flow-group" key={m.month}>
                                                <div className="flow-bars">
                                                    <div
                                                        className="flow-bar income"
                                                        style={{ height: `${incHeight}%` }}
                                                        title={`Income: ${money(inc)}`}
                                                    ></div>
                                                    <div
                                                        className="flow-bar expense"
                                                        style={{ height: `${expHeight}%` }}
                                                        title={`Expense: ${money(exp)}`}
                                                    ></div>
                                                </div>
                                                <span className="flow-month">
                                                    {shortMonth(m.month).name}
                                                    <small>{shortMonth(m.month).year}</small>
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="chart-legend">
                                    <span className="legend-item">
                                        <span className="legend-dot income"></span> Income
                                    </span>
                                    <span className="legend-item">
                                        <span className="legend-dot expense"></span> Expenses
                                    </span>
                                </div>
                            </>
                        )}
                    </div>
                </section>

                <section className="card dash-panel">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title">Your accounts</h2>
                            <span className="card-sub">Live balances</span>
                        </div>
                        <button type="button" className="btn-link" onClick={() => onNavigate("accounts")}>
                            <Icon name="plus" size={14} /> New
                        </button>
                    </div>

                    <div className="card-pad dash-account-list">
                        {accounts.length === 0 ? (
                            <div className="empty-state">
                                <strong>No accounts yet</strong>
                                Add a bank account or cash wallet to get started.
                            </div>
                        ) : (
                            accounts.map((acc) => (
                                <div className="dash-account" key={acc.id}>
                                    <span className="dash-account-icon">
                                        <Icon name="wallet" size={16} />
                                    </span>
                                    <div className="dash-account-info">
                                        <span className="dash-account-name">{acc.name}</span>
                                        <span className="dash-account-type">{acc.account_type}</span>
                                    </div>
                                    <span className="dash-account-balance">
                                        {acc.currency} {parseFloat(acc.current_balance).toFixed(2)}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </section>
            </div>

            {/* Top categories + recent transactions */}
            <div className="dash-grid">
                <section className="card dash-panel">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title">Top expense categories</h2>
                            <span className="card-sub">Where most of your money goes</span>
                        </div>
                    </div>

                    <div className="card-pad">
                        {topCategories.length === 0 ? (
                            <div className="empty-state">No expenses categorised yet.</div>
                        ) : (
                            <div className="cat-meter-list">
                                {topCategories.map((cat) => (
                                    <div className="cat-meter" key={cat.category_id}>
                                        <div className="cat-meter-head">
                                            <span className="cat-meter-name">{cat.category_name}</span>
                                            <strong className="cat-meter-amount">
                                                {money(cat.total_amount)}
                                            </strong>
                                        </div>
                                        <div className="cat-meter-track">
                                            <div
                                                className="cat-meter-fill"
                                                style={{
                                                    width: `${Math.min(
                                                        (parseFloat(cat.total_amount) /
                                                            (currentMonthExpense || 1)) *
                                                            100,
                                                        100
                                                    )}%`,
                                                }}
                                            ></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </section>

                <section className="card dash-panel">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title">Recent transactions</h2>
                            <span className="card-sub">Latest entries</span>
                        </div>
                        <button type="button" className="btn-link" onClick={() => onNavigate("expenses")}>
                            View all <Icon name="arrowRight" size={14} />
                        </button>
                    </div>

                    <div className="card-pad">
                        {recentTxns.length === 0 ? (
                            <div className="empty-state">No transactions recorded yet.</div>
                        ) : (
                            <div className="txn-list">
                                {recentTxns.map((t) => {
                                    const isIncome = t.transaction_type === "income";
                                    return (
                                        <div className="txn-row" key={t.id}>
                                            <span className={`txn-mark ${isIncome ? "income" : "expense"}`}>
                                                {isIncome ? "+" : "−"}
                                            </span>
                                            <div className="txn-main">
                                                <span className="txn-name">
                                                    {t.category_name || t.description || "Transaction"}
                                                </span>
                                                <span className="txn-meta">
                                                    {t.account_name} ·{" "}
                                                    {new Date(t.transaction_date).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <span className={`txn-amount ${isIncome ? "income" : "expense"}`}>
                                                {isIncome ? "+" : "-"}
                                                {money(t.amount)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
}

export default Dashboard;
