import { useEffect, useState } from "react";
import { createAccount, deleteAccount, getAccounts, updateAccount } from "../../api/accounts";
import Icon from "../Icon";
import "./Accounts.css";

const emptyForm = {
    name: "",
    account_type: "bank",
    opening_balance: "0.00",
    currency: "INR",
};

function Accounts({ refreshTrigger }) {
    const [accounts, setAccounts] = useState([]);
    const [formData, setFormData] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        async function loadAccounts() {
            try {
                const data = await getAccounts();
                setAccounts(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }
        loadAccounts();
    }, [refreshTrigger]);

    function handleChange(event) {
        const { name, value } = event.target;
        setFormData((currentData) => ({
            ...currentData,
            [name]: value,
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setMessage("");
        setError("");
        setSaving(true);

        try {
            if (editingId !== null) {
                const updatedAccount = await updateAccount(editingId, {
                    name: formData.name,
                    account_type: formData.account_type,
                    currency: formData.currency,
                });

                setAccounts((currentAccounts) =>
                    currentAccounts.map((account) =>
                        account.id === editingId ? { ...account, ...updatedAccount } : account
                    )
                );
                setEditingId(null);
                setFormData(emptyForm);
                setMessage("Account updated successfully.");
            } else {
                const newAccount = await createAccount(formData);
                setAccounts((currentAccounts) => [newAccount, ...currentAccounts]);
                setFormData(emptyForm);
                setMessage("Account created successfully.");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    function startEditing(account) {
        setEditingId(account.id);
        setFormData({
            name: account.name,
            account_type: account.account_type,
            opening_balance: account.opening_balance,
            currency: account.currency,
        });
        setMessage("");
        setError("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function cancelEditing() {
        setEditingId(null);
        setFormData(emptyForm);
        setMessage("");
        setError("");
    }

    async function handleDelete(account) {
        const shouldDelete = window.confirm(
            `Delete "${account.name}"?\n\nTransactions linked to this account may also be removed.`
        );
        if (!shouldDelete) return;

        setMessage("");
        setError("");
        try {
            await deleteAccount(account.id);
            setAccounts((currentAccounts) =>
                currentAccounts.filter((item) => item.id !== account.id)
            );
            if (editingId === account.id) {
                cancelEditing();
            }
            setMessage("Account deleted successfully.");
        } catch (err) {
            setError(err.message);
        }
    }

    if (loading) {
        return (
            <div className="page">
                <div className="loading-block">
                    <div className="spinner"></div>
                    <p>Loading accounts…</p>
                </div>
            </div>
        );
    }

    const totalBalance = accounts.reduce(
        (sum, account) => sum + parseFloat(account.current_balance || 0),
        0
    );

    return (
        <div className="page">
            <div className="page-head">
                <div>
                    <h1 className="page-title">Accounts</h1>
                    <p className="page-sub">
                        Your banks, cash and wallets. Balances update automatically with every
                        transaction.
                    </p>
                </div>
            </div>

            <div className="stat-grid">
                <div className="stat">
                    <span className="stat-label">Total balance</span>
                    <span className="stat-value">
                        ₹
                        {totalBalance.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                        })}
                    </span>
                    <span className="stat-note">
                        Across {accounts.length} account{accounts.length === 1 ? "" : "s"}
                    </span>
                </div>
                <div className="stat net">
                    <span className="stat-label">Accounts</span>
                    <span className="stat-value">{accounts.length}</span>
                    <span className="stat-note">Bank, cash and wallet accounts</span>
                </div>
            </div>

            {/* Create / update form */}
            <form className="form-panel" onSubmit={handleSubmit}>
                <div className="form-panel-head">
                    <div>
                        <h2 className="card-title">
                            {editingId !== null ? "Edit account" : "Add an account"}
                        </h2>
                        <span className="card-sub">
                            {editingId !== null
                                ? "Opening balance stays fixed — edit transactions to change the balance."
                                : "Give the account a clear name so entries are easy to recognise."}
                        </span>
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="account-name">Account name</label>
                        <input
                            id="account-name"
                            className="form-input"
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="e.g. HDFC Bank, Cash wallet"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="account-type">Type</label>
                        <select
                            id="account-type"
                            className="form-select"
                            name="account_type"
                            value={formData.account_type}
                            onChange={handleChange}
                        >
                            <option value="bank">Bank</option>
                            <option value="cash">Cash</option>
                            <option value="wallet">Wallet</option>
                            <option value="other">Other</option>
                        </select>
                    </div>

                    <div className="form-group">
                        <label htmlFor="account-opening">Opening balance</label>
                        <input
                            id="account-opening"
                            className="form-input"
                            type="number"
                            name="opening_balance"
                            step="0.01"
                            min="0"
                            value={formData.opening_balance}
                            onChange={handleChange}
                            disabled={editingId !== null}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="account-currency">Currency</label>
                        <input
                            id="account-currency"
                            className="form-input"
                            type="text"
                            name="currency"
                            value={formData.currency}
                            onChange={handleChange}
                            maxLength="3"
                        />
                    </div>
                </div>

                <div className="form-actions">
                    <button className="btn-primary" type="submit" disabled={saving}>
                        {saving ? (
                            "Saving…"
                        ) : editingId !== null ? (
                            "Update account"
                        ) : (
                            <>
                                <Icon name="plus" size={16} />
                                Create account
                            </>
                        )}
                    </button>

                    {editingId !== null && (
                        <button className="btn-secondary" type="button" onClick={cancelEditing}>
                            Cancel
                        </button>
                    )}
                </div>
            </form>

            {message && <div className="category-alert success">{message}</div>}
            {error && <div className="category-alert error">{error}</div>}

            <div className="section-header-row">
                <h2 className="section-title">Your accounts</h2>
                <span className="badge">{accounts.length}</span>
            </div>

            {accounts.length === 0 ? (
                <div className="empty-state">
                    <strong>No accounts yet</strong>
                    Create your first bank or cash wallet above to start tracking money.
                </div>
            ) : (
                <div className="accounts-grid">
                    {accounts.map((account) => (
                        <article className="account-card" key={account.id}>
                            <div className="account-card-top">
                                <span className="account-card-icon">
                                    <Icon name="wallet" size={17} />
                                </span>
                                <div className="account-card-id">
                                    <span className="account-card-name">{account.name}</span>
                                    <span className="badge account-type-badge">
                                        {account.account_type}
                                    </span>
                                </div>
                            </div>

                            <div className="account-card-balance">
                                <span className="stat-label">Current balance</span>
                                <span className="account-balance-value">
                                    {account.currency}{" "}
                                    {parseFloat(account.current_balance).toLocaleString("en-IN", {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                    })}
                                </span>
                            </div>

                            <div className="account-card-foot">
                                <span className="account-opening">
                                    Opening {account.currency}{" "}
                                    {parseFloat(account.opening_balance).toFixed(2)}
                                </span>

                                <div className="account-actions">
                                    <button
                                        type="button"
                                        className="btn-icon-edit"
                                        onClick={() => startEditing(account)}
                                    >
                                        <Icon name="edit" size={13} />
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-icon-delete"
                                        onClick={() => handleDelete(account)}
                                    >
                                        <Icon name="trash" size={13} />
                                        Delete
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}

export default Accounts;
