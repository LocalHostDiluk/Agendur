import { useState } from "react";
import type { Sucursal, Servicio } from "@/lib/types";
import { notify } from "@/lib/utils/toast";
import { useCreatePersonal } from "./use-negocio-mutations";
import { buildUniformProfessionalSchedule } from "@/lib/schedules/professional";
import type { ColaboradorCreadoPayload } from "@/lib/utils/modal-colaborador-constants";

interface UseModalColaboradorCreateParams {
  sucursales: Sucursal[];
  servicios: Servicio[];
  onClose: () => void;
  onColaboradorCreado?: (colaborador: ColaboradorCreadoPayload) => void;
}

const ROL_MAP: Record<string, "manager" | "receptionist" | "professional"> = {
  Especialista: "professional",
  Recepcionista: "receptionist",
  Administrador: "manager",
  Asistente: "receptionist",
};

export function useModalColaboradorCreate({
  sucursales,
  servicios,
  onClose,
  onColaboradorCreado,
}: UseModalColaboradorCreateParams) {
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const defaultSucursalId = sucursales.find((s) => s.es_matriz)?.id || sucursales[0]?.id || "";
  const [sucursalId, setSucursalId] = useState(defaultSucursalId);
  const activeSucursalId = sucursalId || defaultSucursalId;
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [rol, setRol] = useState("Especialista");
  const [password, setPassword] = useState("");
  const [selectedServicios, setSelectedServicios] = useState<string[]>([]);
  const [horaInicio, setHoraInicio] = useState("09:00");
  const [horaFin, setHoraFin] = useState("18:00");
  const [diasLaborables, setDiasLaborables] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const createPersonal = useCreatePersonal();

  const toggleServicio = (id: string) =>
    setSelectedServicios((prev) => (prev.includes(id) ? prev.filter((sId) => sId !== id) : [...prev, id]));
  const toggleDia = (dia: number) =>
    setDiasLaborables((prev) => (prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia]));
  const selectAllServicios = () =>
    setSelectedServicios(selectedServicios.length === servicios.length ? [] : servicios.map((s) => s.id));

  const resetForm = () => {
    setNombre(""); setApellido(""); setEmail(""); setTelefono(""); setPassword("");
    setRol("Especialista"); setSelectedServicios([]); setHoraInicio("09:00"); setHoraFin("18:00");
    setDiasLaborables([1, 2, 3, 4, 5, 6]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return void notify.warning("Campo requerido", "El nombre es obligatorio.");
    if (!apellido.trim()) return void notify.warning("Campo requerido", "El apellido es obligatorio.");
    if (!email.trim()) return void notify.warning("Campo requerido", "El correo electrónico es obligatorio.");
    if (!activeSucursalId) return void notify.warning("Campo requerido", "Selecciona una sucursal para el colaborador.");
    if (diasLaborables.length === 0) return void notify.warning("Horario requerido", "Selecciona al menos un día laboral.");
    if (horaInicio >= horaFin) return void notify.warning("Horario inválido", "La hora de salida debe ser posterior a la entrada.");
    if (!password.trim()) {
      return void notify.warning("Campo requerido", "La contraseña es obligatoria para crear la cuenta de acceso del colaborador.");
    }
    if (password.length < 6) {
      return void notify.warning("Contraseña inválida", "La contraseña debe tener al menos 6 caracteres.");
    }

    try {
      const horarios = buildUniformProfessionalSchedule(diasLaborables, horaInicio, horaFin);
      const rolStaff = ROL_MAP[rol] ?? "professional";

      const { personal } = await createPersonal.mutateAsync({
        email: email.trim().toLowerCase(),
        rol: rolStaff,
        sucursalId: activeSucursalId,
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        telefono: telefono.trim() || undefined,
        password: password.trim() || undefined,
        servicioIds: selectedServicios,
        horarios,
      });

      notify.success("Colaborador registrado", `${personal.nombre ?? ""} ${personal.apellido ?? ""} ha sido agregado al equipo y puede iniciar sesión con su correo y contraseña.`);

      onColaboradorCreado?.({
        id: personal.id,
        nombre: personal.nombre,
        apellido: personal.apellido,
        sucursal_id: personal.sucursalId || activeSucursalId,
        email: personal.email || "",
        telefono: personal.telefono || "",
        serviciosIds: personal.servicioIds || [],
        rol: personal.rol,
        hora_inicio: horaInicio,
        hora_fin: horaFin,
        dias_laborables: diasLaborables,
        activo: personal.activo,
      });
      resetForm();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al registrar colaborador.";
      notify.error("No se pudo registrar", message);
    }
  };

  return {
    nombre, setNombre, apellido, setApellido, sucursalId: activeSucursalId, setSucursalId,
    email, setEmail, telefono, setTelefono, rol, setRol, password, setPassword,
    selectedServicios, toggleServicio, selectAllServicios,
    horaInicio, setHoraInicio, horaFin, setHoraFin, diasLaborables, setDiasLaborables, toggleDia,
    isPending: createPersonal.isPending, handleSubmit,
  };
}
