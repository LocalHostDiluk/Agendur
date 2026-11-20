import { NextRequest, NextResponse } from "next/server";
import { NegocioAccessError, requireNegocioAccess, type NegocioAccess } from "@/lib/auth/negocio-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiSuccess } from "@/lib/utils/api-error";

type UploadBucket = "logos-negocios" | "avatars-profesionales";
type AllowedMime = "image/png" | "image/jpeg" | "image/webp";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set<string>(["image/jpeg", "image/png", "image/webp"]);
const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;

const fail = (message: string, status: number, code: string) =>
  apiError(message, undefined, { status, code });

const hasBytes = (bytes: Uint8Array, expected: number[], offset = 0) =>
  bytes.length >= offset + expected.length && expected.every((byte, idx) => bytes[offset + idx] === byte);

function detectImageMime(bytes: Uint8Array): AllowedMime | null {
  if (hasBytes(bytes, [0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (hasBytes(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (hasBytes(bytes, [0x52, 0x49, 0x46, 0x46]) && hasBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp";
  }
  return null;
}

function parseSafePath(rawPath: unknown): string[] | null {
  if (typeof rawPath !== "string" || !rawPath || rawPath.length > 255) return null;
  if (rawPath.includes("..") || rawPath.includes("\\") || rawPath.includes("\0")) return null;
  const segments = rawPath.split("/");
  return segments.length >= 2 && segments.every((s) => s && s !== "." && s !== ".." && SAFE_SEGMENT.test(s))
    ? segments
    : null;
}

async function authorizePath(
  admin: ReturnType<typeof createAdminClient>,
  bucket: UploadBucket,
  access: NegocioAccess,
  tenantSegment: string,
): Promise<NextResponse | null> {
  if (bucket === "logos-negocios") {
    return tenantSegment === access.negocioId
      ? null
      : fail("No tienes permiso para subir en esa ruta.", 403, "FORBIDDEN_PATH");
  }
  const allowedBranches = access.sucursalIds ?? (access.sucursalId ? [access.sucursalId] : null);
  if (allowedBranches && !allowedBranches.includes(tenantSegment)) {
    return fail("No tienes permiso para subir en esa sucursal.", 403, "FORBIDDEN_PATH");
  }
  const { data: branch, error } = await admin
    .from("sucursales")
    .select("id")
    .eq("id", tenantSegment)
    .eq("negocio_id", access.negocioId)
    .maybeSingle();
  if (error) {
    if (error.code === "22P02") return fail("Ruta de sucursal inválida.", 400, "INVALID_PATH");
    throw error;
  }
  return branch ? null : fail("No tienes permiso para subir en esa sucursal.", 403, "FORBIDDEN_PATH");
}

async function validateImageFile(
  file: unknown,
): Promise<{ bytes: Uint8Array; contentType: string } | NextResponse> {
  if (!(file instanceof File) || file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return fail("El archivo debe ser una imagen válida de hasta 5 MB.", 400, "INVALID_FILE");
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return fail("Formato no permitido. Usa PNG, JPG o WebP.", 400, "INVALID_MIME_TYPE");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength <= 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
    return fail("El archivo debe pesar entre 1 byte y 5 MB.", 400, "INVALID_FILE");
  }
  if (detectImageMime(bytes) !== file.type) {
    return fail("El contenido del archivo no coincide con una imagen válida.", 400, "INVALID_MAGIC_BYTES");
  }
  return { bytes, contentType: file.type };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const formData = await request.formData().catch(() => null);
    const bucket = formData?.get("bucket");
    const access = await requireNegocioAccess(bucket === "avatars-profesionales" ? "staff:write" : "config:write");
    if (!formData) return fail("Solicitud multipart/form-data inválida.", 400, "INVALID_BODY");
    if (bucket !== "logos-negocios" && bucket !== "avatars-profesionales") {
      return fail("Bucket de almacenamiento inválido.", 400, "INVALID_BUCKET");
    }
    const segments = parseSafePath(formData.get("path"));
    if (!segments) return fail("Ruta de almacenamiento inválida.", 400, "INVALID_PATH");
    const admin = createAdminClient();
    const pathDenied = await authorizePath(admin, bucket, access, segments[0]);
    if (pathDenied) return pathDenied;
    const validated = await validateImageFile(formData.get("file"));
    if (validated instanceof NextResponse) return validated;
    const path = segments.join("/");
    const storage = admin.storage.from(bucket);
    const { error: uploadError } = await storage.upload(path, validated.bytes, {
      contentType: validated.contentType,
      upsert: true,
    });
    if (uploadError) {
      return apiError(uploadError, "No se pudo subir la imagen.", {
        status: 500,
        extra: { route: "POST /api/negocio/upload", bucket },
      });
    }
    return apiSuccess({ publicUrl: storage.getPublicUrl(path).data.publicUrl });
  } catch (error: unknown) {
    if (error instanceof NegocioAccessError) return fail(error.message, error.status, error.code);
    return apiError(error, "Error interno al subir la imagen.", { extra: { route: "POST /api/negocio/upload" } });
  }
}
