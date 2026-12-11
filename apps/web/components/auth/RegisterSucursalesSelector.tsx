"use client";

export const SUCURSALES_OPTIONS = ["1", "2–3", "4+"] as const;

export type SucursalesOption = (typeof SUCURSALES_OPTIONS)[number];

interface RegisterSucursalesSelectorProps {
  value: SucursalesOption;
  onChange: (value: SucursalesOption) => void;
}

export function RegisterSucursalesSelector({ value, onChange }: RegisterSucursalesSelectorProps) {
  return (
    <fieldset className="min-w-0" aria-describedby="register-sucursales-hint">
      <legend className="block text-[12px] font-medium text-text-primary mb-1.5">
        ¿Cuántas sucursales tiene tu negocio?
      </legend>
      <div className="grid grid-cols-3 gap-2">
        {SUCURSALES_OPTIONS.map((opt) => (
          <label
            key={opt}
            className="relative flex items-center justify-center h-[40px] rounded-md text-[14px] font-medium border transition-all cursor-pointer select-none bg-surface border-border text-text-secondary hover:text-text-primary hover:border-text-muted has-checked:bg-grape has-checked:text-white has-checked:border-grape has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-grape"
          >
            <input
              type="radio"
              name="sucursales-tier"
              value={opt}
              checked={value === opt}
              onChange={() => onChange(opt)}
              className="sr-only"
            />
            <span>{opt}</span>
          </label>
        ))}
      </div>
      <p id="register-sucursales-hint" className="mt-1.5 text-[11px] text-text-muted">
        {value === "1"
          ? "Tu prueba gratis de 14 días incluye 1 sucursal y hasta 3 profesionales."
          : "Empiezas con 1 sucursal en la prueba gratis de 14 días; podrás ampliar tu plan desde el panel para abrir más."}
      </p>
    </fieldset>
  );
}
