// ==============================================================================
// Agendur - Definiciones de Tipos TypeScript (Sincronizadas con Supabase DB)
// ==============================================================================

export type RegistroRol = "Dueño" | "Gerente" | "Recepcionista" | "Otro";
export type SucursalesEstimadas = "1" | "2–3" | "4+";

export interface PerfilUsuario {
  usuario_id?: string;
  nombres: string;
  apellidos: string;
  telefono: string | null;
  rol?: RegistroRol | null;
  locale: string;
}

export interface Negocio {
  id: string;
  owner_id: string | null;
  nombre_comercial: string;
  slug: string;
  logo_url: string | null;
  giro_comercial: string;
  ciudad?: string | null;
  sucursales_estimadas?: SucursalesEstimadas | null;
  moneda_principal: string; // default 'MXN'
  pais?: string | null;
  zona_horaria?: string | null;
  porcentaje_anticipo_default: number;
  telefono_cliente_requerido: boolean;
  email_cliente_requerido: boolean;
  notas_cliente_habilitadas: boolean;
  politica_cancelacion: string | null;
  desactivado_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Sucursal {
  id: string;
  negocio_id?: string;
  nombre: string;
  es_matriz?: boolean;
  direccion: string;
  ciudad: string;
  estado_provincia?: string;
  codigo_postal?: string;
  telefono: string;
  zona_horaria?: string;
  activa: boolean;
  personalCount?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Servicio {
  id: string;
  negocio_id?: string;
  nombre: string;
  descripcion?: string | null;
  duracionMinutos?: number;
  duracion_minutos?: number;
  buffer_minutos?: number;
  precio: number;
  activo?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Profesional {
  id: string;
  sucursal_id?: string;
  sucursalId?: string;
  nombre: string;
  apellido?: string;
  cargo?: string | null;
  email?: string | null;
  telefono?: string | null;
  avatar_url?: string | null;
  avatarUrl?: string;
  activo?: boolean;
  serviciosIds?: string[];
  horarios?: Array<{
    dia_semana: number;
    hora_inicio: string;
    hora_fin: string;
  }>;
  created_at?: string;
  updated_at?: string;
}

export interface CreateProfesionalPayload {
  nombre: string;
  apellido: string;
  sucursal_id: string;
  cargo?: string;
  email?: string | null;
  telefono?: string | null;
  avatar_url?: string | null;
  activo?: boolean;
  serviciosIds?: string[];
  horarios?: HorarioProfesionalInput[];
}

export interface UpdateProfesionalPayload {
  id: string;
  nombre?: string;
  apellido?: string;
  sucursal_id?: string;
  cargo?: string;
  email?: string | null;
  telefono?: string | null;
  avatar_url?: string | null;
  activo?: boolean;
  serviciosIds?: string[];
}

export interface ProfesionalServicio {
  profesional_id: string;
  servicio_id: string;
  created_at?: string;
}

export interface HorarioSucursal {
  id: string;
  sucursal_id: string;
  dia_semana: number; // 0: Domingo a 6: Sábado
  hora_apertura: string; // HH:MM:SS
  hora_cierre: string; // HH:MM:SS
  es_laborable: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface HorarioProfesional {
  id: string;
  profesional_id: string;
  dia_semana: number; // 0: Domingo a 6: Sábado
  hora_inicio: string; // HH:MM:SS
  hora_fin: string; // HH:MM:SS
  es_laborable: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface HorarioProfesionalInput {
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
}

export type EstadoCita =
  | "pendiente_pago"
  | "confirmada"
  | "completada"
  | "cancelada"
  | "no_asistio";

export interface Cita {
  id: string;
  negocio_id?: string;
  negocioSlug?: string;
  sucursal_id?: string;
  sucursalId?: string;
  servicio_id?: string;
  servicioId?: string;
  profesional_id?: string;
  profesionalId?: string;
  cliente_id?: string | null;
  cliente_nombre?: string;
  clienteNombre?: string;
  cliente_apellido?: string;
  cliente_telefono?: string | null;
  clientePhone?: string;
  cliente_email?: string | null;
  clienteEmail?: string;
  fecha: string; // YYYY-MM-DD
  hora_inicio?: string;
  hora_fin?: string;
  hora_fin_servicio?: string;
  hora_fin_buffer?: string;
  hora?: string; // e.g. "16:30"
  estado: EstadoCita;
  precio_total?: number;
  duracion_minutos_snapshot?: number;
  precio_servicio_snapshot?: number;
  buffer_minutos_snapshot?: number;
  monto_anticipo_pagado?: number;
  montoAnticipo?: number;
  metodo_pago_anticipo?: string | null;
  notas_cliente?: string | null;
  notas_internas?: string | null;
  privacidad_aceptada_en?: string | null;
  politica_cancelacion_aceptada_en?: string | null;
  created_at?: string;
  creadaEn?: string;
  updated_at?: string;
}

export type PlanNombre = "starter" | "pro" | "business";
export type IntervaloPlan = "mensual" | "anual";
export type EstadoSuscripcion =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "paused";
export type PasarelaPago =
  | "manual"
  | "transferencia"
  | "efectivo"
  | "stripe"
  | "mercadopago"
  | "conekta";

export interface Suscripcion {
  id: string;
  negocio_id: string;
  plan_nombre: PlanNombre | string;
  intervalo: IntervaloPlan;
  limite_sucursales: number;
  limite_profesionales: number;
  estado: EstadoSuscripcion;
  pasarela: PasarelaPago | string;
  customer_external_id?: string | null;
  subscription_external_id?: string | null;
  trial_ends_at?: string | null;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  notas_admin?: string | null;
  created_at: string;
  updated_at: string;
}

export interface NegocioConfig {
  nombreNegocio: string;
  slug: string;
  giroComercial: string;
  whatsappNotificaciones: boolean;
  cobroAnticipoObligatorio: boolean;
  porcentajeAnticipo: number;
  pais?: string | null;
  zonaHoraria?: string | null;
  telefonoClienteRequerido?: boolean;
  emailClienteRequerido?: boolean;
  notasClienteHabilitadas?: boolean;
  politicaCancelacion?: string | null;
}

export interface UnifiedColaborador extends Profesional {
  kind: "collaborator" | "professional";
  serviciosIds: string[];
  rol?: string;
  hora_inicio?: string;
  hora_fin?: string;
  dias_laborables?: number[];
  horarios?: Array<{
    dia_semana: number;
    hora_inicio: string;
    hora_fin: string;
  }>;
}

export interface AuthMeResponse {
  user: {
    id: string;
    email: string;
    createdAt?: string;
  } | null;
  negocio: Negocio | null;
  suscripcion: Suscripcion | null;
  estaVencida?: boolean;
  perfil?: PerfilUsuario | null;
  sucursalesCount?: number;
  sucursalesActivasCount?: number;
  onboardingStatus?: "required" | "complete";
  access?: {
    role: "owner" | "manager" | "receptionist" | "professional";
    sucursalId: string | null;
    profesionalId: string | null;
    profesionalIds?: string[];
    sucursalIds?: string[];
    capabilities: string[];
  };
  availableBusinesses?: { id: string; nombre: string; role: string }[];
}

export type ConfirmActionType =
  | "logout"
  | "cancelar_cita"
  | "descartar_cambios"
  | "eliminar_sucursal"
  | "eliminar_servicio"
  | "eliminar_personal"
  | "eliminar_cuenta"
  | "cancelar_suscripcion"
  | "custom";

export interface ConfirmDialogOptions {
  type: ConfirmActionType;
  level?: 1 | 2;
  targetName?: string;
  verificationText?: string;
  title?: string;
  description?: string;
  consequences?: string[];
  confirmText?: string;
  cancelText?: string;
  inputLabel?: string;
  inputPlaceholder?: string;
  useTicketButton?: boolean;
  locale?: "es" | "en";
  isLoading?: boolean;
}

export interface ConfirmDialogProps extends ConfirmDialogOptions {
  isOpen: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  className?: string;
}

export type FidelidadMovimientoTipo = "visita" | "canje" | "reinicio";

export interface FidelidadTarjeta {
  id: string;
  negocio_id: string;
  cliente_id: string;
  token?: string | null;
  codigo?: string | null;
  visitas_ciclo: number;
  total_visitas_acumuladas: number;
  total_canjes_acumulados?: number;
  ultima_visita_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FidelidadMovimiento {
  id: string;
  negocio_id: string;
  tarjeta_id: string;
  cita_id: string | null;
  tipo: FidelidadMovimientoTipo;
  visitas_resultantes: number;
  descuento_porcentaje: number;
  creado_por: string | null;
  created_at: string;
}

export interface FidelidadResumen {
  tarjeta: FidelidadTarjeta;
  cliente_nombre: string;
  cliente_apellido: string | null;
  descuento_porcentaje: number;
  recompensa_label: string;
  siguiente_meta: number | null;
}
