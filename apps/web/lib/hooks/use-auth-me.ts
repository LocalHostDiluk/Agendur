import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { AuthMeResponse } from "@/lib/types";

export type { AuthMeResponse };

export function useAuthMe() {
  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: ({ signal }: { signal?: AbortSignal } = {}) =>
      apiFetch<AuthMeResponse>("/api/auth/me", { signal }),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });
}
