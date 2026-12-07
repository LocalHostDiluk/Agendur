# Ejecución de Tarea `T11` — Plan A (Lote 3)

- **IDs de auditoría resueltos:** `INC-17`, `INC-18`
- **Especificación fuente:** [PLAN_A_INCOMPLETO.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/PLAN_A_INCOMPLETO.md#L549-L575)
- **Estado:** Completada (verificaciones ejecutadas tras la última edición)

## 1. Cambios implementados

1. **Creación de plantilla raíz [.env.example](file:///home/localhostdiluk/Escritorio/Agendur/.env.example) (`INC-17`):**
   - Documentadas todas las variables de entorno detectadas en el código fuente (`apps/web/`), con placeholders seguros y cero secretos reales; verificado en [.gitignore](file:///home/localhostdiluk/Escritorio/Agendur/.gitignore#L45) que `!.env.example` está explícitamente permitido por git:
     - **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
     - **Versionado legal y registro:** `NEXT_PUBLIC_TERMS_URL=/legal/terminos`, `NEXT_PUBLIC_PRIVACY_URL=/legal/privacidad`, `NEXT_PUBLIC_TERMS_VERSION=v1`, `NEXT_PUBLIC_PRIVACY_VERSION=v1` (alineado con [validar-registro.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/auth/validar-registro.ts#L142-L157)).
     - **Stripe (canónicas, legacy y flag de desarrollo):** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_STARTER_MENSUAL`, `STRIPE_PRICE_STARTER_ANUAL`, `STRIPE_PRICE_PRO_MENSUAL`, `STRIPE_PRICE_PRO_ANUAL`, `STRIPE_PRICE_BUSINESS_MENSUAL`, `STRIPE_PRICE_BUSINESS_ANUAL`, `ALLOW_UNVERIFIED_STRIPE_WEBHOOKS=false`, más nota comentada de compatibilidad legacy para `STRIPE_PRICE_EMPRENDEDOR_*`, `STRIPE_PRICE_PYME_*` y `STRIPE_PRICE_ENTERPRISE_*` según [plans.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/payments/plans.ts#L16-L83).
     - **Cloudflare Turnstile:** `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`, `CLOUDFLARE_TURNSTILE_SECRET_KEY` (documentando fallback a claves de prueba únicamente en `development`/`test`).
     - **Rate Limiting y Proxy Cloudflare:** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `TRUST_CF_HEADERS=false` (alineado con [rate-limit.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/security/rate-limit.ts#L95-L209)).
     - **Sentry:** `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_DSN`, `SENTRY_TRACES_SAMPLE_RATE=0.1`.
     - **WhatsApp (reservadas MVP sin proveedor externo):** `WHATSAPP_API_URL`, `WHATSAPP_ACCESS_TOKEN` ([whatsapp-service.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/lib/backend/notificaciones/whatsapp-service.ts#L16)).
     - **Pruebas E2E y script remoto opt-in:** `PLAYWRIGHT_BASE_URL`, `PLAYWRIGHT_CHANNEL`, `WAVE3_REMOTE_PROJECT`, `WAVE3_APP_ORIGIN`, `WAVE3_BROWSER` ([playwright.config.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/playwright.config.ts#L3-L5), [verify-wave3-remote.ts](file:///home/localhostdiluk/Escritorio/Agendur/apps/web/scripts/verify-wave3-remote.ts#L6-L11)).

2. **Endurecimiento local de contraseña en [supabase/config.toml](file:///home/localhostdiluk/Escritorio/Agendur/supabase/config.toml#L184) (`INC-17`):**
   - Cambiado `minimum_password_length = 6` a `minimum_password_length = 8` en la sección `[auth]`, sin alterar el resto de parámetros de configuración.

3. **Auditoría SCA en [ci.yml](file:///home/localhostdiluk/Escritorio/Agendur/.github/workflows/ci.yml#L16-L18) (`INC-18`):**
   - Añadido el paso `- name: Audit dependencies (SCA)` con `run: bun audit --audit-level=high` inmediatamente después de `bun install --frozen-lockfile`.

## 2. Archivos tocados y conteo de líneas (`wc -l`)

| Archivo | Estado | Líneas |
|---|---|---|
| [.env.example](file:///home/localhostdiluk/Escritorio/Agendur/.env.example) | Creado | 100 |
| [supabase/config.toml](file:///home/localhostdiluk/Escritorio/Agendur/supabase/config.toml) | Modificado | 418 |
| [.github/workflows/ci.yml](file:///home/localhostdiluk/Escritorio/Agendur/.github/workflows/ci.yml) | Modificado | 22 |
| [ejecucion_planA_T11.md](file:///home/localhostdiluk/Escritorio/Agendur/auditoria/ejecucion_planA_T11.md) | Creado | — |

## 3. Verificaciones ejecutadas tras la última edición

1. **Verificación de criterio de terminado y formato:**
   - Comando: `cd /home/localhostdiluk/Escritorio/Agendur && test -f .env.example && grep -n "minimum_password_length = 8" supabase/config.toml && grep -n "bun audit" .github/workflows/ci.yml && git diff --check`
   - Resultado: exit `0`; `184:minimum_password_length = 8`; `18:        run: bun audit --audit-level=high`; sin errores en `git diff --check`.
2. **Validación de parseo TOML y YAML:**
   - TOML (`python3 -c 'import tomllib; tomllib.load(open("supabase/config.toml","rb")); print("TOML OK")'`): `TOML OK` (exit `0`).
   - YAML (`python3 -c 'import yaml; yaml.safe_load(open(".github/workflows/ci.yml")); print("YAML OK")'`): `YAML OK` (exit `0`).
3. **Verificación de `.gitignore` y cobertura de variables:**
   - `git check-ignore -v .env.example`: confirma regla de exclusión `.gitignore:45:!.env.example` (el archivo es rastreable por Git).
   - Validación automática de las variables de entorno presentes en el repositorio contra `.env.example` y ausencia de espacios finales en línea.
4. **Alcance y notas:**
   - `bun audit --audit-level=high` no se ejecutó en vivo localmente debido al entorno offline/sandbox; queda integrado en el pipeline CI de GitHub Actions tras `bun install --frozen-lockfile`.
   - No se modificó ningún archivo fuera del alcance asignado a `T11`.
