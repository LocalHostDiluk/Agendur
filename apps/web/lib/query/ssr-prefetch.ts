import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { dehydrate, type DehydratedState, type QueryClient } from "@tanstack/react-query";
import {
  getCachedNegocioAccess,
  NegocioAccessError,
  type NegocioAccess,
} from "@/lib/auth/negocio-access";
import { getCachedAuthMePayload } from "@/lib/backend/auth/bootstrap";
import { assertActiveSubscription } from "@/lib/payments/guards";
import { createServerQueryClient } from "./server-client";

export type NegocioAuthMeData = Extract<
  Awaited<ReturnType<typeof getCachedAuthMePayload>>,
  { ok: true }
>["data"];

export interface NegocioSsrContext {
  access: NegocioAccess;
  me: NegocioAuthMeData | null;
}

export function getRequestCookiesOrNull() {
  try {
    return cookies();
  } catch (error) {
    if (error instanceof Error && error.message.includes("outside a request scope")) {
      return null;
    }
    throw error;
  }
}

export async function resolveNegocioSsrContext(): Promise<NegocioSsrContext | null> {
  try {
    const access = await getCachedNegocioAccess();
    const meRes = await getCachedAuthMePayload();
    return { access, me: meRes.ok ? meRes.data : null };
  } catch (error) {
    if (error instanceof NegocioAccessError && error.status === 401) {
      redirect("/login");
    }
    return null;
  }
}

export async function hasActiveNegocioSubscription(
  negocioId: string,
  me: NegocioAuthMeData | null,
): Promise<boolean> {
  if (me?.suscripcion) {
    return (me as { estaVencida?: boolean }).estaVencida !== true;
  }
  try {
    await assertActiveSubscription(negocioId);
    return true;
  } catch {
    return false;
  }
}

export function wrapQueryPayload<T extends Record<string, unknown>>(payload: T) {
  return { success: true as const, ok: true as const, ...payload };
}

export async function buildDehydratedState(
  populate: (queryClient: QueryClient) => Promise<void>,
): Promise<DehydratedState> {
  const queryClient = createServerQueryClient();
  try {
    await populate(queryClient);
    return dehydrate(queryClient);
  } finally {
    queryClient.clear();
  }
}
