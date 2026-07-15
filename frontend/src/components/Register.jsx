import { useState, useMemo } from "react";
import { validateEmail, validatePassword, validateTextField } from "../utils/validation";

/**
 * Register component — allows new voters to create an account.
 * Calls POST /auth/register on the auth-service (port 4000).
 * On success, invokes onRegistered() so the parent can switch to Login.
 */
export default function Register({ onRegistered }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState({
    name: false,
    email: false,
    password: false,
  });
  const [serverError, setServerError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Derive inline errors from current field values (no runtime import risk)
  const errors = useMemo(
    () => ({
      name: validateTextField(name, "Name"),
      email: validateEmail(email),
      password: validatePassword(password),
    }),
    [name, email, password]
  );

  const isFormValid = !errors.name && !errors.email && !errors.password;

  const handleBlur = (field) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Mark every field as touched so all errors surface on submit
    setTouched({ name: true, email: true, password: true });
    if (!isFormValid) return;

    setServerError("");
    setSuccessMsg("");

    try {
      const res = await fetch("http://localhost:4000/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username: email, password }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || `Registration failed (${res.status})`);
      }

      setSuccessMsg("Account created! You can now log in.");
      if (typeof onRegistered === "function") {
        // Give the user a moment to read the success message
        setTimeout(onRegistered, 1500);
      }
    } catch (err) {
      setServerError(err.message || "Registration failed. Please try again.");
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Register form">
      <h2>Create Account</h2>

      {/* Name field */}
      <div>
        <input
          id="register-name"
          type="text"
          placeholder="Full Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => handleBlur("name")}
          aria-describedby="name-error"
          aria-invalid={touched.name && !!errors.name}
          autoComplete="name"
        />
        {touched.name && errors.name && (
          <span id="name-error" role="alert" style={styles.error}>
            {errors.name}
          </span>
        )}
      </div>

      {/* Email field */}
      <div>
        <input
          id="register-email"
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => handleBlur("email")}
          aria-describedby="register-email-error"
          aria-invalid={touched.email && !!errors.email}
          autoComplete="email"
        />
        {touched.email && errors.email && (
          <span id="register-email-error" role="alert" style={styles.error}>
            {errors.email}
          </span>
        )}
      </div>

      {/* Password field */}
      <div>
        <input
          id="register-password"
          type="password"
          placeholder="Password (min. 8 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => handleBlur("password")}
          aria-describedby="register-password-error"
          aria-invalid={touched.password && !!errors.password}
          autoComplete="new-password"
        />
        {touched.password && errors.password && (
          <span id="register-password-error" role="alert" style={styles.error}>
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

      {/* Success message */}
      {successMsg && (
        <p role="status" style={styles.success}>
          {successMsg}
        </p>
      )}

      <button
        id="register-submit"
        type="submit"
        disabled={!isFormValid}
        aria-disabled={!isFormValid}
      >
        Register
      </button>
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
  success: {
    color: "#2e7d32",
    fontSize: "0.85rem",
    marginBottom: "8px",
  },
};
