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

export async function getRecurringRules() {
    const res = await fetch(`${API_BASE_URL}/recurring`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load recurring rules");
    return res.json();
}

export async function createRecurringRule(data) {
    const res = await fetch(`${API_BASE_URL}/recurring`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create recurring rule");
    return res.json();
}

export async function deleteRecurringRule(ruleId) {
    const res = await fetch(`${API_BASE_URL}/recurring/${ruleId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to delete recurring rule");
}

export async function processDueRulesNow() {
    const res = await fetch(`${API_BASE_URL}/recurring/process-now`, {
        method: "POST",
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to process recurring rules");
    return res.json();
}