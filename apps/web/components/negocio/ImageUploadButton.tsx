"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { notify } from "@/lib/utils/toast";

interface ImageUploadButtonProps {
  bucket: "logos-negocios" | "avatars-profesionales";
  path: string;
  onUploaded: (url: string) => void;
  label: string;
  disabled?: boolean;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 512;
const WEBP_QUALITY = 0.85;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateImageFile(file: File): string | null {
  if (!IMAGE_TYPES.has(file.type)) return "Usa una imagen PNG, JPG o WebP.";
  if (file.size <= 0) return "La imagen está vacía.";
  if (file.size > MAX_IMAGE_BYTES) return "La imagen no puede superar 5 MB.";
  return null;
}

export async function optimizeImageFile(file: File): Promise<File> {
  if (typeof document === "undefined" || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      if (bitmap.width <= 0 || bitmap.height <= 0) return file;
      const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      if (typeof canvas?.getContext !== "function" || typeof canvas?.toBlob !== "function") return file;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", WEBP_QUALITY));
      if (!blob || blob.size <= 0 || blob.type !== "image/webp") return file;
      if (file.type === "image/webp" && scale === 1 && blob.size >= file.size) return file;
      const webpName = `${file.name.replace(/\.[^.]+$/, "") || "imagen"}.webp`;
      return new File([blob], webpName, { type: "image/webp" });
    } finally {
      bitmap.close?.();
    }
  } catch {
    return file;
  }
}

export function ImageUploadButton({
  bucket,
  path,
  onUploaded,
  label,
  disabled = false,
}: ImageUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File) => {
    const validationError = validateImageFile(file);
    if (validationError) {
      notify.warning("Imagen no válida", validationError);
      return;
    }

    setUploading(true);
    try {
      const optimizedFile = await optimizeImageFile(file);
      const formData = new FormData();
      formData.append("file", optimizedFile);
      formData.append("bucket", bucket);
      formData.append("path", path);

      const response = await fetch("/api/negocio/upload", {
        method: "POST",
        body: formData,
        credentials: "same-origin",
      });
      const payload = (await response.json().catch(() => null)) as
        | { publicUrl?: string; error?: string }
        | null;

      if (!response.ok || !payload?.publicUrl) {
        throw new Error(payload?.error || "No se pudo cargar la imagen");
      }

      onUploaded(payload.publicUrl);
      notify.success("Imagen cargada");
    } catch (error) {
      notify.error(
        "No se pudo cargar la imagen",
        error instanceof Error ? error.message : "Intenta de nuevo.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label={label}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        isLoading={uploading}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        {!uploading && <Upload className="size-4" aria-hidden="true" />}
        {label}
      </Button>
    </>
  );
}
