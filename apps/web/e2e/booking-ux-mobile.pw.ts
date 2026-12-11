import { expect, test } from "@playwright/test";

test("portal cliente 320px sin overflow, barra móvil única, Turnstile, permalink resistente a F5 y autocancelación", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });

  let citaEstado: "confirmada" | "cancelada" = "confirmada";
  const manageToken = "token_e2e_seguro_1234567890123456";
  const postedBodies: Array<Record<string, unknown>> = [];

  await page.addInitScript(() => {
    window.turnstile = {
      render: (_container, options) => {
        options.callback?.("turnstile-e2e-token");
        return "turnstile-widget-1";
      },
      reset: () => {},
      remove: () => {},
    };
  });
  await page.route("https://challenges.cloudflare.com/**", (route) => route.abort());

  await page.route("**/api/cliente/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    const ok = (payload: object, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify({ success: true, ok: true, ...payload }),
      });

    if (path === "/api/cliente/catalogo" && method === "GET") {
      return ok({
        data: {
          negocio: {
            id: "neg-e2e",
            nombre_comercial: "Estudio UX",
            slug: "estudio-ux",
            moneda_principal: "MXN",
            zona_horaria: "America/Mexico_City",
            portal_color_acento: "teal",
            telefono_cliente_requerido: false,
            email_cliente_requerido: true,
            notas_cliente_habilitadas: false,
            politica_cancelacion: "Cancelación hasta 12 horas antes.",
          },
          sucursales: [
            {
              id: "suc-1",
              nombre: "Sede Roma",
              direccion: "Colima 10",
              ciudad: "CDMX",
              telefono: "+525500001111",
              zona_horaria: "America/Mexico_City",
              activa: true,
            },
          ],
          servicios: [
            { id: "srv-1", nombre: "Corte Clásico", duracion_minutos: 45, precio: 300, activo: true },
          ],
          profesionales: [
            { id: "prof-1", sucursal_id: "suc-1", nombre: "Laura", apellido: "Vega", serviciosIds: ["srv-1"] },
          ],
          reservasHabilitadas: true,
        },
      });
    }

    if (path === "/api/cliente/disponibilidad" && method === "GET") {
      const fecha = url.searchParams.get("fecha");
      if (fecha === "2098-05-10") {
        return ok({
          horarios: [],
          disponiblesPorHora: {},
          proximasFechasDisponibles: ["2098-05-12"],
        });
      }
      return ok({
        horarios: ["10:00", "11:30"],
        disponiblesPorHora: { "10:00": ["prof-1"], "11:30": ["prof-1"] },
      });
    }

    if (path === "/api/cliente/reservas" && method === "POST") {
      const body = req.postDataJSON() as Record<string, unknown>;
      postedBodies.push(body);
      return ok({
        cita: {
          id: "cita-e2e-1",
          fecha: "2098-05-12",
          hora_inicio: "10:00:00",
          estado: citaEstado,
          duracion_minutos_snapshot: 45,
          precio_servicio_snapshot: 300,
          gestion_token: manageToken,
        },
      }, 201);
    }

    if (path === `/api/cliente/reservas/${manageToken}` && method === "GET") {
      return ok({
        data: {
          cita: {
            id: "cita-e2e-1",
            fecha: "2098-05-12",
            hora_inicio: "10:00:00",
            estado: citaEstado,
            duracion_minutos_snapshot: 45,
            precio_servicio_snapshot: 300,
            cliente_nombre: "Camila",
            cliente_apellido: "Rojas",
          },
          negocio: {
            id: "neg-e2e",
            nombre_comercial: "Estudio UX",
            slug: "estudio-ux",
            moneda_principal: "MXN",
            zona_horaria: "America/Mexico_City",
            portal_color_acento: "teal",
            politica_cancelacion: "Cancelación hasta 12 horas antes.",
          },
          sucursal: {
            id: "suc-1",
            nombre: "Sede Roma",
            direccion: "Colima 10",
            ciudad: "CDMX",
            telefono: "+525500001111",
            zona_horaria: "America/Mexico_City",
            activa: true,
          },
          servicio: { id: "srv-1", nombre: "Corte Clásico", duracion_minutos: 45, precio: 300 },
          profesionalNombre: "Laura Vega",
        },
      });
    }

    if (path === `/api/cliente/reservas/${manageToken}` && method === "PATCH") {
      citaEstado = "cancelada";
      return ok({
        data: {
          cita: {
            id: "cita-e2e-1",
            fecha: "2098-05-12",
            hora_inicio: "10:00:00",
            estado: "cancelada",
            duracion_minutos_snapshot: 45,
            precio_servicio_snapshot: 300,
          },
          negocio: { id: "neg-e2e", nombre_comercial: "Estudio UX", slug: "estudio-ux", moneda_principal: "MXN" },
          sucursal: { id: "suc-1", nombre: "Sede Roma", direccion: "Colima 10", ciudad: "CDMX", telefono: "+525500001111", activa: true },
          servicio: { id: "srv-1", nombre: "Corte Clásico", duracion_minutos: 45, precio: 300 },
          profesionalNombre: "Laura Vega",
        },
      });
    }

    return route.abort("blockedbyclient");
  });

  await page.goto("/reserva/estudio-ux");
  await expect(page.locator("#paso-fecha")).toBeVisible();
  await expect(page.getByText("Paso 1 de 4")).toBeVisible();

  // Cero scroll horizontal a 320px
  const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasOverflow).toBe(false);

  // Solo 1 botón Continuar visible en móvil (barra móvil única)
  await expect(page.getByRole("button", { name: "Continuar" })).toHaveCount(1);

  await page.locator("#reserva-fecha").fill("2098-05-10");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("#paso-servicio")).toBeVisible();
  await expect(page.locator('h2[data-step-heading="servicio"]')).toBeFocused();

  // Servicio sin horarios en 2098-05-10 -> botón Continuar deshabilitado y chip real "2098-05-12"
  await page.locator("#reserva-servicio-srv-1").click();
  await expect(page.getByText("No hay horarios para este servicio")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuar" })).toBeDisabled();
  await page.getByRole("button", { name: /12$/ }).click();

  await expect(page.locator("#paso-hora")).toBeVisible();
  await page.getByRole("button", { name: "Volver al paso anterior" }).click();
  await expect(page.locator("#paso-servicio")).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("#paso-hora")).toBeVisible();

  await page.locator("#paso-hora").getByRole("button", { name: "10:00" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("#paso-datos")).toBeVisible();

  await page.locator("#reserva-nombre").fill("Camila");
  await page.locator("#reserva-apellido").fill("Rojas");
  await page.locator("#reserva-email").fill("camila@example.test");
  await page.locator("#reserva-privacidad").check();
  await page.locator("#reserva-cancelacion").check();
  await page.getByRole("button", { name: "Confirmar mi cita" }).click();

  await expect(page.getByRole("heading", { name: "Reserva registrada" })).toBeVisible();
  expect(postedBodies[0]).toMatchObject({
    turnstileToken: "turnstile-e2e-token",
    clienteEmail: "camila@example.test",
  });
  expect(typeof postedBodies[0].idempotencyKey).toBe("string");
  await expect(page).toHaveURL(new RegExp(`/reserva/estudio-ux/cita/${manageToken}$`));

  // Recargar conserva el comprobante y permite autocancelar con ConfirmDialog
  await page.reload();
  await expect(page.getByRole("heading", { name: "¡Listo! Tu cita está confirmada." })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar cita" }).click();
  await expect(page.getByRole("heading", { name: "¿Cancelar esta cita?" })).toBeVisible();
  await page.getByRole("button", { name: "Sí, cancelar cita" }).click();
  await expect(page.getByRole("heading", { name: "Tu cita fue cancelada." })).toBeVisible();
});
