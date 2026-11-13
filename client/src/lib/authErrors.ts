export type AuthFormAction = "login" | "signup" | "reset";

export function getAuthErrorMessage(error: unknown, action: AuthFormAction) {
  const message = error instanceof Error ? error.message : "The request could not be completed.";
  const normalizedMessage = message.toLowerCase();
  const errorName = error instanceof Error ? error.name : "";

  if (
    errorName === "AuthRetryableFetchError"
    || /failed to fetch|fetch failed|networkerror|load failed/.test(normalizedMessage)
  ) {
    return "Cannot reach Supabase Auth. Check the project URL, project status, and your network connection.";
  }
  if (action === "login" && /invalid login credentials|invalid credentials/.test(normalizedMessage)) {
    return "Wrong email or password. Try again or reset your password.";
  }
  if (action === "signup" && /user already registered|already registered/.test(normalizedMessage)) {
    return "An account with this email already exists. Sign in or reset your password.";
  }
  if (normalizedMessage.includes("email not confirmed")) {
    return "Confirm your email before signing in.";
  }
  return message;
}
