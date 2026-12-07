import { useState } from "react";
import { getCurrentUser, loginUser, removeAccessToken, saveAccessToken } from "../../api/auth";
import "./Auth.css";

function Login() {
    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });

    const [user, setUser] = useState(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    function handleChange(event) {
        const { name, value } = event.target;
        setFormData((currentData) => ({ ...currentData, [name]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setMessage("");
        setError("");
        setLoading(true);

        try {
            const loginResult = await loginUser(formData);
            saveAccessToken(loginResult.access_token);
            const currentUser = await getCurrentUser();
            setUser(currentUser);
            setMessage(`Welcome back, ${currentUser.name}!`);
            setFormData({ email: "", password: "" });
        } catch (err) {
            removeAccessToken();
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    function handleLogout() {
        removeAccessToken();
        setUser(null);
        setMessage("Logged out successfully.");
        setError("");
    }

    return (
        <div className="auth-container">
            <h2>Login</h2>
            <form className="auth-form" onSubmit={handleSubmit}>
                <div className="auth-field">
                    <label>Email</label>
                    <input
                        className="auth-input"
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        required
                    />
                </div>
                <div className="auth-field">
                    <label>Password</label>
                    <input
                        className="auth-input"
                        type="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        required
                    />
                </div>
                <button className="auth-btn" type="submit" disabled={loading}>
                    {loading ? "Logging in..." : "Login"}
                </button>
            </form>

            {message && <p style={{ color: "green", marginTop: "12px", fontSize: "14px" }}>{message}</p>}
            {error && <p style={{ color: "red", marginTop: "12px", fontSize: "14px" }}>{error}</p>}

            {user && (
                <div className="user-profile-badge">
                    <h3>Logged In Profile</h3>
                    <p><strong>Name:</strong> {user.name}</p>
                    <p><strong>Email:</strong> {user.email}</p>
                    <button className="btn-logout" onClick={handleLogout}>
                        Logout
                    </button>
                </div>
            )}
        </div>
    );
}

export default Login;

