/**
 * Reusable validation utilities for the Distributed Voting System frontend.
 */

/**
 * Returns an error message if the value is empty/whitespace, otherwise null.
 * @param {string} value
 * @param {string} fieldName - Human-readable field label for the error message.
 * @returns {string|null}
 */
export function validateRequired(value, fieldName = "This field") {
  if (!value || value.trim() === "") {
    return `${fieldName} is required.`;
  }
  return null;
}

/**
 * Validates email format using a standard regex.
 * Returns an error message on failure, or null on success.
 * @param {string} value
 * @returns {string|null}
 */
export function validateEmail(value) {
  const requiredError = validateRequired(value, "Email");
  if (requiredError) return requiredError;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(value.trim())) {
    return "Please enter a valid email address.";
  }
  return null;
}

/**
 * Validates that a password meets the minimum length requirement.
 * @param {string} value
 * @param {number} minLength - Minimum required character count (default: 8).
 * @returns {string|null}
 */
export function validatePassword(value, minLength = 8) {
  const requiredError = validateRequired(value, "Password");
  if (requiredError) return requiredError;

  if (value.length < minLength) {
    return `Password must be at least ${minLength} characters.`;
  }
  return null;
}

/**
 * Validates a generic non-empty text field (e.g. candidate name).
 * @param {string} value
 * @param {string} fieldName
 * @returns {string|null}
 */
export function validateTextField(value, fieldName = "This field") {
  return validateRequired(value, fieldName);
}
