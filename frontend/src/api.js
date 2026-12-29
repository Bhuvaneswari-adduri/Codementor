const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";

async function parseJsonSafe(response) {
    const text = await response.text();
    if (!text) return null;
    try {
        return JSON.parse(text);
    } catch {
        return { detail: text };
    }
}

export async function listSessions({ language = "", difficulty = "" } = {}) {
    const params = new URLSearchParams();
    if (language && language !== "all") params.set("language", language);
    if (difficulty && difficulty !== "all") params.set("difficulty", difficulty);

    const query = params.toString();
    const url = `${API_BASE_URL}/sessions/${query ? `?${query}` : ""}`;
    const response = await fetch(url);
    const data = await parseJsonSafe(response);

    if (!response.ok) {
        throw new Error(data?.detail || "Failed to load session history.");
    }
    return Array.isArray(data) ? data : [];
}

export async function getSession(id) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}/`);
    const data = await parseJsonSafe(response);

    if (!response.ok) {
        throw new Error(data?.detail || "Failed to load session details.");
    }
    return data;
}

export async function createSession(payload) {
    const response = await fetch(`${API_BASE_URL}/sessions/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe(response);

    if (!response.ok) {
        const message =
            data?.detail ||
            (data && typeof data === "object"
                ? Object.entries(data)
                    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
                    .join(" | ")
                : "Submission failed.");
        throw new Error(message);
    }
    return data;
}

export async function patchSession(id, payload) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe(response);

    if (!response.ok) {
        throw new Error(data?.detail || "Failed to update session.");
    }
    return data;
}

export async function deleteSession(id) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}/`, {
        method: "DELETE",
    });
    if (!response.ok) {
        const data = await parseJsonSafe(response);
        throw new Error(data?.detail || "Failed to delete session.");
    }
}

export async function generatePractice(id) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}/practice/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
    });
    const data = await parseJsonSafe(response);

    if (!response.ok) {
        throw new Error(data?.detail || "Failed to generate practice questions.");
    }
    return Array.isArray(data) ? data : [];
}