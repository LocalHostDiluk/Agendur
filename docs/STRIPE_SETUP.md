# Guía de configuración de Stripe (modo live) y Vercel

Pasos manuales para el dueño de Agendur. El código ya está listo; esto es lo que debes hacer en tu PC, en el panel de Stripe (modo **live**, salvo el paso 8) y en Vercel. Agendur no cobra comisiones: solo la suscripción fija; las comisiones de Stripe de los anticipos las paga cada negocio.

URL del webhook (la misma para los dos destinos): `https://www.datesync.me/api/webhooks/stripe`

## 1. Aplicar las migraciones

1. En tu PC, dentro del repositorio y con el proyecto de Supabase enlazado (`npx supabase link` si aún no lo hiciste), ejecuta: `npx supabase db push`.
2. Debe aplicar `20261212100000_stripe_connect_anticipos.sql` y `20261212110000_expirar_anticipos.sql`. Confirma cuando pregunte.
3. En Supabase > SQL Editor ejecuta `select jobname, schedule, active from cron.job where jobname = 'expirar-anticipos-agendur';`. Debe devolver una fila con `*/5 * * * *` y `active = true`.
4. Comprueba que existe la tabla: `select count(*) from public.solicitudes_business;` (debe devolver 0, sin error).

## 2. Activar Stripe Connect

1. Stripe Dashboard (live) > **Connect** > **Comenzar**.
2. Elige que eres una **plataforma / marketplace**, país **México (MX)**.
3. Tipo de cuentas: que los negocios tengan **panel completo de Stripe (Standard / Dashboard completo)** y que **cada negocio pague las comisiones** de Stripe y asuma contracargos (cargos directos en su cuenta).
4. Connect > **Configuración > Branding**: sube el logo, el color y el nombre "Agendur" para que el registro de los negocios se vea con tu marca.
5. Completa los datos de la plataforma que Stripe pida (perfil, responsabilidades de la plataforma).

## 3. Webhook de la cuenta (suscripciones)

1. Developers > **Webhooks**. Debe existir el destino a `https://www.datesync.me/api/webhooks/stripe` con **Eventos de tu cuenta**. Si no, créalo.
2. Eventos que el código maneja y que debes marcar:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
3. Su secreto (`whsec_...`) va en Vercel como `STRIPE_WEBHOOK_SECRET` (ya debe estar).

## 4. Webhook de Connect (anticipos)

1. Developers > Webhooks > **Añadir destino** > **Eventos de cuentas conectadas** ("Connected accounts").
2. URL: la misma, `https://www.datesync.me/api/webhooks/stripe`.
3. Eventos:
   - `account.updated`
   - `checkout.session.completed`
   - `checkout.session.expired`
   - `charge.refunded`
4. Copia el **secreto de firma** (`whsec_...`) de este destino.
5. Vercel > Project > Settings > Environment Variables: crea `STRIPE_CONNECT_WEBHOOK_SECRET` con ese valor en **Production**.
6. **Redeploy** del último despliegue de producción para que lo tome. Sin esta variable no se confirman pagos de anticipos, ni expiran, ni se reembolsan.

## 5. Portal de clientes

1. Settings > Billing > **Customer portal** (live) > Activar.
2. **Suscripciones**: permitir **cambiar de plan** y agrega los precios Starter y Pro, mensual y anual (los mismos de `STRIPE_PRICE_*`).
3. **Cancelaciones**: permitir cancelar, **al final del periodo** (no inmediato).
4. **Métodos de pago**: permitir actualizar el método de pago.
5. Guarda. El botón "Gestionar en Stripe" y el aviso de pago fallido usan este portal.

## 6. Business por cotización

El negocio pide Business desde Configuración > Suscripción > "Solicitar cotización". Te llega un correo a datesync@datesync.me con negocio, id, correo del propietario, **customer de Stripe** y los números.

1. En Stripe: **Billing > Quotes (Cotizaciones) > Crear cotización**.
2. Cliente: busca el **customer id** del correo (`cus_...`).
3. Producto/precio: un precio **recurrente** (mensual o anual) con el monto acordado.
4. En **Subscription data / Metadata de la suscripción** agrega `plan_nombre` = `business` (la metadata de la suscripción es la que lee Agendur; opcionalmente pon también `plan_nombre=business` en la metadata del customer). `negocio_id` ya viene en el customer.
5. Finaliza y envía la cotización (enlace o correo) al cliente.
6. Cuando el cliente la acepta y paga, Stripe crea la suscripción y el webhook `customer.subscription.created` activa el plan **business** (sucursales y profesionales ilimitados) solo. No hay que tocar la base.

## 7. Recibir correos en datesync@datesync.me

1. Namecheap > Domain List > `datesync.me` > **Manage** > pestaña **Advanced DNS** > sección **Mail Settings**.
2. Elige **Email Forwarding** y añade el alias `datesync` que reenvíe a tu correo personal.
3. Namecheap añade registros MX propios de reenvío. **No borres** los registros de Resend (los `send`/`resend._domainkey` TXT/MX/CNAME de verificación y SPF/DKIM): Resend usa el subdominio `send`, sin chocar con el MX raíz. Después de guardar, revisa en Resend > Domains que el dominio siga en **Verified**.
4. Envíate una prueba al alias para confirmar. `NOTIFICATIONS_FROM_EMAIL=datesync@datesync.me` y `RESEND_API_KEY` deben estar en Vercel.

## 8. Prueba punta a punta (modo test)

Haz esto con las claves **test** (en un entorno Preview o local, con sus propios webhooks de test).

1. Suscripción: en Configuración > Suscripción contrata Pro con la tarjeta `4242 4242 4242 4242`, cualquier fecha futura y CVC. Verifica en BD: `select plan_nombre, estado, customer_external_id, subscription_external_id from suscripciones where negocio_id = '<id>';` (estado `active` o `trialing`).
2. Pago fallido: con la tarjeta `4000 0000 0000 0341` renueva; debe pasar a `past_due` y mostrar el banner con 7 días de gracia desde el inicio del periodo impago.
3. Anticipo: conecta Stripe en Configuración > Horarios (cuenta de prueba), activa el anticipo y reserva desde el portal pagando con `4242...`. Verifica: `select estado, estado_pago, anticipo_expira_at from citas order by created_at desc limit 1;` (`confirmada` / `pagado`).
4. Expiración: reserva y no pagues; tras el tiempo configurado (y como máximo 5 min del cron) la cita queda `cancelada` / `expirado`.
5. Reembolso: cancela una cita pagada según la política; en Stripe aparece el reembolso y la cita queda `reembolsado`.
6. Business: envía una solicitud, revisa `select * from solicitudes_business order by created_at desc limit 1;`, que llegó el correo, crea la cotización y acéptala con `4242...`; verifica `plan_nombre = 'business'`.
7. En Developers > Webhooks revisa que los eventos respondan **200**; reintenta los fallidos.
