import { Check } from "lucide-react";

export const STEPS = [
  { number: 1, label: "Cuenta" },
  { number: 2, label: "Perfil" },
  { number: 3, label: "Negocio" },
];

interface RegisterStepperProps {
  currentStep: number;
}

export function RegisterStepper({ currentStep }: RegisterStepperProps) {
  return (
    <nav aria-label="Progreso del registro" className="w-full">
      <ol className="flex items-start w-full">
        {STEPS.map((s, idx) => {
          const isCompleted = currentStep > s.number;
          const isActive = currentStep === s.number;
          return (
            <li
              key={s.number}
              aria-current={isActive ? "step" : undefined}
              className="flex items-start flex-1 last:flex-none"
            >
              <div className="flex flex-col items-center">
                <div
                  aria-hidden="true"
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-[13px] transition-colors ${
                    isActive
                      ? "bg-grape text-white font-medium shadow-sm"
                      : isCompleted
                        ? "bg-grape text-white"
                        : "border border-border text-text-muted bg-transparent font-medium"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  ) : (
                    s.number
                  )}
                </div>
                <span
                  className={`text-[12px] mt-1.5 transition-colors ${
                    isActive
                      ? "text-text-primary font-semibold"
                      : isCompleted
                        ? "text-text-primary font-medium"
                        : "text-text-muted"
                  }`}
                >
                  <span className="sr-only">Paso {s.number} de {STEPS.length}: </span>
                  {s.label}
                  {isCompleted && <span className="sr-only"> (completado)</span>}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`h-[2px] flex-1 mx-2 sm:mx-3 mt-[15px] transition-colors ${
                    currentStep > s.number ? "bg-grape" : "bg-border"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
