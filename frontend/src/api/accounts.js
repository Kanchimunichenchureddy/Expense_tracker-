import { getAccessToken } from "./auth";

const API_BASE_URL = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "";

function getErrorMessage(data, fallbackMessage) {
    if (typeof data?.detail === "string") {
        return data.detail;
    }
    if (Array.isArray(data?.detail)) {
        return data.detail.map((error) => error.msg).join(", ");
    }
    return fallbackMessage;
}

function getAuthHeaders() {
    const token = getAccessToken();
    if (!token) {
        throw new Error("No authentication token found. Please log in first.");
    }
    return {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
    };
}

export async function createAccount(accountData) {
    const response = await fetch(`${API_BASE_URL}/accounts`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(accountData),
    });
    const data = await response.json();

    if (!response.ok) {
        const message = getErrorMessage(data, "Failed to create account");
        throw new Error(message);
    }
    return data;
}

export async function getAccounts() {
    const response = await fetch(`${API_BASE_URL}/accounts`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    const data = await response.json();

    if (!response.ok) {
        const message = getErrorMessage(data, "Failed to fetch accounts");
        throw new Error(message);
    }
    return data;
}

export async function updateAccount(arg1, arg2) {
    const accountId = typeof arg1 === "object" ? arg2 : arg1;
    const accountData = typeof arg1 === "object" ? arg1 : arg2;

    const response = await fetch(`${API_BASE_URL}/accounts/${accountId}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify(accountData),
    });
    const data = await response.json();

    if (!response.ok) {
        const message = getErrorMessage(data, "Failed to update account");
        throw new Error(message);
    }
    return data;
}

export async function deleteAccount(accountId) {
    const response = await fetch(`${API_BASE_URL}/accounts/${accountId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });

    if (!response.ok) {
        let message = "Failed to delete account";
        try {
            const data = await response.json();
            message = getErrorMessage(data, message);
        } catch {
            // Ignore parse error on non-JSON response
        }
        throw new Error(message);
    }
    return true;
}
