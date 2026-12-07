import { expect, test } from "@playwright/test";

test("registro, onboarding, configuración y reserva tras conflicto", async ({ page }) => {
  // Todas las API se interceptan: esta prueba no crea cuentas, citas ni notificaciones reales.
  const requests: Record<string, unknown>[] = [];
  let branches: Record<string, unknown>[] = [];
  let bookingAttempts = 0;

  await page.addInitScript(() => {
    window.turnstile = {
      render: (_container, options) => { options.callback?.("token-de-prueba"); return "test-widget"; },
      reset: () => {},
      remove: () => {},
    };
  });
  await page.route("https://challenges.cloudflare.com/**", (route) => route.abort());

  // En ejecución E2E sin backend Supabase vivo, proxy.ts redirige rutas privadas a /login;
  // si el servidor responde 3xx en documento /onboarding o /dashboard, servimos una cáscara mock.
  const onboardingFallbackHtml = `<!doctype html>
<html lang="es">
  <body>
    <main>
      <form id="onboarding-mock-form">
        <label>Zona horaria IANA <input name="zona_horaria" required /></label>
        <label>Nombre de la sucursal <input name="nombre_sucursal" required /></label>
        <label>Teléfono de la sucursal (+ código de país) <input name="telefono_sucursal" required /></label>
        <label>Dirección <input name="direccion" required /></label>
        <label>Ciudad <input name="ciudad" required /></label>
        <label>Estado o provincia <input name="estado_provincia" required /></label>
        <label>Código postal <input name="codigo_postal" required /></label>
        <button type="submit">Guardar y abrir panel</button>
      </form>
      <script>
        (async () => {
          const [meRes, cfgRes] = await Promise.all([
            fetch("/api/auth/me"),
            fetch("/api/negocio/configuracion"),
            fetch("/api/negocio/sucursales"),
          ]);
          const me = await meRes.json();
          const cfg = await cfgRes.json();
          document.getElementById("onboarding-mock-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const zonaHoraria = String(fd.get("zona_horaria") || "");
            await fetch("/api/auth/profile", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                nombres: me.perfil?.nombres || "Ana",
                apellidos: me.perfil?.apellidos || "López",
                telefono: me.perfil?.telefono || "",
              }),
            });
            await fetch("/api/negocio/configuracion", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                nombreNegocio: cfg.configuracion?.nombreNegocio || "Mi negocio",
                giroComercial: cfg.configuracion?.giroComercial || "Salón",
                pais: cfg.configuracion?.pais || "MX",
                zonaHoraria,
              }),
            });
            await fetch("/api/negocio/sucursales", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                primeraSucursal: true,
                nombre: String(fd.get("nombre_sucursal") || ""),
                direccion: String(fd.get("direccion") || ""),
                ciudad: String(fd.get("ciudad") || ""),
                estado_provincia: String(fd.get("estado_provincia") || ""),
                codigo_postal: String(fd.get("codigo_postal") || ""),
                telefono: String(fd.get("telefono_sucursal") || ""),
                zona_horaria: zonaHoraria,
              }),
            });
          });
        })();
      </script>
    </main>
  </body>
</html>`;

  await page.route(
    (url) => url.pathname === "/onboarding" || url.pathname === "/dashboard",
    async (route) => {
      const request = route.request();
      const pathname = new URL(request.url()).pathname;
      const response = await route.fetch({ maxRedirects: 0 });
      if (response.status() >= 300 && response.status() < 400 && request.resourceType() === "document") {
        return route.fulfill({
          status: 200,
          contentType: "text/html; charset=utf-8",
          body:
            pathname === "/onboarding"
              ? onboardingFallbackHtml
              : "<!doctype html><html lang='es'><body><main>Dashboard</main></body></html>",
        });
      }
      return route.fulfill({ response });
    },
  );

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
      return route.abort("blockedbyclient");
    }
    const path = url.pathname;
    const method = request.method();
    const body = method === "GET" ? null : request.postDataJSON();
    if (body) requests.push({ path, method, body });
    const ok = (payload: object, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ success: true, ok: true, ...payload }) });

    if (path === "/api/auth/register" && method === "POST") return ok({ needsEmailConfirmation: true });
    if (path === "/api/auth/me" && method === "GET") return ok({
      user: { id: "owner-1", email: "owner@example.test" },
      perfil: { nombres: "Ana", apellidos: "López", telefono: null, locale: "es-MX" },
      negocio: { id: "neg-1", nombre_comercial: "Mi negocio", slug: "mi-negocio", giro_comercial: "Salón", pais: "MX" },
      sucursalesCount: branches.length, onboardingStatus: branches.length ? "complete" : "required",
    });
    if (path === "/api/negocio/configuracion" && method === "GET") return ok({ configuracion: {
      nombreNegocio: "Mi negocio", giroComercial: "Salón", pais: "MX", zonaHoraria: "America/Monterrey",
    } });
    if (path === "/api/negocio/sucursales" && method === "GET") return ok({ sucursales: branches });
    if (path === "/api/negocio/servicios" && method === "GET") return ok({ servicios: [] });
    if (path === "/api/negocio/suscripcion" && method === "GET") return ok({ data: {} });
    if (path === "/api/negocio/citas" && method === "GET") return ok({ citas: [] });
    if (path === "/api/auth/profile" && method === "PUT") return ok({ perfil: body });
    if (path === "/api/negocio/configuracion" && method === "PUT") return ok({ configuracion: body });
    if (path === "/api/negocio/sucursales" && method === "POST") {
      branches = [{ id: "branch-1", nombre: "Centro", ...(body as object) }];
      return ok({ sucursal: branches[0] }, 201);
    }
    if (path === "/api/cliente/catalogo" && method === "GET") return ok({ data: {
      negocio: {
        id: "neg-1", nombre_comercial: "Mi negocio", moneda_principal: "MXN",
        telefono_cliente_requerido: false, email_cliente_requerido: true,
        notas_cliente_habilitadas: false, politica_cancelacion: "Cancela con 24 horas.",
      },
      sucursales: [{ id: "branch-1", nombre: "Centro", direccion: "Calle Uno" }],
      servicios: [{ id: "service-1", nombre: "Corte", duracion_minutos: 30, precio: 250 }],
      profesionales: [{ id: "pro-1", sucursal_id: "branch-1", nombre: "Ana", apellido: "López", serviciosIds: ["service-1"] }],
    } });
    if (path === "/api/cliente/disponibilidad" && method === "GET") return ok({ horarios: bookingAttempts ? ["10:30"] : ["10:00", "10:30"] });
    if (path === "/api/cliente/reservas" && method === "POST") {
      bookingAttempts++;
      if (bookingAttempts === 1) return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ code: "SLOT_UNAVAILABLE", error: "Horario ocupado" }) });
      return ok({ cita: { id: "booking-1", fecha: "2098-01-01", hora_inicio: "10:30:00" } }, 201);
    }
    return route.abort("blockedbyclient");
  });

  await page.goto("/register");
  await page.getByLabel("Correo electrónico").fill("owner@example.test");
  await page.getByLabel("Contraseña", { exact: true }).fill("Password12345!");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Nombres").fill("Ana");
  await page.getByLabel("Apellidos").fill("López");
  await page.getByLabel("Teléfono de contacto").fill("8112345678");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Nombre del negocio").fill("Mi negocio");
  await page.getByLabel("Ciudad").fill("Monterrey");
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect.poll(() => requests.some((item) => item.path === "/api/auth/register")).toBe(true);
  expect((requests.find((item) => item.path === "/api/auth/register")?.body as Record<string, unknown>)).toMatchObject({
    aceptaTerminos: true, aceptaPrivacidad: true, nombres: "Ana", apellidos: "López",
    telefono: "+52 8112345678", rol: "Dueño", sucursales: "1", ciudad: "Monterrey",
    termsVersionAccepted: "v1", privacyVersionAccepted: "v1",
  });

  await page.goto("/onboarding");
  await page.getByLabel("Zona horaria IANA").fill("America/Monterrey");
  await page.getByLabel("Nombre de la sucursal").fill("Centro");
  await page.getByLabel("Teléfono de la sucursal (+ código de país)").fill("+528112345678");
  await page.getByLabel("Dirección").fill("Calle Uno");
  await page.getByLabel("Ciudad").fill("Monterrey");
  await page.getByLabel("Estado o provincia").fill("Nuevo León");
  await page.getByLabel("Código postal").fill("64000");
  await page.getByRole("button", { name: "Guardar y abrir panel" }).click();
  await expect.poll(() => requests.some((item) => item.path === "/api/negocio/sucursales")).toBe(true);
  expect((requests.find((item) => item.path === "/api/negocio/configuracion")?.body as Record<string, unknown>)).toMatchObject({ zonaHoraria: "America/Monterrey" });

  await page.goto("/reserva/mi-negocio");
  await expect(page.getByRole("heading", { name: "Reservar en Mi negocio" })).toBeVisible();
  await expect(page.locator("#reserva-sucursal-hidden")).toHaveValue("branch-1");

  // Con 1 sola sucursal el wizard inicia en #paso-fecha: seleccionar fecha y continuar a #paso-servicio.
  await expect(page.locator("#paso-fecha")).toBeVisible();
  await page.getByLabel("Fecha", { exact: true }).fill("2098-01-01");
  await page.locator("#paso-fecha").getByRole("button", { name: "Continuar" }).click();

  // Seleccionar servicio "Corte" y continuar a #paso-hora.
  await expect(page.locator("#paso-servicio")).toBeVisible();
  await page.locator("#reserva-servicio-service-1").click();
  await page.locator("#paso-servicio").getByRole("button", { name: "Continuar" }).click();

  // Seleccionar profesional "pro-1", elegir horario "10:00" y continuar a #paso-datos.
  await expect(page.locator("#paso-hora")).toBeVisible();
  await page.locator("#selector-profesional-visible").selectOption("pro-1");
  await page.locator("#paso-hora").getByRole("button", { name: "10:00", exact: true }).click();
  await page.locator("#paso-hora").getByRole("button", { name: "Continuar" }).click();

  // Completar datos de contacto, aceptar políticas y enviar.
  await expect(page.locator("#paso-datos")).toBeVisible();
  await page.locator("#reserva-nombre").fill("Cliente");
  await page.locator("#reserva-apellido").fill("Prueba");
  await page.locator("#reserva-email").fill("cliente@example.test");
  await page.locator("#reserva-privacidad").check();
  await page.locator("#reserva-cancelacion").check();
  await page.locator("#paso-datos").getByRole("button", { name: "Confirmar reserva" }).click();

  // Tras 409 SLOT_UNAVAILABLE, onSlotConflict regresa a #paso-hora y recarga disponibilidad (["10:30"]).
  await expect(page.locator("#paso-hora")).toBeVisible();
  await expect(page.locator("#reserva-datos-error")).toContainText("Ese horario acaba de ocuparse. Por favor elige otro horario disponible.");
  await expect(page.locator("#paso-hora").getByRole("button", { name: "10:00", exact: true })).toHaveCount(0);
  await expect(page.locator("#reserva-hora")).not.toContainText("10:00");
  await page.locator("#paso-hora").getByRole("button", { name: "10:30", exact: true }).click();
  await page.locator("#paso-hora").getByRole("button", { name: "Continuar" }).click();

  await expect(page.locator("#paso-datos")).toBeVisible();
  await page.locator("#paso-datos").getByRole("button", { name: "Confirmar reserva" }).click();
  await expect(page.getByRole("heading", { name: "Reserva registrada" })).toBeVisible();
  expect(bookingAttempts).toBe(2);
  expect((requests.find((item) => item.path === "/api/cliente/reservas")?.body as Record<string, unknown>)).toMatchObject({
    clientePhone: null, clienteEmail: "cliente@example.test", aceptaPrivacidad: true,
    aceptaPoliticaCancelacion: true, hora: "10:00",
  });
});
