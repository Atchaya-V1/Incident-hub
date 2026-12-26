import axios from "axios";

export function extractApiErrorMessage(
  error: unknown,
  fallback = "An unexpected error occurred. Please try again."
): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (typeof data === "string" && data.trim()) {
      return data;
    }
    if (data && typeof data === "object") {
      if ("detail" in data && typeof data.detail === "string") {
        return data.detail;
      }
      const messages: string[] = [];
      for (const [key, val] of Object.entries(data)) {
        if (Array.isArray(val) && val.length > 0) {
          messages.push(`${key}: ${val[0]}`);
        } else if (typeof val === "string") {
          messages.push(`${key}: ${val}`);
        }
      }
      if (messages.length > 0) {
        return messages.join(" ");
      }
    }
    if (!error.response) {
      return "Unable to reach the server. Check that the backend is running.";
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
