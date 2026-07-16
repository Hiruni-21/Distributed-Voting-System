import { useState, useMemo } from "react";
import { login } from "../services/api";
import { validateEmail, validatePassword } from "../utils/validation";

export default function Login({ setToken, setRole, onShowRegister }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState({ email: false, password: false });
  const [serverError, setServerError] = useState("");

  // Derive errors from current field values
  const errors = useMemo(
    () => ({
      email: validateEmail(email),
      password: validatePassword(password),
    }),
    [email, password]
  );

  const isFormValid = !errors.email && !errors.password;

  const handleBlur = (field) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Mark all fields touched so errors show on submit attempt
    setTouched({ email: true, password: true });
    if (!isFormValid) return;

    setServerError("");
    try {
      const res = await login({ username: email, password });
      setToken(res.data.token);
      const payload = JSON.parse(atob(res.data.token.split(".")[1]));
      setRole(payload.role);
    } catch (err) {
      setServerError(
        err.response?.data?.message || "Login failed. Please try again."
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h2>Login</h2>

      {/* Email field */}
      <div>
        <input
          id="login-email"
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => handleBlur("email")}
          aria-describedby="email-error"
          aria-invalid={touched.email && !!errors.email}
        />
        {touched.email && errors.email && (
          <span id="email-error" role="alert" style={styles.error}>
            {errors.email}
          </span>
        )}
      </div>

      {/* Password field */}
      <div>
        <input
          id="login-password"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => handleBlur("password")}
          aria-describedby="password-error"
          aria-invalid={touched.password && !!errors.password}
        />
        {touched.password && errors.password && (
          <span id="password-error" role="alert" style={styles.error}>
            {errors.password}
          </span>
        )}
      </div>

      {/* Server-side error */}
      {serverError && (
        <p role="alert" style={styles.serverError}>
          {serverError}
        </p>
      )}

      <button
        id="login-submit"
        type="submit"
        disabled={!isFormValid}
        aria-disabled={!isFormValid}
      >
        Login
      </button>

      {/* Toggle to Register */}
      {typeof onShowRegister === "function" && (
        <p style={styles.toggleText}>
          Don't have an account?{" "}
          <button
            id="switch-to-register"
            type="button"
            onClick={onShowRegister}
            style={styles.toggleLink}
          >
            Register
          </button>
        </p>
      )}
    </form>
  );
}

const styles = {
  error: {
    display: "block",
    color: "#d32f2f",
    fontSize: "0.8rem",
    marginTop: "4px",
  },
  serverError: {
    color: "#d32f2f",
    fontSize: "0.85rem",
    marginBottom: "8px",
  },
  toggleText: {
    marginTop: "12px",
    fontSize: "0.85rem",
    textAlign: "center",
  },
  toggleLink: {
    background: "none",
    border: "none",
    color: "#1565c0",
    cursor: "pointer",
    padding: 0,
    fontSize: "inherit",
    textDecoration: "underline",
  },
};
