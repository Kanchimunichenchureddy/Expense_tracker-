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


export function getUserTimezone() {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
        return "UTC";
    }
}

export async function getMonthlyReport(timezone = getUserTimezone()) {
    const response = await fetch(`${API_BASE_URL}/reports/monthly?tz=${encodeURIComponent(timezone)}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });

    if (!response.ok) {
        throw new Error("Failed to load monthly reports");
    }
    return response.json();
}

export async function getCategoryReport(categoryType = null) {
    const query = categoryType ? `?category_type=${categoryType}` : "";
    const response = await fetch(`${API_BASE_URL}/reports/by-category${query}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });

    if (!response.ok) {
        throw new Error("Failed to load category reports");
    }
    return response.json();
}

export async function getReportSummary() {
    const response = await fetch(`${API_BASE_URL}/reports/summary`, {
        method: "GET",
        headers: getAuthHeaders(),
    });

    if (!response.ok) {
        throw new Error("Failed to load summary report");
    }
    return response.json();
}