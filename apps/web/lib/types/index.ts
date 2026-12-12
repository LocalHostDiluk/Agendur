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

/** Rango del gráfico de citas del dashboard: preset o fechas ISO personalizadas. */
export type RangoCitas = "30d" | "mes" | { desde: string; hasta: string };

export type EstadoPagoCita = "no_requerido" | "pendiente" | "pagado" | "reembolsado" | "expirado";
export type PoliticaReembolso = "sin_reembolso" | "24h" | "48h" | "72h";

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
  anticipo_habilitado?: boolean;
  minutos_pago_anticipo?: 30 | 60 | 120;
  politica_reembolso?: PoliticaReembolso;
  telefono_cliente_requerido: boolean;
  email_cliente_requerido: boolean;
  notas_cliente_habilitadas: boolean;
  politica_cancelacion: string | null;
  portal_color_acento?: string | null;
  anticipacion_maxima_dias?: number | null;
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
  pausada_por_plan?: boolean;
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
  orden?: number;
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
  pausado_por_plan?: boolean;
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
  cliente_total_citas?: number;
  gestion_token?: string;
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
  estado_pago?: EstadoPagoCita;
  anticipo_expira_at?: string | null;
  /** Solo en la respuesta de crear reserva: Checkout de Stripe donde el cliente paga el anticipo. */
  checkout_url?: string;
  pago_en_linea_total?: boolean;
  saldo_cobrado_local_at?: string | null;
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
  anticipoHabilitado?: boolean;
  minutosPagoAnticipo?: number;
  politicaReembolso?: PoliticaReembolso;
  pais?: string | null;
  zonaHoraria?: string | null;
  telefonoClienteRequerido?: boolean;
  emailClienteRequerido?: boolean;
  notasClienteHabilitadas?: boolean;
  politicaCancelacion?: string | null;
  anticipacionMinimaMinutos?: number;
  anticipacionMaximaDias?: number;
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

export interface ClienteBusquedaItem {
  id: string;
  nombre: string;
  apellido: string | null;
  telefono: string | null;
  email: string | null;
  bloqueado: boolean;
}

export interface ComprobantePublicoCita {
  cita: Cita;
  negocio: Negocio;
  sucursal: Sucursal;
  servicio: Servicio;
  profesionalNombre: string;
  /** Aviso no bloqueante (p. ej. la cancelación procedió pero el reembolso falló). */
  aviso?: string;
}

export type RangoReporte = "7d" | "30d" | "mes" | "personalizado";
export type ReporteGranularidad = "diaria" | "semanal" | "mensual";
export type ReporteModoOcupacion = "capacidad" | "citas_activas";

export type NotificacionCanal = "email" | "whatsapp" | "sms";
export type NotificacionEvento = "recordatorio" | "confirmacion" | "cancelacion";
export type NotificacionEventoEnvio = "confirmacion" | "recordatorio_primario" | "recordatorio_secundario" | "cancelacion" | "prueba";

export interface PlantillaEventoConfig {
  emailAsunto: string;
  emailCuerpo: string;
  whatsapp: string;
  whatsappTemplateName: string;
  sms: string;
}

export type PlantillasNotificacion = Record<NotificacionEvento, PlantillaEventoConfig>;
export interface NotificacionesProveedoresEstado { email: boolean; whatsapp: boolean; sms: boolean; }

export interface NotificacionesConfig {
  activo: boolean;
  canalEmailActivo: boolean;
  canalWhatsappActivo: boolean;
  canalSmsActivo: boolean;
  recordatorioHorasAntes: number;
  segundoRecordatorioHorasAntes: number | null;
  enviarConfirmacion: boolean;
  enviarRecordatorio: boolean;
  enviarCancelacion: boolean;
  remitenteNombre: string | null;
  replyToEmail: string | null;
  plantillas: PlantillasNotificacion;
  proveedoresEstado?: NotificacionesProveedoresEstado;
}

export interface NotificacionEnvioItem {
  id: string;
  citaId: string | null;
  evento: string;
  canal: NotificacionCanal;
  destinatario: string;
  programadoPara: string;
  estado: string;
  intentos: number;
  enviadoAt: string | null;
  ultimoError: string | null;
  createdAt: string;
}

export interface TemplateRenderVars {
  cliente: string;
  servicio: string;
  fecha: string;
  hora: string;
  profesional: string;
  sucursal: string;
  negocio: string;
  enlaceGestion: string;
}

export interface ReportesQueryParams {
  rango: RangoReporte;
  fechaInicio?: string;
  fechaFin?: string;
  sucursalId?: string | null;
}

export interface ReporteKpiResumen {
  ocupacionPromedio: number;
  ocupacionDeltaPp: number | null;
  modoOcupacion: ReporteModoOcupacion;
  citasCompletadas: number;
  citasConfirmadas: number;
  citasTotales: number;
  citasCompletadasDelta: number | null;
  ingresosPeriodo: number;
  ingresosCompletados: number;
  ingresosDeltaPct: number | null;
  ticketPromedio: number;
  ticketDelta: number | null;
  tasaInasistencias: number;
  tasaInasistenciasDeltaPp: number | null;
  totalNoAsistio: number;
  totalCanceladas: number;
}

export interface ReporteOcupacionSucursal {
  sucursalId: string;
  sucursal: string;
  ocupacion: number;
  citas: number;
  citasCompletadas: number;
  ingresos: number;
  minutosOcupados: number;
  capacidadMinutos: number;
  color: string;
}

export interface ReporteServicioPopular {
  servicioId: string | null;
  name: string;
  citas: number;
  ingresos: number;
  porcentaje: number;
  color: string;
}

export interface ReporteInasistenciaPunto {
  key: string;
  fecha: string;
  tasa: number;
  inasistencias: number;
  canceladas: number;
  noAsistio: number;
  totalCitas: number;
}

export interface ReporteRendimientoProfesional {
  profesionalId: string;
  nombre: string;
  sucursalNombre: string;
  totalCitas: number;
  completadas: number;
  noAsistio: number;
  canceladas: number;
  ocupacion: number;
  ingresos: number;
  ticketPromedio: number;
}

export interface ReporteNegocioData {
  periodo: {
    rango: RangoReporte;
    fechaInicio: string;
    fechaFin: string;
    prevFechaInicio: string;
    prevFechaFin: string;
    dias: number;
    granularidad: ReporteGranularidad;
  };
  alcance: {
    role: "owner" | "manager" | "receptionist" | "professional";
    sucursalId: string | null;
    sucursalNombre: string;
    soloPropias: boolean;
  };
  moneda: string;
  negocioNombre: string;
  kpis: ReporteKpiResumen;
  ocupacionPorSucursal: ReporteOcupacionSucursal[];
  serviciosPopulares: ReporteServicioPopular[];
  inasistenciasSerie: ReporteInasistenciaPunto[];
  rendimientoProfesionales: ReporteRendimientoProfesional[];
  generadoEn: string;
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
