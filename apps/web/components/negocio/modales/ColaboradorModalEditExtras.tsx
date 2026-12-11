"use client";

import React from "react";
import { UserCheck } from "lucide-react";
import { ImageUploadButton } from "@/components/negocio/ImageUploadButton";
import { StatusSwitch } from "@/components/ui/StatusSwitch";

interface ColaboradorModalAvatarFieldProps {
  avatarUrl: string;
  nombre: string;
  sucursalId: string;
  colaboradorId: string;
  onUploaded: (url: string) => void;
}

export function ColaboradorModalAvatarField({
  avatarUrl,
  nombre,
  sucursalId,
  colaboradorId,
  onUploaded,
}: ColaboradorModalAvatarFieldProps) {
  return (
    <div className="flex items-center gap-4 rounded-xl bg-surface-alt/60 p-3">
      <div className="size-12 shrink-0 overflow-hidden rounded-full border border-border bg-surface">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt={`Avatar de ${nombre || "colaborador"}`}
            width={48}
            height={48}
            decoding="async"
            className="size-full object-cover"
          />
        ) : (
          <UserCheck className="m-3 size-6 text-text-muted" aria-hidden="true" />
        )}
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold text-text-primary">Avatar</p>
        <ImageUploadButton
          bucket="avatars-profesionales"
          path={`${sucursalId}/${colaboradorId}`}
          label="Subir avatar"
          disabled={!sucursalId}
          onUploaded={onUploaded}
        />
      </div>
    </div>
  );
}

interface ColaboradorModalEstadoFieldProps {
  activo: boolean;
  onChangeActivo: (val: boolean) => void;
}

export function ColaboradorModalEstadoField({ activo, onChangeActivo }: ColaboradorModalEstadoFieldProps) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface-alt/60 p-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-text-primary">Cuenta activa</p>
        <p className="text-xs text-text-secondary">
          {activo
            ? "Recibe citas y aparece en el portal de reservas."
            : "No recibe nuevas reservas hasta que la reactives."}
        </p>
      </div>
      <StatusSwitch checked={activo} onToggle={() => onChangeActivo(!activo)} label="Cuenta activa" />
    </div>
  );
}
