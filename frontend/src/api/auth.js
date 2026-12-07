const API_BASE_URL = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "";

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

export async function registerUser(userData) {
    const payload = {
        name: userData.name?.trim() || "",
        email: userData.email?.trim() || "",
        password: userData.password || "",
    };

    const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        body: JSON.stringify(payload),
    });

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(`Server returned error (${response.status})`);
    }

    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Registration failed"));
    }

    return data;
}

export async function loginUser(loginData) {
    const payload = {
        email: loginData.email?.trim() || "",
        password: loginData.password || "",
    };

    const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        body: JSON.stringify(payload),
    });

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(`Server returned error (${response.status}). Ensure backend is running.`);
    }

    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Login failed"));
    }

    return data;
}

export function saveAccessToken(token) {
    localStorage.setItem("access_token", token);
}

export function getAccessToken() {
    return localStorage.getItem("access_token");
}

export function removeAccessToken() {
    localStorage.removeItem("access_token");
}

export async function getCurrentUser() {
    const token = getAccessToken();
    if (!token) {
        throw new Error("You are not logged in");
    }

    const response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token}`,
            "Accept": "application/json",
        },
    });

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(`Failed to retrieve user profile (${response.status})`);
    }

    if (!response.ok) {
        throw new Error(getErrorMessage(data, "Could not load user"));
    }

    return data;
}
