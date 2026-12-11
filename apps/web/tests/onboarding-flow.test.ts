import { describe, expect, it, mock, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import * as supabaseServer from "@/lib/supabase/server";
import * as supabaseAdmin from "@/lib/supabase/admin";
import * as negocioAccess from "@/lib/auth/negocio-access";
import { GET as callbackHandler } from "@/app/api/auth/callback/route";
import { POST as loginHandler } from "@/app/api/auth/login/route";
import { PUT as profileHandler } from "@/app/api/auth/profile/route";
import { PUT as configHandler } from "@/app/api/negocio/configuracion/route";
import { resolveLoginDestination, sanitizeInternalRedirect } from "@/lib/utils/auth-redirect";
import * as confetti from "@/lib/utils/confetti";
import { handleRegisterSuccess } from "@/lib/utils/register-api";
import { notify } from "@/lib/utils/toast";

type ServerClient = Awaited<ReturnType<typeof supabaseServer.createClient>>;
type AdminClient = ReturnType<typeof supabaseAdmin.createAdminClient>;

describe("Onboarding Flow — Redirección de entrada y validaciones", () => {
  it("GET /api/auth/callback redirige a /onboarding cuando el owner tiene 0 sucursales y a /dashboard con >= 1", async () => {
    let branchCount = 0;
    const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
      auth: {
        verifyOtp: async () => ({ data: { user: { id: "owner-new", email: "new@example.com" } }, error: null }),
        exchangeCodeForSession: async () => ({ data: { user: { id: "owner-new", email: "new@example.com" } }, error: null }),
      },
    } as unknown as ServerClient);

    const listSpy = spyOn(negocioAccess, "listNegocioAccess").mockResolvedValue([
      { user: { id: "owner-new", email: "new@example.com" }, negocioId: "neg-1", nombre: "Nuevo Negocio", role: "owner", sucursalId: null, profesionalId: null },
    ]);

    const adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockImplementation(() => ({
      from: (table: string) => {
        if (table === "sucursales") {
          return { select: () => ({ eq: async () => ({ count: branchCount, error: null }) }) };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    }) as unknown as AdminClient);

    try {
      const signupRes = await callbackHandler(
        new Request("http://localhost:3000/api/auth/callback?token_hash=tok_1&type=signup"),
      );
      expect(signupRes.headers.get("location")).toBe("http://localhost:3000/onboarding");

      const pkceRes = await callbackHandler(
        new Request("http://localhost:3000/api/auth/callback?code=pkce_1"),
      );
      expect(pkceRes.headers.get("location")).toBe("http://localhost:3000/onboarding");

      const explicitNextRes = await callbackHandler(
        new Request("http://localhost:3000/api/auth/callback?code=pkce_1&next=/agendas"),
      );
      expect(explicitNextRes.headers.get("location")).toBe("http://localhost:3000/agendas");

      const recoveryRes = await callbackHandler(
        new Request("http://localhost:3000/api/auth/callback?token_hash=rec_1&type=recovery"),
      );
      expect(recoveryRes.headers.get("location")).toBe("http://localhost:3000/restablecer-contrasena");

      branchCount = 1;
      const completedRes = await callbackHandler(
        new Request("http://localhost:3000/api/auth/callback?code=pkce_2"),
      );
      expect(completedRes.headers.get("location")).toBe("http://localhost:3000/dashboard");
    } finally {
      adminSpy.mockRestore();
      listSpy.mockRestore();
      serverSpy.mockRestore();
    }
  });

  it("POST /api/auth/login devuelve onboardingStatus='required' con 0 sedes y 'complete' cuando hay sucursales", async () => {
    let branchCount = 0;
    const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
      auth: {
        signInWithPassword: async () => ({
          data: { user: { id: "owner-1", email: "ana@example.com" } },
          error: null,
        }),
      },
    } as unknown as ServerClient);

    const listSpy = spyOn(negocioAccess, "listNegocioAccess").mockResolvedValue([
      { user: { id: "owner-1", email: "ana@example.com" }, negocioId: "neg-1", nombre: "Salón Ana", role: "owner", sucursalId: null, profesionalId: null },
    ]);

    const adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockImplementation(() => ({
      from: (table: string) => {
        if (table === "sucursales") {
          return { select: () => ({ eq: async () => ({ count: branchCount, error: null }) }) };
        }
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: table === "negocios"
                  ? { id: "neg-1", nombre_comercial: "Salón Ana", slug: "salon-ana", giro_comercial: "Salón", logo_url: null }
                  : { plan_nombre: "starter", estado: "trialing", current_period_end: "2099-01-01", limite_sucursales: 1, limite_profesionales: 3 },
                error: null,
              }),
            }),
          }),
        };
      },
    }) as unknown as AdminClient);

    try {
      const req1 = new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "ana@example.com", password: "Password1234" }),
      });
      const res1 = await loginHandler(req1);
      expect(res1.status).toBe(200);
      const json1 = await res1.json();
      expect(json1.onboardingStatus).toBe("required");
      expect(json1.sucursalesCount).toBe(0);

      branchCount = 2;
      const req2 = new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "ana@example.com", password: "Password1234" }),
      });
      const res2 = await loginHandler(req2);
      expect(res2.status).toBe(200);
      const json2 = await res2.json();
      expect(json2.onboardingStatus).toBe("complete");
      expect(json2.sucursalesCount).toBe(2);
    } finally {
      adminSpy.mockRestore();
      listSpy.mockRestore();
      serverSpy.mockRestore();
    }
  });

  it("PUT /api/auth/profile normaliza espacios/guiones en teléfono y PUT /api/negocio/configuracion hace trim de zonaHoraria", async () => {
    let savedPhone: string | null = null;
    let savedConfigPayload: Record<string, unknown> | null = null;

    const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "owner-1", email: "ana@example.com" } }, error: null }) },
      from: () => ({
        upsert: (row: { telefono: string | null }) => {
          savedPhone = row.telefono;
          return { select: () => ({ single: async () => ({ data: { usuario_id: "owner-1", nombres: "Ana", apellidos: "López", telefono: row.telefono, locale: "es-MX" }, error: null }) }) };
        },
      }),
    } as unknown as ServerClient);

    const accessSpy = spyOn(negocioAccess, "requireNegocioAccess").mockResolvedValue({
      user: { id: "owner-1", email: "ana@example.com" },
      negocioId: "neg-1",
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    });

    const adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockImplementation(() => ({
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "neg-1", telefono_cliente_requerido: true, email_cliente_requerido: false }, error: null }) }) }),
        update: (payload: Record<string, unknown>) => {
          savedConfigPayload = payload;
          return {
            eq: () => ({
              select: () => ({
                single: async () => ({
                  data: {
                    id: "neg-1", nombre_comercial: "Salón Ana", slug: "salon-ana", logo_url: null,
                    giro_comercial: "Salón", moneda_principal: "MXN", pais: "MX",
                    zona_horaria: payload.zona_horaria, portal_color_acento: "grape",
                    telefono_cliente_requerido: true, email_cliente_requerido: false,
                    notas_cliente_habilitadas: true, politica_cancelacion: null, porcentaje_anticipo_default: 0,
                  },
                  error: null,
                }),
              }),
            }),
          };
        },
      }),
    }) as unknown as AdminClient);

    const client = supabaseAdmin.getAdminClient();
    const originalFrom = client.from;
    (client as unknown as { from: unknown }).from = () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { estado: "trialing", plan_nombre: "starter", current_period_end: "2099-01-01" },
            error: null,
          }),
        }),
      }),
    });

    try {
      const profileRes = await profileHandler(
        new Request("http://localhost:3000/api/auth/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombres: "Ana", apellidos: "López", telefono: "+52 (81) 1234-5678" }),
        }),
      );
      expect(profileRes.status).toBe(200);
      expect(savedPhone as string | null).toBe("+528112345678");

      const emptyTzRes = await configHandler(
        new NextRequest("http://localhost:3000/api/negocio/configuracion", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ zonaHoraria: "   " }),
        }),
      );
      expect(emptyTzRes.status).toBe(400);

      const trimmedTzRes = await configHandler(
        new NextRequest("http://localhost:3000/api/negocio/configuracion", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ zonaHoraria: "  America/Monterrey  " }),
        }),
      );
      expect(trimmedTzRes.status).toBe(200);
      expect(savedConfigPayload as Record<string, unknown> | null).toEqual({ zona_horaria: "America/Monterrey" });
    } finally {
      (client as unknown as { from: unknown }).from = originalFrom;
      adminSpy.mockRestore();
      accessSpy.mockRestore();
      serverSpy.mockRestore();
    }
  });

  it("handleRegisterSuccess y resolveLoginDestination enrutan correctamente sin open redirects", () => {
    const confettiSpy = spyOn(confetti, "triggerRegisterConfetti").mockImplementation(() => {});
    const successSpy = spyOn(notify, "success").mockImplementation(() => "");
    try {
      const push = mock((_url: string) => {
        void _url;
      });
      const refresh = mock(() => {});

      handleRegisterSuccess({
        data: { success: true, needsEmailConfirmation: false, onboardingStatus: "required" },
        email: "ana@example.com",
        setRegisteredEmail: () => {},
        setLoading: () => {},
        router: { push, refresh },
      });
      expect(push).toHaveBeenCalledWith("/onboarding");
      expect(refresh).toHaveBeenCalledTimes(1);

      push.mockClear();
      handleRegisterSuccess({
        data: { success: true, needsEmailConfirmation: false, onboardingStatus: "complete" },
        email: "ana@example.com",
        setRegisteredEmail: () => {},
        setLoading: () => {},
        router: { push, refresh },
      });
      expect(push).toHaveBeenCalledWith("/dashboard");

      expect(resolveLoginDestination("?redirectTo=%2Fagendas", "required")).toBe("/onboarding");
      expect(resolveLoginDestination("?redirectTo=%2Fagendas", "complete")).toBe("/agendas");
      expect(resolveLoginDestination("?redirectTo=%2F%2Fevil.com", "complete")).toBe("/dashboard");
      expect(sanitizeInternalRedirect("/\\evil.com")).toBeNull();
      expect(sanitizeInternalRedirect("/login?next=/dashboard")).toBeNull();
    } finally {
      successSpy.mockRestore();
      confettiSpy.mockRestore();
    }
  });
});
