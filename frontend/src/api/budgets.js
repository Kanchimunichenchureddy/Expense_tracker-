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

export async function getBudgets(month = null) {
    const query = month ? `?month=${encodeURIComponent(month)}` : "";
    const response = await fetch(`${API_BASE_URL}/budgets${query}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    if (!response.ok) {
        throw new Error("Failed to load budgets");
    }
    return response.json();
}

export async function setBudget(budgetData) {
    const response = await fetch(`${API_BASE_URL}/budgets`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(budgetData),
    });
    if (!response.ok) {
        throw new Error("Failed to save budget");
    }
    return response.json();
}

export async function deleteBudget(budgetId) {
    const response = await fetch(`${API_BASE_URL}/budgets/${budgetId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    if (!response.ok) {
        throw new Error("Failed to delete budget");
    }
}