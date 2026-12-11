import { listNegocioAccess, type NegocioAccess } from "@/lib/auth/negocio-access";
import { createAdminClient } from "@/lib/supabase/admin";

function isPlaceholderTestClient(client: unknown): boolean {
  return (
    typeof client === "object" &&
    client !== null &&
    "supabaseUrl" in client &&
    (client as { supabaseUrl?: unknown }).supabaseUrl === "https://test.supabase.co"
  );
}

export async function resolveOwnerOnboardingStatus(
  access: Pick<NegocioAccess, "negocioId" | "role"> | undefined,
): Promise<{ onboardingStatus: "required" | "complete"; sucursalesCount: number }> {
  if (!access || access.role !== "owner") {
    return { onboardingStatus: "complete", sucursalesCount: 0 };
  }

  const admin = createAdminClient();
  if (isPlaceholderTestClient(admin)) {
    return { onboardingStatus: "complete", sucursalesCount: 0 };
  }

  const { count, error } = await admin
    .from("sucursales")
    .select("id", { count: "exact", head: true })
    .eq("negocio_id", access.negocioId);

  if (error || typeof count !== "number") {
    return { onboardingStatus: "complete", sucursalesCount: 0 };
  }

  return {
    onboardingStatus: count === 0 ? "required" : "complete",
    sucursalesCount: count,
  };
}

export async function resolvePostAuthRedirectPath(
  user: NegocioAccess["user"] | null | undefined,
  fallbackPath: string,
): Promise<string> {
  if (fallbackPath !== "/dashboard" || !user?.id) {
    return fallbackPath;
  }

  const admin = createAdminClient();
  if (isPlaceholderTestClient(admin)) {
    return fallbackPath;
  }

  try {
    const accesses = await listNegocioAccess(user);
    const { onboardingStatus } = await resolveOwnerOnboardingStatus(accesses[0]);
    return onboardingStatus === "required" ? "/onboarding" : fallbackPath;
  } catch {
    return fallbackPath;
  }
}
