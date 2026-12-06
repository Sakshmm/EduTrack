import axios from "axios";

/**
 * Shared HTTP client. Requests go to /api, which the Vite dev server proxies
 * to Express. The JWT lives in an httpOnly cookie, so `withCredentials`
 * is all the auth the client needs. No token ever touches JavaScript.
 */
export const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 20000
});

/** Per-field validation messages from a 400 response: { title: "..." }. */
export function getFieldErrors(error) {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return Object.fromEntries(list.filter(item => item.field).map(item => [item.field, item.message]));
}

/** Best human-readable message from an API or network error. */
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === "ECONNABORTED") return "The server took too long to respond.";
  if (error?.request && !error.response) return "Cannot reach the server. Make sure EduTrack is running.";
  return error?.message || fallback;
}
