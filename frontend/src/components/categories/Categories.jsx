import { useCallback, useEffect, useState } from "react";
import { getAccounts } from "../../api/accounts";
import { createCategory, getCategories } from "../../api/categories";
import {
    createTransaction,
    deleteTransaction,
    getTransactions,
    updateTransaction,
} from "../../api/transactions";
import Icon from "../Icon";
import "./Categories.css";

// Empty values used by the "Add / Edit entry" form.
const emptyForm = {
    name: "",
    category_type: "expense",
    amount: "",
    account_id: "",
    description: "",
};

// Maximum number of entries the backend returns in one request.
// The screen shows the newest entries first, so this is also the page size.
const TRANSACTION_LIMIT = 500;

// ₹1,23,456.78
function money(value) {
    return `₹${Number(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

// "12 Mar 2026"
function formatDate(value) {
    if (!value) return "";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

/** One row in the entry list. */
function EntryRow({ item, isEditing, isDeleting, onEdit, onDelete }) {
    const isIncome = item.transaction_type === "income";
    const title = item.category_name || item.description || "Entry";
    const note = item.description && item.description !== item.category_name ? item.description : "";

    return (
        <div className={`entry-row ${isIncome ? "income" : "expense"} ${isEditing ? "editing" : ""}`}>
            <span className={`entry-mark ${isIncome ? "income" : "expense"}`}>
                {isIncome ? "+" : "−"}
            </span>

            <div className="entry-main">
                <div className="entry-title-row">
                    <span className="entry-name">{title}</span>
                    <span className={`badge ${isIncome ? "badge-income" : "badge-expense"}`}>
                        {isIncome ? "Income" : "Expense"}
                    </span>
                </div>
                {note && <span className="entry-note">{note}</span>}
                <span className="entry-meta">
                    {item.account_name} · {formatDate(item.transaction_date)}
                </span>
            </div>

            <span className={`entry-amount ${isIncome ? "income" : "expense"}`}>
                {isIncome ? "+" : "-"}
                {money(item.amount)}
            </span>

            <div className="entry-actions">
                <button
                    type="button"
                    className="btn-icon-edit"
                    onClick={() => onEdit(item)}
                    disabled={isDeleting}
                >
                    <Icon name="edit" size={13} />
                    Edit
                </button>
                <button
                    type="button"
                    className="btn-icon-delete"
                    onClick={() => onDelete(item)}
                    disabled={isDeleting}
                >
                    <Icon name="trash" size={13} />
                    {isDeleting ? "Deleting…" : "Delete"}
                </button>
            </div>
        </div>
    );
}

function Categories({ onBalanceChange }) {
    // Data loaded from the API.
    const [entries, setEntries] = useState([]); // transactions (income + expenses)
    const [accounts, setAccounts] = useState([]); // used for the account dropdown
    const [categories, setCategories] = useState([]); // used to reuse existing category names

    // Form state. `editingId === null` means "create", otherwise "update".
    const [formData, setFormData] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);

    // Filters for the list below the form.
    const [accountFilter, setAccountFilter] = useState("all");
    const [typeFilter, setTypeFilter] = useState("all");

    // UI state.
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    /**
     * Loads accounts, categories and transactions in one go.
     *
     * We always reload from the server after a create/update/delete instead of
     * patching the local arrays by hand. That keeps three things in sync:
     *   1. the entry list,
     *   2. the account balances shown in the dropdown (the backend changed them),
     *   3. the category list (a new category may have been created).
     */
    const loadData = useCallback(async (accFilter, tFilter) => {
        try {
            const filters = { limit: TRANSACTION_LIMIT };
            if (accFilter !== "all") {
                filters.account_id = accFilter;
            }
            if (tFilter !== "all") {
                filters.transaction_type = tFilter;
            }

            const [accs, cats, txns] = await Promise.all([
                getAccounts(),
                getCategories(),
                getTransactions(filters),
            ]);

            setAccounts(accs);
            setCategories(cats);
            setEntries(txns);

            // Keep a valid account selected in the form. If no account is
            // selected yet (or the old one was deleted), fall back to the first.
            setFormData((prev) => {
                const stillExists = accs.some((acc) => String(acc.id) === prev.account_id);
                if (stillExists) {
                    return prev;
                }
                return {
                    ...prev,
                    account_id: accs.length > 0 ? String(accs[0].id) : "",
                };
            });
        } catch (err) {
            setError(err.message || "Failed to load income and expense data.");
        } finally {
            setLoading(false);
        }
    }, []);

    // Reload whenever the filters change (and on the first render).
    useEffect(() => {
        loadData(accountFilter, typeFilter);
    }, [accountFilter, typeFilter, loadData]);

    function handleInputChange(event) {
        const { name, value } = event.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    }

    /**
     * Finds a category with the same name and type, or creates it.
     * This lets the user type a new name (e.g. "Ramesh") without a
     * separate "manage categories" step.
     */
    async function resolveCategory(name, categoryType) {
        const existing = categories.find(
            (category) =>
                category.category_type === categoryType &&
                category.name.toLowerCase() === name.toLowerCase()
        );

        if (existing) {
            return existing;
        }

        try {
            return await createCategory({ name, category_type: categoryType });
        } catch (err) {
            // The category may already exist on the server (for example it was
            // created in another tab). Reload the list once before giving up.
            const freshCategories = await getCategories();
            setCategories(freshCategories);
            const match = freshCategories.find(
                (category) =>
                    category.category_type === categoryType &&
                    category.name.toLowerCase() === name.toLowerCase()
            );
            if (match) {
                return match;
            }
            throw err;
        }
    }

    function resetForm() {
        setEditingId(null);
        setFormData((prev) => ({
            ...emptyForm,
            account_id: prev.account_id,
            category_type: prev.category_type,
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setMessage("");
        setError("");

        const name = formData.name.trim();
        const amount = Number(formData.amount);

        // Client-side checks give immediate feedback. The backend validates
        // the same rules again, so bad data can never reach the database.
        if (!name) {
            setError("Please enter a category or person name (e.g. Salary, Ramesh, Groceries).");
            return;
        }
        if (name.length < 2) {
            setError("The name must be at least 2 characters long.");
            return;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
            setError("Please enter a valid amount greater than 0.");
            return;
        }
        if (!formData.account_id) {
            setError("Please create an account first, then select it here.");
            return;
        }

        setSaving(true);
        try {
            // Step 1: find or create the category for this name + type.
            const category = await resolveCategory(name, formData.category_type);

            // Step 2: build the transaction payload.
            const payload = {
                account_id: Number(formData.account_id),
                category_id: category.id,
                amount,
                transaction_type: formData.category_type,
                description: formData.description.trim() || name,
            };

            if (editingId !== null) {
                // UPDATE: the backend reverts the old amount from the old
                // account and applies the new values atomically.
                await updateTransaction(editingId, payload);
                setMessage("Entry updated. Account balances were adjusted automatically.");
            } else {
                // CREATE: the backend adds income / subtracts expense.
                await createTransaction(payload);
                setMessage(
                    `${formData.category_type === "income" ? "Income" : "Expense"} of ${money(
                        amount
                    )} recorded!`
                );
            }

            // Step 3: clear the form and refresh everything from the server.
            resetForm();
            await loadData(accountFilter, typeFilter);

            // Step 4: tell the Accounts / Dashboard screens to refresh too.
            if (onBalanceChange) {
                onBalanceChange();
            }
        } catch (err) {
            setError(err.message || "Could not save the entry.");
        } finally {
            setSaving(false);
        }
    }

    /** Puts one entry into the form and switches the form to "update" mode. */
    function startEditing(item) {
        setEditingId(item.id);
        setFormData({
            name: item.category_name || item.description || "",
            category_type: item.transaction_type,
            amount: String(item.amount),
            account_id: String(item.account_id),
            // Older entries stored the name as the description; don't repeat it.
            description:
                item.description && item.description !== item.category_name ? item.description : "",
        });
        setMessage("");
        setError("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function cancelEditing() {
        resetForm();
        setMessage("");
        setError("");
    }

    /** Deletes an entry. The backend reverts its effect on the account balance. */
    async function handleDelete(item) {
        const label = item.category_name || item.description || "this entry";
        const shouldDelete = window.confirm(
            `Delete "${label}"?\n\nThe amount will be returned to / removed from the account balance.`
        );
        if (!shouldDelete) return;

        setDeletingId(item.id);
        setMessage("");
        setError("");
        try {
            await deleteTransaction(item.id);

            // If the deleted entry was being edited, close the edit form.
            if (editingId === item.id) {
                resetForm();
            }

            // Reload so the list and account balances match the database.
            await loadData(accountFilter, typeFilter);
            setMessage("Entry deleted and the account balance was reverted.");

            if (onBalanceChange) {
                onBalanceChange();
            }
        } catch (err) {
            setError(err.message || "Could not delete the entry.");
        } finally {
            setDeletingId(null);
        }
    }

    // Totals for the entries currently loaded on screen.
    const totalIncome = entries
        .filter((item) => item.transaction_type === "income")
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const totalExpense = entries
        .filter((item) => item.transaction_type === "expense")
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);

    if (loading) {
        return (
            <div className="page">
                <div className="loading-block">
                    <div className="spinner"></div>
                    <p>Loading your entries…</p>
                </div>
            </div>
        );
    }

    return (
        <div className="page">
            <div className="page-head">
                <div>
                    <h1 className="page-title">Income &amp; Expenses</h1>
                    <p className="page-sub">
                        Record money coming in and going out. Account balances update automatically.
                    </p>
                </div>
                <div className="page-actions">
                    <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => loadData(accountFilter, typeFilter)}
                    >
                        <Icon name="refresh" size={15} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Totals for the current view */}
            <div className="stat-grid">
                <div className="stat income">
                    <span className="stat-label">Income in view</span>
                    <span className="stat-value">+{money(totalIncome)}</span>
                </div>
                <div className="stat expense">
                    <span className="stat-label">Expenses in view</span>
                    <span className="stat-value">-{money(totalExpense)}</span>
                </div>
                <div className="stat net">
                    <span className="stat-label">Net</span>
                    <span className="stat-value">
                        {totalIncome - totalExpense >= 0 ? "+" : "-"}
                        {money(Math.abs(totalIncome - totalExpense))}
                    </span>
                </div>
            </div>

            {/* Create / update form */}
            <form className="form-panel" onSubmit={handleSubmit}>
                <div className="form-panel-head">
                    <div>
                        <h2 className="card-title">
                            {editingId !== null ? "Edit transaction" : "Record a transaction"}
                        </h2>
                        <span className="card-sub">
                            {editingId !== null
                                ? "Change any field and save — balances are corrected for you."
                                : "Type a new name and it becomes a category automatically."}
                        </span>
                    </div>

                    <div className="segmented" role="group" aria-label="Transaction type">
                        <button
                            type="button"
                            className={`segmented-btn ${formData.category_type === "income" ? "active" : ""}`}
                            onClick={() =>
                                setFormData((prev) => ({ ...prev, category_type: "income" }))
                            }
                        >
                            Income
                        </button>
                        <button
                            type="button"
                            className={`segmented-btn ${formData.category_type === "expense" ? "active" : ""}`}
                            onClick={() =>
                                setFormData((prev) => ({ ...prev, category_type: "expense" }))
                            }
                        >
                            Expense
                        </button>
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="entry-name">Name / person / source</label>
                        <input
                            id="entry-name"
                            className="form-input"
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleInputChange}
                            placeholder="e.g. Salary, Ramesh, Groceries"
                            maxLength={50}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="entry-amount">Amount (₹)</label>
                        <input
                            id="entry-amount"
                            className="form-input"
                            type="number"
                            step="0.01"
                            min="0.01"
                            name="amount"
                            value={formData.amount}
                            onChange={handleInputChange}
                            placeholder="e.g. 3000"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="entry-account">Account</label>
                        <select
                            id="entry-account"
                            className="form-select"
                            name="account_id"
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
                        <label htmlFor="entry-note">Note (optional)</label>
                        <input
                            id="entry-note"
                            className="form-input"
                            type="text"
                            name="description"
                            value={formData.description}
                            onChange={handleInputChange}
                            placeholder="e.g. October salary, dinner with friends"
                            maxLength={255}
                        />
                    </div>
                </div>

                <div className="form-actions">
                    <button
                        className="btn-primary"
                        type="submit"
                        disabled={saving || accounts.length === 0}
                    >
                        {saving ? (
                            "Saving…"
                        ) : editingId !== null ? (
                            "Update entry"
                        ) : (
                            <>
                                <Icon name="plus" size={16} />
                                Add {formData.category_type === "income" ? "income" : "expense"}
                            </>
                        )}
                    </button>

                    {editingId !== null && (
                        <button className="btn-secondary" type="button" onClick={cancelEditing}>
                            Cancel
                        </button>
                    )}

                    {accounts.length === 0 && (
                        <span className="form-hint">
                            Create an account in the Accounts tab before adding entries.
                        </span>
                    )}
                </div>
            </form>

            {message && <div className="category-alert success">{message}</div>}
            {error && <div className="category-alert error">{error}</div>}

            {/* Filters */}
            <div className="toolbar">
                <span className="toolbar-label">Filter entries</span>
                <div className="toolbar-group">
                    <select
                        className="filter-select"
                        aria-label="Filter by account"
                        value={accountFilter}
                        onChange={(e) => {
                            setAccountFilter(e.target.value);
                            cancelEditing();
                        }}
                    >
                        <option value="all">All accounts</option>
                        {accounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                                {acc.name}
                            </option>
                        ))}
                    </select>

                    <select
                        className="filter-select"
                        aria-label="Filter by type"
                        value={typeFilter}
                        onChange={(e) => {
                            setTypeFilter(e.target.value);
                            cancelEditing();
                        }}
                    >
                        <option value="all">All types</option>
                        <option value="income">Income only</option>
                        <option value="expense">Expense only</option>
                    </select>

                    {(accountFilter !== "all" || typeFilter !== "all") && (
                        <button
                            type="button"
                            className="btn-filter-reset"
                            onClick={() => {
                                setAccountFilter("all");
                                setTypeFilter("all");
                                cancelEditing();
                            }}
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Entries */}
            <section className="card">
                <div className="card-head">
                    <div>
                        <h2 className="card-title">Transactions</h2>
                        <span className="card-sub">
                            {entries.length} entr{entries.length === 1 ? "y" : "ies"} · newest first
                        </span>
                    </div>
                </div>

                <div className="card-pad">
                    {entries.length === 0 ? (
                        <div className="empty-state">
                            <strong>No entries here yet</strong>
                            Use the form above to record your first income or expense.
                        </div>
                    ) : (
                        <div className="entry-list">
                            {entries.map((item) => (
                                <EntryRow
                                    key={item.id}
                                    item={item}
                                    isEditing={editingId === item.id}
                                    isDeleting={deletingId === item.id}
                                    onEdit={startEditing}
                                    onDelete={handleDelete}
                                />
                            ))}
                        </div>
                    )}

                    {entries.length >= TRANSACTION_LIMIT && (
                        <p className="list-limit-note">
                            Showing the {TRANSACTION_LIMIT} most recent entries. Use the filters above
                            to narrow the list.
                        </p>
                    )}
                </div>
            </section>
        </div>
    );
}

export default Categories;
