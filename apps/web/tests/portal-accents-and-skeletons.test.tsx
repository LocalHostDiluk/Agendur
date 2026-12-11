import { describe, expect, it, spyOn } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider, type Mutation } from "@tanstack/react-query";
import { BookingPortal } from "@/components/cliente/BookingPortal";
import { BookingConfirmation } from "@/components/cliente/BookingConfirmation";
import { BookingSummaryTicket } from "@/components/cliente/BookingSummaryTicket";
import { PortalSkeletons, PortalCalendarSkeleton } from "@/components/cliente/PortalSkeletons";
import { PORTAL_ACCENT_OPTIONS, getPortalAccentStyle, resolvePortalAccent } from "@/lib/utils/portal-accents";
import { createQueryClient } from "@/lib/query/client";
import { ApiClientError } from "@/lib/query/api-client";
import { notify } from "@/lib/utils/toast";
import type { Cita, Negocio, Servicio, Sucursal } from "@/lib/types";

const NEGOCIO: Negocio = {
  id: "neg-ux",
  owner_id: "owner-1",
  nombre_comercial: "Estudio Kintsugi",
  slug: "estudio-kintsugi",
  logo_url: null,
  giro_comercial: "Spa",
  moneda_principal: "MXN",
  zona_horaria: "America/Mexico_City",
  portal_color_acento: "teal",
  porcentaje_anticipo_default: 0,
  telefono_cliente_requerido: false,
  email_cliente_requerido: true,
  notas_cliente_habilitadas: false,
  politica_cancelacion: "Cancelación sin costo hasta 12h antes.",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const SUCURSAL_SIN_TEL: Sucursal = {
  id: "suc-ux",
  nombre: "Matriz Condesa",
  direccion: "Ámsterdam 240",
  ciudad: "CDMX",
  telefono: "",
  zona_horaria: "America/Mexico_City",
  activa: true,
};

const SERVICIO: Servicio = {
  id: "srv-ux",
  nombre: "Masaje Relajante",
  duracion_minutos: 60,
  precio: 850,
};

describe("Portal Clientes UI/UX — Acentos AA, Skeletons, Confirmación y Toast", () => {
  it("resuelve los 12 acentos AA cerrados y cae a grape ante valores inválidos sin sobrescribir --grape", () => {
    expect(PORTAL_ACCENT_OPTIONS).toHaveLength(12);
    expect(resolvePortalAccent("teal").hex).toBe("#0F766E");
    expect(resolvePortalAccent("javascript:alert(1)").key).toBe("grape");

    const styleVars = getPortalAccentStyle("teal") as Record<string, string>;
    expect(styleVars["--portal-accent"]).toBe("#0F766E");
    expect(styleVars.colorScheme).toBe("light");

    const ticketHtml = renderToStaticMarkup(
      <BookingSummaryTicket
        sucursalActiva={SUCURSAL_SIN_TEL}
        fecha="2098-05-10"
        servicioActivo={SERVICIO}
        horaDisponible="11:00"
        activeStepKey="hora"
        moneda="MXN"
      />,
    );
    expect(ticketHtml).toContain("--portal-accent");
    expect(ticketHtml).not.toContain("[--grape:#6E49A6]");
  });

  it("PortalSkeletons renderiza solo el primer paso sin servicios simultáneos y calendario Lun–Dom real", () => {
    const skelHtml = renderToStaticMarkup(<PortalSkeletons />);
    expect(skelHtml).not.toContain("Cargando servicios");

    const calSkelHtml = renderToStaticMarkup(<PortalCalendarSkeleton showAvailabilityDots={false} />);
    const lunIdx = calSkelHtml.indexOf(">Lun<");
    const domIdx = calSkelHtml.indexOf(">Dom<");
    expect(lunIdx).toBeGreaterThan(-1);
    expect(domIdx).toBeGreaterThan(lunIdx);
  });

  it("muestra aviso cortés al cliente cuando reservasHabilitadas es false sin exponer error 402", () => {
    const client = new QueryClient();
    client.setQueryData(["cliente", "catalogo", "estudio-kintsugi"], {
      data: {
        negocio: NEGOCIO,
        sucursales: [{ ...SUCURSAL_SIN_TEL, telefono: "+525511223344" }],
        servicios: [SERVICIO],
        profesionales: [],
        reservasHabilitadas: false,
      },
    });

    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BookingPortal negocioSlug="estudio-kintsugi" />
      </QueryClientProvider>,
    );
    expect(html).toContain("Reservas en línea temporalmente no disponibles");
    expect(html).toContain("tel:+525511223344");
    expect(html).not.toContain("periodo de prueba");
    expect(html).not.toContain('role="grid"');
  });

  it("BookingConfirmation expone Google Calendar, Imprimir, Copiar enlace, TZID y omite texto roto sin teléfono", () => {
    const cita: Cita = {
      id: "cita-abc123",
      fecha: "2098-05-10",
      hora_inicio: "14:00:00",
      estado: "confirmada",
    };

    const withTokenHtml = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <BookingConfirmation
          negocio={NEGOCIO}
          sucursalActiva={SUCURSAL_SIN_TEL}
          servicioActivo={SERVICIO}
          cita={cita}
          nombre="Lucía"
          apellido="Méndez"
          gestionToken="token-valido-1234567890123456"
          showCancelInfo={true}
          setShowCancelInfo={() => {}}
        />
      </QueryClientProvider>,
    );
    expect(withTokenHtml).toContain("https://calendar.google.com/calendar/render");
    expect(withTokenHtml).toContain("ctz=America%2FMexico_City");
    expect(withTokenHtml).toContain("Imprimir");
    expect(withTokenHtml).toContain("Copiar enlace de mi cita");
    expect(withTokenHtml).toContain("--portal-accent:#0F766E");

    const withoutTokenHtml = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <BookingConfirmation
          negocio={NEGOCIO}
          sucursalActiva={SUCURSAL_SIN_TEL}
          servicioActivo={SERVICIO}
          cita={cita}
          nombre="Lucía"
          apellido="Méndez"
          showCancelInfo={true}
          setShowCancelInfo={() => {}}
        />
      </QueryClientProvider>,
    );
    expect(withoutTokenHtml).not.toContain("teléfono de la sede");
    expect(withoutTokenHtml).toContain("Comunícate directamente con Matriz Condesa");
  });

  it("suprime toast global en MutationCache.onError cuando meta.skipGlobalErrorToast es true", () => {
    const errorSpy = spyOn(notify, "error").mockImplementation(() => "");
    try {
      const qc = createQueryClient();
      const onError = qc.getMutationCache().config.onError;
      const ctx = { client: qc, meta: undefined };
      onError?.(
        new ApiClientError("Ocupado", 409, "SLOT_UNAVAILABLE"),
        undefined,
        undefined,
        { options: { meta: { skipGlobalErrorToast: true } } } as unknown as Mutation<unknown, unknown, unknown, unknown>,
        ctx,
      );
      expect(errorSpy).not.toHaveBeenCalled();

      onError?.(
        new ApiClientError("Fallo panel", 400, "BAD_INPUT"),
        undefined,
        undefined,
        { options: {} } as unknown as Mutation<unknown, unknown, unknown, unknown>,
        ctx,
      );
      expect(errorSpy).toHaveBeenCalledWith("Fallo panel");
    } finally {
      errorSpy.mockRestore();
    }
  });
});
