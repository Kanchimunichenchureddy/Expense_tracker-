import { useState } from "react";
import { registerUser } from "../../api/auth";
import "./Auth.css";

function Register() {
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
    });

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
            const user = await registerUser(formData);
            setMessage(`Account created successfully for ${user.name}! You can now login.`);
            setFormData({ name: "", email: "", password: "" });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="auth-container">
            <h2>Create Account</h2>
            <form className="auth-form" onSubmit={handleSubmit}>
                <div className="auth-field">
                    <label>Full Name</label>
                    <input
                        className="auth-input"
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="e.g. Teja Kanchi"
                        required
                    />
                </div>
                <div className="auth-field">
                    <label>Email</label>
                    <input
                        className="auth-input"
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="name@example.com"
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
                        minLength={8}
                        placeholder="Min 8 characters"
                        required
                    />
                </div>
                <button className="auth-btn" type="submit" disabled={loading}>
                    {loading ? "Creating Account..." : "Register"}
                </button>
            </form>

            {message && <p style={{ color: "green", marginTop: "12px", fontSize: "14px" }}>{message}</p>}
            {error && <p style={{ color: "red", marginTop: "12px", fontSize: "14px" }}>{error}</p>}
        </div>
    );
}

export default Register;

