import { describe, it, expect, spyOn } from "bun:test";
import * as Sentry from "@sentry/nextjs";
import * as supabaseServer from "@/lib/supabase/server";
import { GET as callbackHandler } from "@/app/api/auth/callback/route";
import { POST as loginHandler } from "@/app/api/auth/login/route";
import { POST as forgotPasswordHandler } from "@/app/api/auth/forgot-password/route";
import { POST as resendConfirmationHandler } from "@/app/api/auth/resend-confirmation/route";
import { POST as updatePasswordHandler } from "@/app/api/auth/update-password/route";
import { POST as updateEmailHandler } from "@/app/api/auth/update-email/route";

type ServerClient = Awaited<ReturnType<typeof supabaseServer.createClient>>;

const jsonRequest = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

async function withEnv(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<void>,
): Promise<void> {
  const env = process.env as Record<string, string | undefined>;
  const previous = Object.fromEntries(Object.keys(overrides).map((k) => [k, env[k]]));
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) delete env[k];
    else env[k] = v;
  }
  try {
    await fn();
  } finally {
    for (const [k, v] of Object.entries(previous)) {
      if (v === undefined) delete env[k];
      else env[k] = v;
    }
  }
}

describe("Auth Recovery, Confirmation & Account Credentials Endpoints", () => {
  describe("GET /api/auth/callback (OTP token_hash + PKCE + Open Redirect)", () => {
    it("soporta token_hash + type=recovery y redirige a /restablecer-contrasena limpiando agendur_business", async () => {
      let receivedOtp: unknown = null;
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          verifyOtp: async (params: unknown) => {
            receivedOtp = params;
            return { data: { user: { id: "u1" }, session: {} }, error: null };
          },
        },
      } as unknown as ServerClient);

      try {
        const res = await callbackHandler(
          new Request("http://localhost:3000/api/auth/callback?token_hash=hash_rec_1&type=recovery"),
        );
        expect([302, 307, 308]).toContain(res.status);
        expect(receivedOtp).toEqual({ token_hash: "hash_rec_1", type: "recovery" });
        expect(res.headers.get("location")).toBe("http://localhost:3000/restablecer-contrasena");
        const cookie = res.cookies.get("agendur_business");
        expect(cookie?.value).toBe("");
        expect(cookie?.maxAge).toBe(0);
      } finally {
        serverSpy.mockRestore();
      }
    });

    it("soporta token_hash + type=email_change y demás EmailOtpTypes con fallback seguro", async () => {
      const otpCalls: unknown[] = [];
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          verifyOtp: async (params: unknown) => {
            otpCalls.push(params);
            return { data: { user: { id: "u1" }, session: {} }, error: null };
          },
          exchangeCodeForSession: async () => ({ data: { session: {} }, error: null }),
        },
      } as unknown as ServerClient);

      try {
        const emailChangeRes = await callbackHandler(
          new Request("http://localhost:3000/api/auth/callback?token_hash=h_ec&type=email_change"),
        );
        expect(emailChangeRes.headers.get("location")).toBe(
          "http://localhost:3000/configuracion?emailUpdated=1",
        );

        for (const otpType of ["email", "signup", "invite", "magiclink"] as const) {
          const res = await callbackHandler(
            new Request(`http://localhost:3000/api/auth/callback?token_hash=h_${otpType}&type=${otpType}`),
          );
          expect(res.headers.get("location")).toBe("http://localhost:3000/dashboard");
        }
        expect(otpCalls).toHaveLength(5);

        const safeNextRes = await callbackHandler(
          new Request(
            "http://localhost:3000/api/auth/callback?token_hash=h_rec2&type=recovery&next=//evil.com",
          ),
        );
        expect(safeNextRes.headers.get("location")).toBe(
          "http://localhost:3000/restablecer-contrasena",
        );

        const pkceRes = await callbackHandler(
          new Request("http://localhost:3000/api/auth/callback?code=pkce_123&next=/configuracion"),
        );
        expect(pkceRes.headers.get("location")).toBe("http://localhost:3000/configuracion");
      } finally {
        serverSpy.mockRestore();
      }
    });

    it("rechaza type inválido y captura errores de verifyOtp en Sentry redirigiendo a auth-code-error", async () => {
      const captureSpy = spyOn(Sentry, "captureException").mockImplementation(() => "");
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          verifyOtp: async () => ({ data: { user: null, session: null }, error: new Error("expired") }),
        },
      } as unknown as ServerClient);

      try {
        const invalidTypeRes = await callbackHandler(
          new Request("http://localhost:3000/api/auth/callback?token_hash=h_bad&type=sms"),
        );
        expect(invalidTypeRes.headers.get("location")).toBe(
          "http://localhost:3000/login?error=auth-code-error",
        );
        expect(captureSpy).toHaveBeenCalledTimes(0);

        const failedOtpRes = await callbackHandler(
          new Request("http://localhost:3000/api/auth/callback?token_hash=h_exp&type=recovery"),
        );
        expect(failedOtpRes.headers.get("location")).toBe(
          "http://localhost:3000/login?error=auth-code-error",
        );
        expect(captureSpy).toHaveBeenCalledTimes(1);
      } finally {
        serverSpy.mockRestore();
        captureSpy.mockRestore();
      }
    });
  });

  describe("POST /api/auth/login (EMAIL_NOT_CONFIRMED)", () => {
    it("retorna HTTP 403 EMAIL_NOT_CONFIRMED cuando Supabase indica correo sin confirmar y conserva 401 genérico", async () => {
      let mode: "code" | "message" | "invalid" = "code";
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          signInWithPassword: async () => {
            if (mode === "code") {
              return { data: { user: null }, error: { code: "email_not_confirmed", message: "forbidden" } };
            }
            if (mode === "message") {
              return { data: { user: null }, error: { message: "Email not confirmed" } };
            }
            return { data: { user: null }, error: { code: "invalid_credentials", message: "Invalid login credentials" } };
          },
        },
      } as unknown as ServerClient);

      try {
        const resByCode = await loginHandler(
          jsonRequest("http://localhost:3000/api/auth/login", { email: "u@example.com", password: "Password123!" }),
        );
        expect(resByCode.status).toBe(403);
        expect(await resByCode.json()).toEqual({
          success: false,
          ok: false,
          code: "EMAIL_NOT_CONFIRMED",
          error: "Debes confirmar tu correo electrónico antes de iniciar sesión.",
        });

        mode = "message";
        const resByMsg = await loginHandler(
          jsonRequest("http://localhost:3000/api/auth/login", { email: "u@example.com", password: "Password123!" }),
        );
        expect(resByMsg.status).toBe(403);
        expect((await resByMsg.json()).code).toBe("EMAIL_NOT_CONFIRMED");

        mode = "invalid";
        const resInvalid = await loginHandler(
          jsonRequest("http://localhost:3000/api/auth/login", { email: "u@example.com", password: "WrongPassword" }),
        );
        expect(resInvalid.status).toBe(401);
        expect(await resInvalid.json()).toEqual({
          success: false,
          error: "Credenciales inválidas. Verifica tu correo y contraseña.",
        });
      } finally {
        serverSpy.mockRestore();
      }
    });
  });

  describe("POST /api/auth/forgot-password", () => {
    it("valida origen, formato/longitud de email, anti-enumeración y Sentry en errores SMTP", async () => {
      const calls: Array<{ email: string; redirectTo?: string }> = [];
      let mockError: unknown = null;
      const captureSpy = spyOn(Sentry, "captureException").mockImplementation(() => "");
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          resetPasswordForEmail: async (email: string, options?: { redirectTo?: string }) => {
            calls.push({ email, redirectTo: options?.redirectTo });
            return { data: mockError ? null : {}, error: mockError };
          },
        },
      } as unknown as ServerClient);

      try {
        const evilOrigin = await forgotPasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/forgot-password", { email: "ana@example.com" }, {
            origin: "https://evil.example",
          }),
        );
        expect(evilOrigin.status).toBe(403);

        for (const badEmail of ["", "invalido", "a@b.", "a@b..com", `${"x".repeat(250)}@a.com`, 123]) {
          const badRes = await forgotPasswordHandler(
            jsonRequest("http://localhost:3000/api/auth/forgot-password", { email: badEmail }),
          );
          expect(badRes.status).toBe(400);
        }

        await withEnv({ TRUST_PROXY_HEADERS: "true" }, async () => {
          const okRes = await forgotPasswordHandler(
            jsonRequest(
              "http://127.0.0.1:3000/api/auth/forgot-password",
              { email: "  Ana.Lopez@Example.COM " },
              { "x-forwarded-proto": "https", "x-forwarded-host": "app.agendur.com", origin: "https://app.agendur.com" },
            ),
          );
          expect(okRes.status).toBe(200);
          expect(await okRes.json()).toEqual({
            success: true,
            ok: true,
            message: "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.",
          });
          expect(calls[0]).toEqual({
            email: "ana.lopez@example.com",
            redirectTo: "https://app.agendur.com/api/auth/callback?next=/restablecer-contrasena",
          });
        });

        mockError = { code: "user_not_found", message: "User not found" };
        const notFoundRes = await forgotPasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/forgot-password", { email: "missing@example.com" }),
        );
        expect(notFoundRes.status).toBe(200);
        expect(captureSpy).toHaveBeenCalledTimes(0);

        mockError = new Error("SMTP connection timeout");
        const smtpErrorRes = await forgotPasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/forgot-password", { email: "ana@example.com" }),
        );
        expect(smtpErrorRes.status).toBe(200);
        expect(captureSpy).toHaveBeenCalledTimes(1);
      } finally {
        serverSpy.mockRestore();
        captureSpy.mockRestore();
      }
    });

    it("aplica rate limit 429 tras 5 intentos", async () => {
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: { resetPasswordForEmail: async () => ({ data: {}, error: null }) },
      } as unknown as ServerClient);

      try {
        await withEnv({ AGENDUR_ENFORCE_RATE_LIMIT: "true" }, async () => {
          for (let i = 0; i < 5; i++) {
            const res = await forgotPasswordHandler(
              jsonRequest("http://localhost:3000/api/auth/forgot-password", { email: "rl@example.com" }, {
                "x-real-ip": "198.51.100.10",
              }),
            );
            expect(res.status).toBe(200);
          }
          const limited = await forgotPasswordHandler(
            jsonRequest("http://localhost:3000/api/auth/forgot-password", { email: "rl@example.com" }, {
              "x-real-ip": "198.51.100.10",
            }),
          );
          expect(limited.status).toBe(429);
          expect((await limited.json()).code).toBe("RATE_LIMITED");
        });
      } finally {
        serverSpy.mockRestore();
      }
    });
  });

  describe("POST /api/auth/resend-confirmation", () => {
    it("valida origen y correo, llama resend(signup) y responde 200 anti-enumeración", async () => {
      let resendPayload: unknown = null;
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          resend: async (params: unknown) => {
            resendPayload = params;
            return { data: {}, error: null };
          },
        },
      } as unknown as ServerClient);

      try {
        const forbidden = await resendConfirmationHandler(
          jsonRequest("http://localhost:3000/api/auth/resend-confirmation", { email: "a@example.com" }, {
            origin: "https://attacker.example",
          }),
        );
        expect(forbidden.status).toBe(403);

        const invalid = await resendConfirmationHandler(
          jsonRequest("http://localhost:3000/api/auth/resend-confirmation", { email: "bad-email" }),
        );
        expect(invalid.status).toBe(400);

        const ok = await resendConfirmationHandler(
          jsonRequest("http://localhost:3000/api/auth/resend-confirmation", { email: " User@Example.com " }),
        );
        expect(ok.status).toBe(200);
        expect(await ok.json()).toEqual({
          success: true,
          ok: true,
          message: "Si el correo está pendiente de confirmación, enviamos un nuevo enlace.",
        });
        expect(resendPayload).toEqual({
          type: "signup",
          email: "user@example.com",
          options: { emailRedirectTo: "http://localhost:3000/api/auth/callback?next=/dashboard" },
        });
      } finally {
        serverSpy.mockRestore();
      }
    });

    it("aplica rate limit 429 tras 3 intentos", async () => {
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: { resend: async () => ({ data: {}, error: null }) },
      } as unknown as ServerClient);

      try {
        await withEnv({ AGENDUR_ENFORCE_RATE_LIMIT: "true" }, async () => {
          for (let i = 0; i < 3; i++) {
            const res = await resendConfirmationHandler(
              jsonRequest("http://localhost:3000/api/auth/resend-confirmation", { email: "rl2@example.com" }, {
                "x-real-ip": "198.51.100.11",
              }),
            );
            expect(res.status).toBe(200);
          }
          const limited = await resendConfirmationHandler(
            jsonRequest("http://localhost:3000/api/auth/resend-confirmation", { email: "rl2@example.com" }, {
              "x-real-ip": "198.51.100.11",
            }),
          );
          expect(limited.status).toBe(429);
        });
      } finally {
        serverSpy.mockRestore();
      }
    });
  });

  describe("POST /api/auth/update-password", () => {
    it("exige sesión SSR (401 AUTH_REQUIRED), origen confiable y validaciones de payload", async () => {
      let currentUser: { id: string; email: string } | null = null;
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          getUser: async () => ({ data: { user: currentUser }, error: null }),
          updateUser: async () => ({ data: { user: currentUser }, error: null }),
        },
      } as unknown as ServerClient);

      try {
        const forbidden = await updatePasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/update-password", {}, { origin: "https://evil.example" }),
        );
        expect(forbidden.status).toBe(403);

        const unauth = await updatePasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/update-password", { password: "NewPassword123!", confirmPassword: "NewPassword123!" }),
        );
        expect(unauth.status).toBe(401);
        expect((await unauth.json()).code).toBe("AUTH_REQUIRED");

        currentUser = { id: "u1", email: "user@example.com" };
        for (const payload of [
          { password: "NewPassword123!", confirmPassword: "NewPassword123!", mode: "invalid" },
          { password: "short123", confirmPassword: "short123", currentPassword: "old" },
          { password: "a".repeat(129), confirmPassword: "a".repeat(129), currentPassword: "old" },
          { password: "NewPassword123!", confirmPassword: "DifferentPassword!", currentPassword: "old" },
          { password: "NewPassword123!", confirmPassword: "NewPassword123!", mode: "authenticated" },
        ]) {
          const bad = await updatePasswordHandler(
            jsonRequest("http://localhost:3000/api/auth/update-password", payload),
          );
          expect(bad.status).toBe(400);
        }
      } finally {
        serverSpy.mockRestore();
      }
    });

    it("en mode=authenticated verifica currentPassword (con o sin signInWithPassword mockeado) y actualiza", async () => {
      let updatedPassword: string | undefined;
      let signOutCalls = 0;
      let validCurrent = false;
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          getUser: async () => ({ data: { user: { id: "u1", email: "user@example.com" } }, error: null }),
          signInWithPassword: async ({ password }: { password: string }) =>
            password === "CurrentPass123!" && validCurrent
              ? { data: { user: { id: "u1" } }, error: null }
              : { data: { user: null }, error: { code: "invalid_credentials", message: "Invalid login credentials" } },
          updateUser: async (attrs: { password?: string }) => {
            updatedPassword = attrs.password;
            return { data: { user: { id: "u1" } }, error: null };
          },
          signOut: async () => {
            signOutCalls++;
            return { error: null };
          },
        },
      } as unknown as ServerClient);

      try {
        const wrongCurrent = await updatePasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/update-password", {
            password: "NewPassword1234",
            confirmPassword: "NewPassword1234",
            currentPassword: "WrongPassword1",
          }),
        );
        expect(wrongCurrent.status).toBe(400);
        expect((await wrongCurrent.json()).code).toBe("CURRENT_PASSWORD_INVALID");
        expect(updatedPassword).toBeUndefined();

        validCurrent = true;
        const okRes = await updatePasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/update-password", {
            password: "NewPassword1234",
            confirmPassword: "NewPassword1234",
            currentPassword: "CurrentPass123!",
          }),
        );
        expect(okRes.status).toBe(200);
        expect(await okRes.json()).toEqual({
          success: true,
          ok: true,
          message: "Contraseña actualizada correctamente.",
        });
        expect(updatedPassword).toBe("NewPassword1234");
        expect(signOutCalls).toBe(0);
      } finally {
        serverSpy.mockRestore();
      }

      // Compatibilidad cuando mock de supabaseServer.createClient sólo provee getUser + updateUser (sin signInWithPassword)
      const fallbackSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          getUser: async () => ({ data: { user: { id: "u1", email: "user@example.com" } }, error: null }),
          updateUser: async (attrs: { password?: string; current_password?: string }) =>
            attrs.current_password === "CurrentPass123!"
              ? { data: { user: { id: "u1" } }, error: null }
              : { data: { user: null }, error: { code: "invalid_credentials", message: "Invalid current password" } },
        },
      } as unknown as ServerClient);

      try {
        const fallbackBad = await updatePasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/update-password", {
            password: "NewPassword1234",
            confirmPassword: "NewPassword1234",
            currentPassword: "WrongPassword1",
          }),
        );
        expect(fallbackBad.status).toBe(400);
        expect((await fallbackBad.json()).code).toBe("CURRENT_PASSWORD_INVALID");

        const fallbackOk = await updatePasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/update-password", {
            password: "NewPassword1234",
            confirmPassword: "NewPassword1234",
            currentPassword: "CurrentPass123!",
          }),
        );
        expect(fallbackOk.status).toBe(200);
      } finally {
        fallbackSpy.mockRestore();
      }
    });

    it("en mode=recovery actualiza sin currentPassword, maneja same_password y cierra otras sesiones", async () => {
      const signOutScopes: Array<string | undefined> = [];
      let shouldFailSame = false;
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          getUser: async () => ({ data: { user: { id: "u1", email: "user@example.com" } }, error: null }),
          updateUser: async () =>
            shouldFailSame
              ? { data: { user: null }, error: { code: "same_password", message: "New password should be different" } }
              : { data: { user: { id: "u1" } }, error: null },
          signOut: async (opts?: { scope?: string }) => {
            signOutScopes.push(opts?.scope);
            return Promise.reject(new Error("non-blocking signout failure"));
          },
        },
      } as unknown as ServerClient);

      try {
        const res = await updatePasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/update-password", {
            mode: "recovery",
            password: "RecoveredPassword123",
            confirmPassword: "RecoveredPassword123",
          }),
        );
        expect(res.status).toBe(200);
        expect(signOutScopes).toEqual(["others"]);

        shouldFailSame = true;
        const sameRes = await updatePasswordHandler(
          jsonRequest("http://localhost:3000/api/auth/update-password", {
            mode: "recovery",
            password: "RecoveredPassword123",
            confirmPassword: "RecoveredPassword123",
          }),
        );
        expect(sameRes.status).toBe(400);
        expect((await sameRes.json()).code).toBe("SAME_PASSWORD");

        shouldFailSame = false;
        await withEnv({ AGENDUR_ENFORCE_RATE_LIMIT: "true" }, async () => {
          for (let i = 0; i < 5; i++) {
            const ok = await updatePasswordHandler(
              jsonRequest("http://localhost:3000/api/auth/update-password", {
                mode: "recovery",
                password: "RecoveredPassword123",
                confirmPassword: "RecoveredPassword123",
              }, { "x-real-ip": "198.51.100.13" }),
            );
            expect(ok.status).toBe(200);
          }
          const limited = await updatePasswordHandler(
            jsonRequest("http://localhost:3000/api/auth/update-password", {
              mode: "recovery",
              password: "RecoveredPassword123",
              confirmPassword: "RecoveredPassword123",
            }, { "x-real-ip": "198.51.100.13" }),
          );
          expect(limited.status).toBe(429);
        });
      } finally {
        serverSpy.mockRestore();
      }
    });
  });

  describe("POST /api/auth/update-email", () => {
    it("exige sesión, valida formato y correo distinto, y llama updateUser con emailRedirectTo", async () => {
      let currentUser: { id: string; email: string } | null = null;
      const capturedCalls: Array<{ attrs: unknown; opts: unknown }> = [];
      let updateErr: unknown = null;
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          getUser: async () => ({ data: { user: currentUser }, error: null }),
          updateUser: async (attrs: unknown, opts: unknown) => {
            capturedCalls.push({ attrs, opts });
            return { data: { user: currentUser }, error: updateErr };
          },
        },
      } as unknown as ServerClient);

      try {
        const forbidden = await updateEmailHandler(
          jsonRequest("http://localhost:3000/api/auth/update-email", { email: "new@example.com" }, {
            origin: "https://evil.example",
          }),
        );
        expect(forbidden.status).toBe(403);

        const unauth = await updateEmailHandler(
          jsonRequest("http://localhost:3000/api/auth/update-email", { email: "new@example.com" }),
        );
        expect(unauth.status).toBe(401);
        expect((await unauth.json()).code).toBe("AUTH_REQUIRED");

        currentUser = { id: "u1", email: "Current@Example.com" };
        const invalidEmail = await updateEmailHandler(
          jsonRequest("http://localhost:3000/api/auth/update-email", { email: "invalido" }),
        );
        expect(invalidEmail.status).toBe(400);

        const sameEmail = await updateEmailHandler(
          jsonRequest("http://localhost:3000/api/auth/update-email", { email: "  current@example.com " }),
        );
        expect(sameEmail.status).toBe(400);
        expect((await sameEmail.json()).code).toBe("EMAIL_UNCHANGED");

        const okRes = await updateEmailHandler(
          jsonRequest("http://localhost:3000/api/auth/update-email", { email: " Nuevo@Example.com " }),
        );
        expect(okRes.status).toBe(200);
        expect(await okRes.json()).toEqual({
          success: true,
          ok: true,
          message: "Enviamos enlaces de confirmación para validar el cambio de correo.",
        });
        expect(capturedCalls[0]).toEqual({
          attrs: { email: "nuevo@example.com" },
          opts: {
            emailRedirectTo: "http://localhost:3000/api/auth/callback?next=/configuracion?emailUpdated=1",
          },
        });

        updateErr = { code: "email_exists", message: "Email already registered" };
        const conflictRes = await updateEmailHandler(
          jsonRequest("http://localhost:3000/api/auth/update-email", { email: "taken@example.com" }),
        );
        expect(conflictRes.status).toBe(400);
        expect((await conflictRes.json()).code).toBe("EMAIL_ALREADY_IN_USE");
      } finally {
        serverSpy.mockRestore();
      }
    });

    it("aplica rate limit 429 tras 3 intentos", async () => {
      const serverSpy = spyOn(supabaseServer, "createClient").mockResolvedValue({
        auth: {
          getUser: async () => ({ data: { user: { id: "u1", email: "a@example.com" } }, error: null }),
          updateUser: async () => ({ data: { user: { id: "u1" } }, error: null }),
        },
      } as unknown as ServerClient);

      try {
        await withEnv({ AGENDUR_ENFORCE_RATE_LIMIT: "true" }, async () => {
          for (let i = 0; i < 3; i++) {
            const res = await updateEmailHandler(
              jsonRequest("http://localhost:3000/api/auth/update-email", { email: "b@example.com" }, {
                "x-real-ip": "198.51.100.12",
              }),
            );
            expect(res.status).toBe(200);
          }
          const limited = await updateEmailHandler(
            jsonRequest("http://localhost:3000/api/auth/update-email", { email: "b@example.com" }, {
              "x-real-ip": "198.51.100.12",
            }),
          );
          expect(limited.status).toBe(429);
        });
      } finally {
        serverSpy.mockRestore();
      }
    });
  });
});
