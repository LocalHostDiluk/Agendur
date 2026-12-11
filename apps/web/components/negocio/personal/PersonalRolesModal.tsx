"use client";
import { useEffect } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PersonalRolesHeader } from "./PersonalRolesHeader";
interface PersonalRolesModalProps { isOpen: boolean; onClose: () => void; children?: React.ReactNode }

export function PersonalRolesModal({ isOpen, onClose, children }: PersonalRolesModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-roles-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="bg-surface border border-border rounded-2xl max-w-2xl w-full p-6 shadow-xl space-y-6 max-h-[90vh] overflow-y-auto">
<PersonalRolesHeader onClose={onClose} />

        <div className="p-3.5 bg-grape-soft/40 border border-border rounded-xl flex gap-2">
          <Lock className="w-4 h-4 text-grape shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-text-secondary leading-relaxed">
            Cada rol parte de sus permisos base. El dueño puede retirar permisos de edición a un rol completo; la configuración y la facturación son siempre exclusivas del dueño.
          </p>
        </div>

        {children}

        <div className="pt-3 border-t border-border flex justify-end">
          <Button variant="secondary" size="md" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </div>
  );
}
