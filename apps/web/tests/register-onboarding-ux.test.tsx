import { afterEach, describe, expect, it, mock } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { traducirErrorRegistroAuth, MENSAJE_CORREO_NO_DISPONIBLE } from "@/lib/backend/auth/errores-registro";
import { validarPayloadRegistro } from "@/lib/backend/auth/validar-registro";
import { validateRegisterStep2, validateRegisterStep3 } from "@/lib/utils/register-validation";
import { focusFirstRegisterError } from "@/lib/utils/register-focus";
import { submitRegisterApi } from "@/lib/utils/register-api";
import { ONBOARDING_PATTERNS, PAISES_ONBOARDING, zonaSugeridaPorPais } from "@/lib/utils/onboarding-form";
import { ZONAS_HORARIAS } from "@/lib/utils/modal-sucursal-constants";
import { RegisterStepProfile } from "@/components/auth/RegisterStepProfile";
import { RegisterStepper } from "@/components/auth/RegisterStepper";
import { DashboardOnboardingBanner } from "@/components/negocio/dashboard/DashboardOnboardingBanner";
import { DashboardSetupChecklist } from "@/components/negocio/dashboard/DashboardSetupChecklist";

const noop = () => {};
const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

describe("Registro — errores de Supabase Auth en español", () => {
  it("traduce códigos conocidos y no filtra mensajes en inglés", () => {
    expect(traducirErrorRegistroAuth({ code: "email_exists", message: "x" }).message).toBe(MENSAJE_CORREO_NO_DISPONIBLE);
    expect(traducirErrorRegistroAuth({ code: "weak_password", message: "Password is known to be weak" }).message).toContain("contraseña");
    expect(traducirErrorRegistroAuth({ code: "over_email_send_rate_limit" }).status).toBe(429);
    expect(traducirErrorRegistroAuth({ code: "signup_disabled" }).status).toBe(503);
    const unknown = traducirErrorRegistroAuth({ code: "unexpected", message: "Database error saving new user" });
    expect(unknown.message).not.toContain("Database");
    expect(unknown.status).toBe(400);
  });
});

describe("Registro — validación alineada con el backend y la BD", () => {
  it("rechaza teléfonos que exceden E.164 (15 dígitos con código de país)", () => {
    const base = { nombres: "Ana", apellidos: "López" };
    expect(validateRegisterStep2({ ...base, telefono: "55 1234 5678", codigoPais: "+52" }).isValid).toBe(true);
    const largo = validateRegisterStep2({ ...base, telefono: "5512345678901234", codigoPais: "+52" });
    expect(largo.isValid).toBe(false);
    expect(largo.errors.phone).toContain("demasiado largo");
  });

  it("limita nombre comercial, giro y ciudad a los máximos del servidor", () => {
    const base = { nombreComercial: "Mi negocio", giroComercial: "Spa", otroGiro: "", ciudad: "CDMX", turnstileToken: "t", isTest: true };
    expect(validateRegisterStep3(base).isValid).toBe(true);
    expect(validateRegisterStep3({ ...base, nombreComercial: "a".repeat(201) }).errors.nombreComercial).toContain("200");
    expect(validateRegisterStep3({ ...base, giroComercial: "Otro", otroGiro: "b".repeat(201) }).errors.otroGiro).toContain("200");
    expect(validateRegisterStep3({ ...base, ciudad: "c".repeat(121) }).errors.ciudad).toContain("120");
  });

  it("el servidor rechaza nombre comercial de más de 200 caracteres", async () => {
    const res = validarPayloadRegistro({ email: "a@b.co", password: "x".repeat(12), nombreComercial: "n".repeat(201), giroComercial: "Spa" });
    expect(res instanceof Response).toBe(true);
    expect((res as Response).status).toBe(400);
  });

  it("focusFirstRegisterError devuelve el primer campo con error", () => {
    expect(focusFirstRegisterError([["a", ""], ["b", "Error"], ["c", "Error"]])).toBe("b");
    expect(focusFirstRegisterError([["a", ""]])).toBeNull();
  });
});

describe("Registro — cliente HTTP", () => {
  const params = {
    nombreComercial: "N", giroComercial: "Spa", otroGiro: "", nombres: "A", apellidos: "B", email: "a@b.co",
    password: "x".repeat(12), codigoPais: "+52", telefono: "5512345678", sucursales: "1", ciudad: "CDMX", turnstileToken: "t",
  };

  it("envía rol Dueño (quien se registra es propietario) y teléfono con prefijo", async () => {
    let body: Record<string, unknown> = {};
    globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
      body = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ success: true }), { status: 201 });
    }) as unknown as typeof fetch;
    await submitRegisterApi(params);
    expect(body.rol).toBe("Dueño");
    expect(body.telefono).toBe("+52 5512345678");
  });

  it("muestra mensajes en español ante fallo de red o respuesta no JSON", async () => {
    globalThis.fetch = mock(async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch;
    await expect(submitRegisterApi(params)).rejects.toThrow("No pudimos conectar");
    globalThis.fetch = mock(async () => new Response("<html>502</html>", { status: 502 })) as unknown as typeof fetch;
    await expect(submitRegisterApi(params)).rejects.toThrow("Error al crear la cuenta del negocio.");
  });
});

describe("Onboarding — datos válidos para el backend", () => {
  it("todas las zonas horarias ofrecidas son IANA válidas (America/Madrid no existe)", () => {
    for (const tz of ZONAS_HORARIAS) {
      expect(() => new Intl.DateTimeFormat("en", { timeZone: tz.value })).not.toThrow();
    }
  });

  it("cada país sugiere una zona que está en la lista", () => {
    for (const p of PAISES_ONBOARDING) {
      if (p.zona) expect(ZONAS_HORARIAS.some((tz) => tz.value === p.zona)).toBe(true);
    }
    expect(zonaSugeridaPorPais("ES")).toBe("Europe/Madrid");
    expect(zonaSugeridaPorPais("ZZ")).toBeNull();
  });

  it("los patrones HTML compilan con el flag v y aceptan formatos legibles", () => {
    const re = (p: string) => new RegExp(`^(?:${p})$`, "v");
    expect(re(ONBOARDING_PATTERNS.telefonoSucursal).test("+52 (81) 1234-5678")).toBe(true);
    expect(re(ONBOARDING_PATTERNS.telefonoSucursal).test("8112345678")).toBe(false);
    expect(re(ONBOARDING_PATTERNS.telefonoPerfil).test("+52 81 1234 5678")).toBe(true);
    expect(re(ONBOARDING_PATTERNS.codigoPostal).test("64000")).toBe(true);
    expect(re(ONBOARDING_PATTERNS.codigoPostal).test("64")).toBe(false);
  });
});

describe("Registro y onboarding — accesibilidad del marcado", () => {
  it("el paso de perfil usa autocompletado y enlaza errores con aria-describedby", () => {
    const html = renderToStaticMarkup(
      <RegisterStepProfile
        direction={1} nombres="" setNombres={noop} nombresError="Ingresa tus nombres." setNombresError={noop}
        apellidos="" setApellidos={noop} apellidosError="" setApellidosError={noop}
        codigoPais="+52" setCodigoPais={noop} telefono="" setTelefono={noop} phoneError="" setPhoneError={noop}
        onPrev={noop} onNext={noop}
      />,
    );
    expect(html.toLowerCase()).toContain('autocomplete="given-name"');
    expect(html.toLowerCase()).toContain('autocomplete="tel-national"');
    expect(html).toContain('aria-describedby="register-nombres-error"');
    expect(html).toContain('id="register-nombres-error"');
    expect(html).not.toContain("Rol en el negocio");
  });

  it("el stepper marca el paso actual con aria-current", () => {
    const html = renderToStaticMarkup(<RegisterStepper currentStep={2} />);
    expect(html).toContain('aria-current="step"');
    expect(html).toContain("Paso 2 de 3");
  });

  it("el banner no anida un botón dentro del enlace", () => {
    const html = renderToStaticMarkup(<DashboardOnboardingBanner nombreUsuario="Ana" />);
    expect(html).toContain('href="/onboarding"');
    expect(html).not.toMatch(/<a[^>]*>(?:(?!<\/a>)[\s\S])*<button/);
  });

  it("la lista de activación muestra el progreso", () => {
    const html = renderToStaticMarkup(
      <DashboardSetupChecklist setup={{ hasBranch: true, activeServicesCount: 0, activeProfessionalsCount: 0, hasAssignedProfessional: false } as never} />,
    );
    expect(html).toContain("1 de 3 listos");
    expect(html).toContain("<progress");
  });
});
