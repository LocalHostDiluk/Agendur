import { describe, expect, it, spyOn } from "bun:test";
import { NextResponse } from "next/server";
import * as supabaseAdmin from "@/lib/supabase/admin";
import { hasCapability, type NegocioAccess } from "@/lib/auth/negocio-access";
import { actualizarPermisosRoles } from "@/lib/backend/personal/permisos";
import { normalizarRevocados } from "@/lib/utils/personal-permisos";

const base: NegocioAccess = { user: { id: "u1" }, negocioId: "neg-1", role: "owner", sucursalId: null, profesionalId: null };

describe("permisos por rol", () => {
  it("un permiso retirado deja de concederse y nunca se otorgan extras", () => {
    const manager = { role: "manager" as const, revokedCapabilities: ["staff:write"] };
    expect(hasCapability(manager, "staff:write")).toBe(false);
    expect(hasCapability(manager, "services:write")).toBe(true);
    expect(hasCapability({ role: "professional", revokedCapabilities: [] }, "config:write")).toBe(false);
  });

  it("normaliza solo roles y permisos revocables", () => {
    expect(normalizarRevocados({ manager: ["staff:write", "billing:write", "x"], owner: ["staff:write"], hacker: [1] }))
      .toEqual({ manager: ["staff:write"] });
    expect(normalizarRevocados("nope")).toEqual({});
  });

  it("solo el dueño puede guardar y se descartan permisos que el rol no tiene", async () => {
    const denied = await actualizarPermisosRoles({ ...base, role: "manager" }, { revocados: {} });
    expect((denied as NextResponse).status).toBe(403);

    let saved: unknown = null;
    const filters: unknown[] = [];
    const spy = spyOn(supabaseAdmin, "getAdminClient").mockImplementation(() => ({
      from: () => ({
        update: (payload: { permisos_revocados: unknown }) => {
          saved = payload.permisos_revocados;
          return { eq: async (col: string, val: unknown) => { filters.push([col, val]); return { error: null }; } };
        },
      }),
    }) as unknown as ReturnType<typeof supabaseAdmin.getAdminClient>);
    try {
      const ok = await actualizarPermisosRoles(base, { revocados: { professional: ["staff:write", "appointments:write"] } });
      expect(ok).not.toBeInstanceOf(NextResponse);
      expect(saved).toEqual({ professional: ["appointments:write"] });
      expect(filters).toEqual([["id", "neg-1"]]);
    } finally {
      spy.mockRestore();
    }
  });
});

import type { User } from "@supabase/supabase-js";
import { descartarCuentaGoogleHuerfana } from "@/lib/backend/auth/google-oauth";

describe("login con Google", () => {
  const now = Date.parse("2026-12-11T12:00:00Z");
  const user = (provider: string, createdAt: string) =>
    ({ id: "u1", email: "a@b.mx", created_at: createdAt, identities: [{ provider }] }) as unknown as User;

  it("nunca descarta cuentas con correo ni cuentas antiguas", async () => {
    expect(await descartarCuentaGoogleHuerfana(user("email", "2026-12-11T11:59:00Z"), now)).toBe(false);
    expect(await descartarCuentaGoogleHuerfana(user("google", "2026-11-01T00:00:00Z"), now)).toBe(false);
  });
});
