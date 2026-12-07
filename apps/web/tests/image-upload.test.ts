import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/negocio/upload/route";
import { validateImageFile } from "@/components/negocio/ImageUploadButton";
import * as negocioAccess from "@/lib/auth/negocio-access";
import * as supabaseAdmin from "@/lib/supabase/admin";

const PNG_HEADER = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_HEADER = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const WEBP_HEADER = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

function makeRequest(bucket: string, path: string, file?: File): NextRequest {
  const formData = new FormData();
  formData.append("bucket", bucket);
  formData.append("path", path);
  if (file) formData.append("file", file);
  return new NextRequest("http://localhost/api/negocio/upload", {
    method: "POST",
    body: formData,
  });
}

describe("carga de imágenes", () => {
  it("acepta imágenes pequeñas y rechaza tipos o tamaños inseguros", () => {
    expect(validateImageFile(new File(["ok"], "logo.png", { type: "image/png" }))).toBeNull();
    expect(validateImageFile(new File([], "empty.png", { type: "image/png" }))).toContain("vacía");
    expect(validateImageFile(new File(["bad"], "logo.svg", { type: "image/svg+xml" }))).toContain("PNG");
    expect(
      validateImageFile(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "huge.webp", { type: "image/webp" })),
    ).toContain("5 MB");
  });
});

describe("POST /api/negocio/upload", () => {
  let accessSpy: ReturnType<typeof spyOn>;
  let adminSpy: ReturnType<typeof spyOn>;
  let uploadMock: ReturnType<typeof mock>;
  let getPublicUrlMock: ReturnType<typeof mock>;
  let branchRow: { id: string } | null;
  let branchError: { code?: string; message: string } | null;

  beforeEach(() => {
    branchRow = { id: "suc-1" };
    branchError = null;
    uploadMock = mock(async () => ({ data: { path: "ok" }, error: null }));
    getPublicUrlMock = mock((path: string) => ({
      data: { publicUrl: `https://cdn.test/${path}` },
    }));

    accessSpy = spyOn(negocioAccess, "requireNegocioAccess").mockResolvedValue({
      user: { id: "user-1" },
      negocioId: "neg-1",
      role: "owner",
      sucursalId: null,
      profesionalId: null,
    });

    adminSpy = spyOn(supabaseAdmin, "createAdminClient").mockReturnValue({
      from: (table: string) => {
        if (table !== "sucursales") throw new Error(`Tabla inesperada: ${table}`);
        const builder = {
          select: () => builder,
          eq: () => builder,
          maybeSingle: async () => ({ data: branchRow, error: branchError }),
        };
        return builder;
      },
      storage: {
        from: () => ({
          upload: uploadMock,
          getPublicUrl: getPublicUrlMock,
        }),
      },
    } as never);
  });

  afterEach(() => {
    accessSpy.mockRestore();
    adminSpy.mockRestore();
  });

  it("rechaza con 401 sin sesión y 403 sin capacidad requerida", async () => {
    accessSpy.mockRejectedValueOnce(
      new negocioAccess.NegocioAccessError(401, "AUTH_REQUIRED", "No autorizado."),
    );
    const unauthRes = await POST(
      makeRequest("logos-negocios", "neg-1/logo", new File([PNG_HEADER], "logo.png", { type: "image/png" })),
    );
    expect(unauthRes.status).toBe(401);

    accessSpy.mockRejectedValueOnce(
      new negocioAccess.NegocioAccessError(403, "BUSINESS_ACCESS_DENIED", "Sin permiso."),
    );
    const forbiddenRes = await POST(
      makeRequest("avatars-profesionales", "suc-1/prof-1", new File([PNG_HEADER], "av.png", { type: "image/png" })),
    );
    expect(forbiddenRes.status).toBe(403);
    expect(accessSpy).toHaveBeenLastCalledWith("staff:write");
  });

  it("rechaza bucket inválido y path traversal o cross-tenant", async () => {
    const file = new File([PNG_HEADER], "logo.png", { type: "image/png" });

    const invalidBucket = await POST(makeRequest("otro-bucket", "neg-1/logo", file));
    expect(invalidBucket.status).toBe(400);
    expect((await invalidBucket.json()).code).toBe("INVALID_BUCKET");

    const traversal = await POST(makeRequest("logos-negocios", "neg-1/../neg-2/logo", file));
    expect(traversal.status).toBe(400);
    expect((await traversal.json()).code).toBe("INVALID_PATH");

    const crossTenantLogo = await POST(makeRequest("logos-negocios", "neg-otro/logo", file));
    expect(crossTenantLogo.status).toBe(403);
    expect((await crossTenantLogo.json()).code).toBe("FORBIDDEN_PATH");

    branchRow = null;
    const crossTenantAvatar = await POST(makeRequest("avatars-profesionales", "suc-otra/prof-1", file));
    expect(crossTenantAvatar.status).toBe(403);
    expect((await crossTenantAvatar.json()).code).toBe("FORBIDDEN_PATH");
  });

  it("rechaza MIME inválido, archivos vacíos/mayores a 5 MB y magic bytes falsos", async () => {
    const svgRes = await POST(
      makeRequest("logos-negocios", "neg-1/logo", new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" })),
    );
    expect(svgRes.status).toBe(400);
    expect((await svgRes.json()).code).toBe("INVALID_MIME_TYPE");

    const emptyRes = await POST(
      makeRequest("logos-negocios", "neg-1/logo", new File([], "empty.png", { type: "image/png" })),
    );
    expect(emptyRes.status).toBe(400);
    expect((await emptyRes.json()).code).toBe("INVALID_FILE");

    const oversizedRes = await POST(
      makeRequest(
        "logos-negocios",
        "neg-1/logo",
        new File([new Uint8Array(5 * 1024 * 1024 + 1)], "huge.png", { type: "image/png" }),
      ),
    );
    expect(oversizedRes.status).toBe(400);
    expect((await oversizedRes.json()).code).toBe("INVALID_FILE");

    const fakePng = new File(["<svg onload=alert(1)></svg>"], "evil.png", { type: "image/png" });
    const magicRes = await POST(makeRequest("logos-negocios", "neg-1/logo", fakePng));
    expect(magicRes.status).toBe(400);
    expect((await magicRes.json()).code).toBe("INVALID_MAGIC_BYTES");

    const mismatchedMime = new File([JPEG_HEADER], "fake.png", { type: "image/png" });
    const mismatchRes = await POST(makeRequest("logos-negocios", "neg-1/logo", mismatchedMime));
    expect(mismatchRes.status).toBe(400);
    expect((await mismatchRes.json()).code).toBe("INVALID_MAGIC_BYTES");
  });

  it("sube PNG, JPEG y WebP válidos y devuelve publicUrl", async () => {
    const pngRes = await POST(
      makeRequest("logos-negocios", "neg-1/logo", new File([PNG_HEADER], "logo.png", { type: "image/png" })),
    );
    expect(pngRes.status).toBe(200);
    expect(await pngRes.json()).toEqual({
      success: true,
      ok: true,
      publicUrl: "https://cdn.test/neg-1/logo",
    });
    expect(accessSpy).toHaveBeenLastCalledWith("config:write");
    expect(uploadMock).toHaveBeenCalledTimes(1);

    const jpgRes = await POST(
      makeRequest("avatars-profesionales", "suc-1/prof-1", new File([JPEG_HEADER], "av.jpg", { type: "image/jpeg" })),
    );
    expect(jpgRes.status).toBe(200);
    expect((await jpgRes.json()).publicUrl).toBe("https://cdn.test/suc-1/prof-1");
    expect(accessSpy).toHaveBeenLastCalledWith("staff:write");

    const webpRes = await POST(
      makeRequest("logos-negocios", "neg-1/logo", new File([WEBP_HEADER], "logo.webp", { type: "image/webp" })),
    );
    expect(webpRes.status).toBe(200);
    expect((await webpRes.json()).publicUrl).toBe("https://cdn.test/neg-1/logo");
    expect(uploadMock).toHaveBeenCalledTimes(3);
  });

  it("maneja error 22P02 en sucursales y fallo 500 de storage sin filtrar detalles", async () => {
    const file = new File([PNG_HEADER], "av.png", { type: "image/png" });
    branchError = { code: "22P02", message: "invalid input syntax for type uuid" };
    const invalidUuidRes = await POST(makeRequest("avatars-profesionales", "not-uuid/prof-1", file));
    expect(invalidUuidRes.status).toBe(400);
    expect((await invalidUuidRes.json()).code).toBe("INVALID_PATH");

    branchError = null;
    uploadMock.mockResolvedValueOnce({ data: null, error: { message: "secret bucket failure" } });
    const storageFailRes = await POST(makeRequest("logos-negocios", "neg-1/logo", file));
    expect(storageFailRes.status).toBe(500);
    expect((await storageFailRes.json()).error).toBe("No se pudo subir la imagen.");
  });
});
