import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const KEY_HEX_REGEX = /^[0-9a-f]{64}$/i;
const HEX_PART_REGEX = /^[0-9a-f]+$/i;
const IV_BYTES = 12;
const TAG_BYTES = 16;

function readEncryptionKey(): Buffer | null {
  const raw = process.env.NOTIFICATIONS_TOKEN_ENCRYPTION_KEY?.trim();
  if (!raw || !KEY_HEX_REGEX.test(raw)) return null;
  return Buffer.from(raw, "hex");
}

/**
 * Cifra un token opaco de gestión de cita usando AES-256-GCM.
 * Retorna `ivHex:tagHex:cipherHex` o `null` si la clave no está configurada.
 */
export function encryptManageToken(token: string): string | null {
  const clean = token.trim();
  const key = readEncryptionKey();
  if (!clean || !key) return null;

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Descifra un token cifrado con `encryptManageToken`.
 * Retorna `null` si la clave falta, es inválida o el payload fue alterado.
 */
export function decryptManageToken(encoded: string): string | null {
  const key = readEncryptionKey();
  if (!encoded || !key) return null;

  const parts = encoded.trim().split(":");
  if (parts.length !== 3) return null;
  const [ivHex, tagHex, cipherHex] = parts;
  if (
    ivHex.length !== IV_BYTES * 2 ||
    tagHex.length !== TAG_BYTES * 2 ||
    cipherHex.length === 0 ||
    cipherHex.length % 2 !== 0 ||
    !HEX_PART_REGEX.test(ivHex) ||
    !HEX_PART_REGEX.test(tagHex) ||
    !HEX_PART_REGEX.test(cipherHex)
  ) {
    return null;
  }

  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(cipherHex, "hex")),
      decipher.final(),
    ]);
    return plain.toString("utf8");
  } catch {
    return null;
  }
}
