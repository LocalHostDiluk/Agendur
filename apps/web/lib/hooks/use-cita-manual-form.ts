"use client";

import { useState, useEffect } from "react";
import { useCreateCitaManual } from "./use-negocio-citas";
import { useAuthMe } from "./use-auth-me";
import { useCatalogo } from "./use-catalogo";
import { useProfesionales } from "./use-negocio-queries";
import { useDisponibilidad } from "./use-disponibilidad";
import { notify } from "@/lib/utils/toast";
import type { Sucursal, Servicio } from "@/lib/types";
import {
  FRANJAS_HORARIAS, buildManualCitaPayload, getDefaultSucursalId, getDefaultServicioId,
  getEligibleProfesionales, getTodayIsoDate, resolveSelectedId, resolveSelectedSlot,
} from "@/lib/utils/cita-manual-helpers";

interface UseCitaManualFormArgs {
  isOpen: boolean; onClose: () => void; initialFecha?: string;
  sucursales: Sucursal[]; servicios: Servicio[]; onSuccess?: () => void;
}

export function useCitaManualForm({ isOpen, onClose, initialFecha, sucursales, servicios, onSuccess }: UseCitaManualFormArgs) {
  const createCitaManual = useCreateCitaManual();
  const { data: auth } = useAuthMe();
  const { data: catalogoData } = useCatalogo(auth?.negocio?.slug);

  const [rawSucursalId, setRawSucursalId] = useState("");
  const [rawServicioId, setRawServicioId] = useState("");
  const [selectedProfesionalId, setSelectedProfesionalId] = useState("");
  const [selectedFecha, setSelectedFecha] = useState("");
  const [rawHora, setRawHora] = useState("09:00");
  const [clienteNombre, setClienteNombre] = useState("");
  const [clienteApellido, setClienteApellido] = useState("");
  const [clientePhone, setClientePhone] = useState("");
  const [clienteEmail, setClienteEmail] = useState("");
  const [notasCliente, setNotasCliente] = useState("");

  const sucursalId = rawSucursalId || getDefaultSucursalId(sucursales);
  const servicioId = rawServicioId || getDefaultServicioId(servicios);
  const { data: profData } = useProfesionales({ sucursalId, activo: true });
  const profesionales = getEligibleProfesionales(profData?.profesionales ?? catalogoData?.data?.profesionales ?? [], sucursalId, servicioId);
  const profesionalId = resolveSelectedId(selectedProfesionalId, profesionales);
  const fecha = selectedFecha || initialFecha || getTodayIsoDate(auth?.negocio?.zona_horaria);
  const { data: dispData } = useDisponibilidad({ sucursalId, servicioId, fecha, profesionalId: profesionalId || undefined });
  const horariosDisponibles = dispData?.horarios ?? FRANJAS_HORARIAS;
  const hora = resolveSelectedSlot(rawHora, horariosDisponibles);

  const setSelectedSucursalId = (id: string) => { setRawSucursalId(id); setSelectedProfesionalId(""); };
  const setSelectedServicioId = (id: string) => { setRawServicioId(id); setSelectedProfesionalId(""); };
  const resetForm = () => {
    setClienteNombre(""); setClienteApellido(""); setClientePhone(""); setClienteEmail(""); setNotasCliente("");
    setRawSucursalId(""); setRawServicioId(""); setSelectedProfesionalId(""); setSelectedFecha(""); setRawHora("09:00");
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", handleKeyDown); document.body.style.overflow = originalOverflow; };
  }, [isOpen, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = buildManualCitaPayload({
      sucursalId, servicioId, profesionalId, fecha, hora,
      clienteNombre, clienteApellido, clientePhone, clienteEmail, notasCliente,
    });
    if (res.error || !res.payload) {
      if (res.error) notify.warning(res.error[0], res.error[1]);
      return;
    }
    try {
      await createCitaManual.mutateAsync(res.payload);
      notify.success("Cita agendada", "La cita se ha registrado en la agenda.");
      onSuccess?.();
      resetForm();
      onClose();
    } catch (err: unknown) {
      notify.error(err, "No se pudo agendar la cita manual.");
    }
  };

  return {
    sucursalId, setSelectedSucursalId, servicioId, setSelectedServicioId,
    profesionales, profesionalId, setSelectedProfesionalId,
    fecha, setSelectedFecha, hora, setHora: setRawHora, horariosDisponibles,
    clienteNombre, setClienteNombre, clienteApellido, setClienteApellido,
    clientePhone, setClientePhone, clienteEmail, setClienteEmail,
    notasCliente, setNotasCliente, isSubmitting: createCitaManual.isPending, handleSubmit,
  };
}
