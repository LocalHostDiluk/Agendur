export interface LoginResponsePayload {
  success?: boolean;
  ok?: boolean;
  error?: string;
  onboardingStatus?: "required" | "complete";
}

export function sanitizeInternalRedirect(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed === "/login" ||
    trimmed.startsWith("/login?") ||
    trimmed.startsWith("/login/") ||
    trimmed === "/register" ||
    trimmed.startsWith("/register?") ||
    trimmed.startsWith("/register/")
  ) {
    return null;
  }
  return trimmed;
}

export function resolveLoginDestination(
  search: string,
  onboardingStatus?: "required" | "complete",
): string {
  if (onboardingStatus === "required") {
    return "/onboarding";
  }
  const params = new URLSearchParams(search);
  return sanitizeInternalRedirect(params.get("redirectTo")) ?? "/dashboard";
}
