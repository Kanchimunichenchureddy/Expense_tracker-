import { getAccessToken } from "./auth";

const API_BASE_URL = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "";

function getAuthHeaders() {
    const token = getAccessToken();
    if (!token) {
        throw new Error("No authentication token found. Please log in first.");
    }
    return {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
    };
}

function getErrorMessage(data, fallbackMessage) {
    if (typeof data?.detail === "string") {
        return data.detail;
    }
    if (Array.isArray(data?.detail)) {
        return data.detail
            .map((err) => `${err.loc?.[err.loc.length - 1] || "field"}: ${err.msg}`)
            .join(", ");
    }
    return fallbackMessage;
}

export async function createTransaction(transactionData) {
    const payload = {
        account_id: parseInt(transactionData.account_id, 10),
        category_id: parseInt(transactionData.category_id, 10),
        amount: parseFloat(transactionData.amount),
        transaction_type: transactionData.transaction_type,
        description: transactionData.description ? transactionData.description.trim() : null,
        transaction_date: transactionData.transaction_date || undefined,
    };

    const response = await fetch(`${API_BASE_URL}/transactions`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(`Server returned error (${response.status})`);
    }

    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Failed to create transaction"));
    }
    return data;
}

export async function getTransactions(filters = {}) {
    const params = new URLSearchParams();
    if (filters.account_id) params.append("account_id", filters.account_id);
    if (filters.category_id) params.append("category_id", filters.category_id);
    if (filters.transaction_type) params.append("transaction_type", filters.transaction_type);
    if (filters.limit) params.append("limit", filters.limit);
    if (filters.offset) params.append("offset", filters.offset);

    const queryString = params.toString() ? `?${params.toString()}` : "";
    const response = await fetch(`${API_BASE_URL}/transactions${queryString}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(`Server returned error (${response.status})`);
    }

    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Failed to fetch transactions"));
    }
    return data;
}

export async function getTransaction(transactionId) {
    const response = await fetch(`${API_BASE_URL}/transactions/${transactionId}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(`Server returned error (${response.status})`);
    }

    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Failed to fetch transaction"));
    }
    return data;
}

export async function updateTransaction(transactionId, transactionData) {
    const payload = {};
    if (transactionData.account_id !== undefined) payload.account_id = parseInt(transactionData.account_id, 10);
    if (transactionData.category_id !== undefined) payload.category_id = parseInt(transactionData.category_id, 10);
    if (transactionData.amount !== undefined) payload.amount = parseFloat(transactionData.amount);
    if (transactionData.transaction_type !== undefined) payload.transaction_type = transactionData.transaction_type;
    if (transactionData.description !== undefined) payload.description = transactionData.description ? transactionData.description.trim() : null;
    if (transactionData.transaction_date !== undefined) payload.transaction_date = transactionData.transaction_date;

    const response = await fetch(`${API_BASE_URL}/transactions/${transactionId}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(`Server returned error (${response.status})`);
    }

    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Failed to update transaction"));
    }
    return data;
}

export async function deleteTransaction(transactionId) {
    const response = await fetch(`${API_BASE_URL}/transactions/${transactionId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });

    if (!response.ok) {
        let message = "Failed to delete transaction";
        try {
            const data = await response.json();
            message = getErrorMessage(data, message);
        } catch {
            // Non-JSON response
        }
        throw new Error(message);
    }
    return true;
}

