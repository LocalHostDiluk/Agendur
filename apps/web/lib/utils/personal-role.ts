export type RoleBadgeVariant = "grape" | "neutral" | "info";

export function getRoleBadgeVariant(rol?: string): RoleBadgeVariant {
  const r = (rol || "").toLowerCase();
  if (r.includes("admin") || r === "manager" || r.includes("gerente")) return "grape";
  if (r.includes("recep")) return "neutral";
  if (r.includes("especialista")) return "info";
  return "neutral";
}

export function formatRoleLabel(rol?: string): string {
  if (!rol) return "Especialista";
  const r = rol.toLowerCase();
  if (r.includes("admin")) return "Administrador";
  if (r === "manager" || r.includes("gerente")) return "Gerente";
  if (r.includes("recep")) return "Recepcionista";
  if (r.includes("especialista")) return "Especialista";
  return rol;
}
