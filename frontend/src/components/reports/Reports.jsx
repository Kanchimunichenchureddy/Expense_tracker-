import { useEffect, useState } from "react";
import {
    getCategoryReport,
    getMonthlyReport,
    getReportSummary,
    getUserTimezone,
} from "../../api/reports";
import Icon from "../Icon";
import "./Reports.css";

const COMMON_TIMEZONES = [
    { label: "India Standard Time (IST - Asia/Kolkata)", value: "Asia/Kolkata" },
    { label: "Coordinated Universal Time (UTC)", value: "UTC" },
    { label: "US Eastern Time (EST/EDT - New York)", value: "America/New_York" },
    { label: "US Pacific Time (PST/PDT - Los Angeles)", value: "America/Los_Angeles" },
    { label: "British Summer / GMT (London)", value: "Europe/London" },
    { label: "Gulf Standard Time (Dubai)", value: "Asia/Dubai" },
    { label: "Japan Standard Time (Tokyo)", value: "Asia/Tokyo" },
    { label: "Australian Eastern Time (Sydney)", value: "Australia/Sydney" },
];

function money(value) {
    return `₹${parseFloat(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function formatMonth(monthStr) {
    if (!monthStr || !monthStr.includes("-")) return monthStr;
    const [year, month] = monthStr.split("-");
    return new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
    });
}

function Reports({ refreshTrigger }) {
    const detectedTz = getUserTimezone();
    const [selectedTimezone, setSelectedTimezone] = useState(detectedTz);
    const [summary, setSummary] = useState(null);
    const [monthlyData, setMonthlyData] = useState([]);
    const [categoryData, setCategoryData] = useState([]);
    const [categoryFilter, setCategoryFilter] = useState("expense"); // "all", "expense", "income"
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    async function loadReports(tz = selectedTimezone, catType = categoryFilter) {
        setLoading(true);
        setError("");
        try {
            const catQuery = catType === "all" ? null : catType;
            const [sumRes, monthRes, catRes] = await Promise.all([
                getReportSummary(),
                getMonthlyReport(tz),
                getCategoryReport(catQuery),
            ]);

            setSummary(sumRes);
            setMonthlyData(monthRes);
            setCategoryData(catRes);
        } catch (err) {
            setError(err.message || "Failed to load reports. Please make sure you are logged in.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadReports(selectedTimezone, categoryFilter);
    }, [selectedTimezone, categoryFilter, refreshTrigger]);

    const maxCategoryAmount = Math.max(
        ...categoryData.map((c) => parseFloat(c.total_amount || 0)),
        1
    );

    return (
        <div className="page">
            <div className="page-head">
                <div>
                    <h1 className="page-title">Reports</h1>
                    <p className="page-sub">
                        Monthly totals and category breakdowns, grouped by the timezone you choose.
                    </p>
                </div>

                <div className="page-actions">
                    <select
                        className="form-select tz-select"
                        aria-label="Reporting timezone"
                        value={selectedTimezone}
                        onChange={(e) => setSelectedTimezone(e.target.value)}
                    >
                        {!COMMON_TIMEZONES.some((tz) => tz.value === detectedTz) && (
                            <option value={detectedTz}>Detected: {detectedTz}</option>
                        )}
                        {COMMON_TIMEZONES.map((tz) => (
                            <option key={tz.value} value={tz.value}>
                                {tz.label} {tz.value === detectedTz ? " (your device)" : ""}
                            </option>
                        ))}
                    </select>

                    <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => loadReports(selectedTimezone, categoryFilter)}
                    >
                        <Icon name="refresh" size={15} />
                        Refresh
                    </button>
                </div>
            </div>

            {error && <div className="reports-alert error">{error}</div>}

            {summary && (
                <div className="stat-grid">
                    <div className="stat income">
                        <span className="stat-label">Total income</span>
                        <span className="stat-value">+{money(summary.total_income)}</span>
                        <span className="stat-note">Lifetime inflows</span>
                    </div>
                    <div className="stat expense">
                        <span className="stat-label">Total expenses</span>
                        <span className="stat-value">-{money(summary.total_expense)}</span>
                        <span className="stat-note">Lifetime outflows</span>
                    </div>
                    <div className="stat net">
                        <span className="stat-label">Net balance</span>
                        <span className="stat-value">
                            {parseFloat(summary.net_balance) >= 0 ? "+" : "-"}
                            {money(Math.abs(parseFloat(summary.net_balance)))}
                        </span>
                        <span className="stat-note">Savings rate {summary.savings_rate_percent}%</span>
                    </div>
                </div>
            )}

            {loading ? (
                <div className="loading-block">
                    <div className="spinner"></div>
                    <p>Calculating reports in {selectedTimezone}…</p>
                </div>
            ) : (
                <>
                    {/* Monthly table */}
                    <section className="card">
                        <div className="card-head">
                            <div>
                                <h2 className="card-title">Monthly totals</h2>
                                <span className="card-sub">
                                    Transactions grouped by month in {selectedTimezone}
                                </span>
                            </div>
                            <span className="badge">{monthlyData.length} months</span>
                        </div>

                        <div className="card-pad report-table-wrap">
                            {monthlyData.length === 0 ? (
                                <div className="empty-state">
                                    <strong>No monthly data yet</strong>
                                    Add income or expenses to see monthly totals.
                                </div>
                            ) : (
                                <table className="report-table">
                                    <thead>
                                        <tr>
                                            <th>Month</th>
                                            <th className="num">Income</th>
                                            <th className="num">Expenses</th>
                                            <th className="num">Net savings</th>
                                            <th className="center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {monthlyData.map((row) => {
                                            const net = parseFloat(row.net_savings);
                                            const isSaved = net >= 0;
                                            return (
                                                <tr key={row.month}>
                                                    <td>
                                                        <span className="table-month">
                                                            {formatMonth(row.month)}
                                                        </span>
                                                    </td>
                                                    <td className="num text-income">
                                                        +{money(row.total_income)}
                                                    </td>
                                                    <td className="num text-expense">
                                                        -{money(row.total_expense)}
                                                    </td>
                                                    <td
                                                        className={`num ${
                                                            isSaved ? "text-income" : "text-expense"
                                                        }`}
                                                    >
                                                        {isSaved ? "+" : "-"}
                                                        {money(Math.abs(net))}
                                                    </td>
                                                    <td className="center">
                                                        <span
                                                            className={`badge ${
                                                                isSaved
                                                                    ? "badge-income"
                                                                    : "badge-expense"
                                                            }`}
                                                        >
                                                            {isSaved ? "Surplus" : "Deficit"}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </section>

                    {/* Category breakdown */}
                    <section className="card">
                        <div className="card-head">
                            <div>
                                <h2 className="card-title">Totals by category</h2>
                                <span className="card-sub">Where money came from and went</span>
                            </div>

                            <div className="segmented" role="group" aria-label="Category type">
                                <button
                                    type="button"
                                    className={`segmented-btn ${categoryFilter === "expense" ? "active" : ""}`}
                                    onClick={() => setCategoryFilter("expense")}
                                >
                                    Expenses
                                </button>
                                <button
                                    type="button"
                                    className={`segmented-btn ${categoryFilter === "income" ? "active" : ""}`}
                                    onClick={() => setCategoryFilter("income")}
                                >
                                    Income
                                </button>
                                <button
                                    type="button"
                                    className={`segmented-btn ${categoryFilter === "all" ? "active" : ""}`}
                                    onClick={() => setCategoryFilter("all")}
                                >
                                    All
                                </button>
                            </div>
                        </div>

                        <div className="card-pad">
                            {categoryData.length === 0 ? (
                                <div className="empty-state">
                                    No category activity for this filter.
                                </div>
                            ) : (
                                <div className="cat-bar-list">
                                    {categoryData.map((cat) => {
                                        const amount = parseFloat(cat.total_amount);
                                        const percentOfMax = (amount / maxCategoryAmount) * 100;
                                        const isIncome = cat.category_type === "income";

                                        return (
                                            <div className="cat-bar" key={cat.category_id}>
                                                <div className="cat-bar-head">
                                                    <div className="cat-bar-id">
                                                        <span className="cat-bar-name">
                                                            {cat.category_name}
                                                        </span>
                                                        <span className="cat-bar-count">
                                                            {cat.transaction_count} txn
                                                            {cat.transaction_count === 1 ? "" : "s"}
                                                        </span>
                                                    </div>
                                                    <strong
                                                        className={
                                                            isIncome ? "text-income" : "text-expense"
                                                        }
                                                    >
                                                        {isIncome ? "+" : "-"}
                                                        {money(amount)}
                                                    </strong>
                                                </div>

                                                <div className="cat-bar-track">
                                                    <div
                                                        className={`cat-bar-fill ${
                                                            isIncome ? "income" : "expense"
                                                        }`}
                                                        style={{
                                                            width: `${Math.max(percentOfMax, 4)}%`,
                                                        }}
                                                    ></div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}

export default Reports;
