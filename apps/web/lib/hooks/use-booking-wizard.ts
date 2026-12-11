"use client";

import { useState } from "react";
import {
  WIZARD_MISSING_HINTS,
  WIZARD_STEPS,
  focusStepHeading,
  type StepItem,
  type StepKey,
} from "@/lib/utils/booking-wizard";

export type { StepKey, StepItem };

export interface UseBookingWizardOptions {
  isMultiBranch: boolean;
  isStepValid?: (key: StepKey) => boolean;
}

export function useBookingWizard({ isMultiBranch, isStepValid: customCheck }: UseBookingWizardOptions) {
  const [currentStepKey, setCurrentStepKey] = useState<StepKey>("sucursal");
  const [selectedSucursalId, setSelectedSucursalId] = useState("");
  const [fecha, setFecha] = useState("");
  const [servicioId, setServicioId] = useState("");
  const [profesionalId, setProfesionalId] = useState("");
  const [hora, setHora] = useState("");
  const [notice, setNotice] = useState("");

  const activeStepKey: StepKey = !isMultiBranch && currentStepKey === "sucursal" ? "fecha" : currentStepKey;
  const stepsList = isMultiBranch ? WIZARD_STEPS.multi : WIZARD_STEPS.single;
  const currentStepIndex = stepsList.findIndex((s) => s.key === activeStepKey);
  const currentStepTitle = stepsList[currentStepIndex]?.title || "";

  const isStepValid = (key: StepKey) => {
    if (customCheck) return customCheck(key);
    if (key === "sucursal") return !isMultiBranch || Boolean(selectedSucursalId);
    if (key === "fecha") return Boolean(fecha);
    if (key === "servicio") return Boolean(servicioId);
    if (key === "hora") return Boolean(hora);
    return false;
  };
  const canAdvance = isStepValid(activeStepKey);
  const missingHint = canAdvance ? "" : WIZARD_MISSING_HINTS[activeStepKey];

  const notifyUpdate = (cond: boolean) => {
    if (!cond) return;
    setNotice("Actualizamos los horarios disponibles.");
    setTimeout(() => setNotice(""), 3500);
  };

  const handleSelectSucursal = (id: string) => {
    if (id === selectedSucursalId) return;
    setSelectedSucursalId(id);
    setServicioId(""); setProfesionalId(""); setHora("");
    notifyUpdate(Boolean(servicioId || hora));
  };
  const handleSelectFecha = (newDate: string) => {
    if (newDate === fecha) return;
    setFecha(newDate);
    setServicioId(""); setProfesionalId(""); setHora("");
    notifyUpdate(Boolean(servicioId || hora));
  };
  const handleSelectServicio = (id: string) => {
    if (id === servicioId) return;
    setServicioId(id); setHora("");
    notifyUpdate(Boolean(hora));
  };
  const handleNextStep = () => {
    if (canAdvance && currentStepIndex < stepsList.length - 1) {
      const nextKey = stepsList[currentStepIndex + 1].key;
      setCurrentStepKey(nextKey);
      focusStepHeading(nextKey);
    }
  };
  const handlePrevStep = () => {
    if (currentStepIndex > 0) {
      const prevKey = stepsList[currentStepIndex - 1].key;
      setCurrentStepKey(prevKey);
      focusStepHeading(prevKey);
    }
  };
  const handleGoToStep = (targetKey: StepKey) => {
    const idx = stepsList.findIndex((s) => s.key === targetKey);
    if (idx < currentStepIndex) {
      setCurrentStepKey(targetKey);
      focusStepHeading(targetKey);
    }
  };

  return {
    currentStepKey, setCurrentStepKey, selectedSucursalId, setSelectedSucursalId,
    fecha, setFecha, servicioId, setServicioId, profesionalId, setProfesionalId,
    hora, setHora, notice, setNotice, activeStepKey, canAdvance, missingHint,
    currentStepIndex, currentStepTitle, isStepValid, stepsList,
    handleSelectSucursal, handleSelectFecha, handleSelectServicio,
    handleNextStep, handlePrevStep, handleGoToStep,
  };
}
