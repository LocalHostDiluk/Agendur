import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/query/api-client";
import type { PermisosRevocados, PermisosRolItem } from "@/lib/utils/personal-permisos";

type PermisosResponse = { roles: PermisosRolItem[]; editable: boolean };
const KEY = ["negocio", "permisos"] as const;

export function usePermisosRoles(enabled = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => apiFetch<PermisosResponse>("/api/negocio/permisos", { signal }),
    enabled,
  });
}

export function useUpdatePermisosRoles() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (revocados: PermisosRevocados) =>
      apiFetch<PermisosResponse>("/api/negocio/permisos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revocados }),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(KEY, data);
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}
