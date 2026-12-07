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

export async function createCategory(categoryData) {
    const response = await fetch(`${API_BASE_URL}/categories`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(categoryData),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Failed to create category"));
    }
    return data;
}

export async function getCategories(categoryType = null) {
    let url = `${API_BASE_URL}/categories`;
    if (categoryType) {
        url += `?category_type=${categoryType}`;
    }
    const response = await fetch(url, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Failed to fetch categories"));
    }
    return data;
}

export async function updateCategory(categoryId, categoryData) {
    const response = await fetch(`${API_BASE_URL}/categories/${categoryId}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify(categoryData),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Failed to update category"));
    }
    return data;
}

export async function deleteCategory(categoryId) {
    const response = await fetch(`${API_BASE_URL}/categories/${categoryId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    if (!response.ok) {
        let message = "Failed to delete category";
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
