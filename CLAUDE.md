# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Idioma del proyecto

Todo el código está en **español**: nombres de archivos, componentes, variables, tipos, comentarios
y mensajes de UI (`PaginaClientas`, `registrarVenta`, `cargando`, `etiqueta`, `tamaño`). Mantén esa
convención al escribir código nuevo — no mezcles inglés. La UI es español de Perú: moneda `S/`,
fechas `dd/mm/aaaa`.

## Comandos

```bash
npm run dev                 # Vite en http://localhost:5173
npm run build               # tsc -b (typecheck) + build de producción
npm run lint                # oxlint
npx supabase test db        # pruebas pgTAP de supabase/tests/
npx supabase start          # Postgres + Auth + Studio en Docker (aplica migraciones y seed)
npx supabase db reset       # recrea la base local desde migraciones + seed
npx supabase gen types typescript --local > src/tipos/database.ts
npx supabase db push        # aplica migraciones pendientes a producción (proyecto enlazado)
./respaldar.sh [destino]    # respalda datos, fotos y firmas de producción (default ~/Define-respaldos/)
```

`respaldar.sh` necesita `npx supabase login`; escribe datos personales de clientas, así que el
destino nunca debe estar dentro del repositorio. Producción: frontend en Vercel (`vercel.json`
reescribe todo a `/index.html`), base en Supabase; `seed.sql` no se aplica en la nube.

Las reglas de la base se prueban con pgTAP (`supabase/tests/`, `npx supabase test db`); el frontend
no tiene pruebas: valídalo con `npm run build`, que corre el typecheck completo. Sin `.env.local` el
build pasa pero el bundle sale vacío (`lib/supabase.ts` lanza y todo lo demás se descarta).

**Después de tocar `supabase/migrations/`**: `npx supabase db reset` y luego regenerar
`src/tipos/database.ts`. Si no se regeneran los tipos, el build falla — todos los tipos del
frontend derivan de ese archivo generado.

Usuarios de prueba locales: `recepcion@define.pe` / `duena@define.pe`, contraseña `define123`.
Supabase Studio local: http://127.0.0.1:54323.

## Arquitectura

SPA React 19 + Vite que habla **directamente con Supabase** desde el navegador con la llave anónima.
No hay backend propio: la seguridad y las reglas de negocio viven en Postgres (RLS + funciones).

```
src/
  lib/supabase.ts     cliente único tipado con Database; falla al arrancar si faltan las env vars
  lib/formato.ts      money() · fecha() · edad() · numeroComprobante() · nombreCompleto()
  lib/errores.ts      mensajeError(): traduce códigos PG/Auth a español para recepción
  auth/               AuthProvider (sesión + perfil) · RutaProtegida · PaginaIngreso
  componentes/        Layout/Encabezado · Boton · Campos · Modal · Aviso · Badge · Cargando · EstadoVacio
  modulos/<nombre>/   api.ts (todas las llamadas a Supabase) + páginas .tsx
  tipos/database.ts   GENERADO — no editar a mano
```

Alias `@/` → `src/` (configurado en `vite.config.ts` y `tsconfig.app.json`).

### Capa de datos

Cada módulo tiene un `api.ts` que concentra las consultas a Supabase y exporta los tipos derivados
de `Database['public']['Tables'][...]`. Los componentes **no** llaman a `supabase` directamente —
importan funciones de `api.ts` y las envuelven con TanStack Query.

Claves de query en uso: `['perfil', id]`, `['clientas', busqueda]`, `['clienta', id]`,
`['evoluciones', clientaId]`, `['servicios']`, `['ventas', filtros]`, `['venta', id]`,
`['ventas-clienta', id]`, `['reportes', filtros]`, `['config-negocio']`, `['citas', desde, hasta]`,
`['citas-clienta', id]`, `['integraciones']`, `['paquetes', clientaId]`,
`['consentimientos', clientaId]`, `['insumos']`, `['movimientos', insumoId]`. Tras una mutación se
invalidan explícitamente. Defaults globales en `App.tsx`: `staleTime` 30 s, `retry` 1, sin refetch
al enfocar la ventana.

### Emisión de comprobantes — la regla central

El correlativo y los montos **nunca** se calculan en el navegador. `registrarVenta()` llama al RPC
`registrar_venta(p_venta, p_items)`, que en una sola
transacción: verifica `es_staff_activo()`, valida cantidades/descuento, **recalcula el
subtotal desde los ítems ignorando los totales del cliente**, bloquea con `for update` la fila única
de `config_negocio`, toma el siguiente número de la serie e inserta venta + ítems. Lo que devuelve
el RPC es la verdad del comprobante.

La función se creó en `0003` pero se redefinió con `create or replace` en `0005`, `0008`, `0009`,
`0010`, `0011` y `0013`: **la
versión vigente es la de la migración más reciente que la contiene**. Para cambiarla, copia esa
versión completa a una migración nueva — no edites las anteriores.

- `clienta_nombre` y `clienta_dni` son copias tomadas de la ficha al emitir (el navegador no manda
  el DNI); corregir la ficha después no altera comprobantes emitidos. Sin clienta → "Cliente varios".
- Con clienta, la venta inserta además una evolución en su historia (`0009`–`0011`): detalle,
  productos y observaciones de `p_venta.evolucion`, el total como `presupuesto` y `venta_id` como
  enlace. "Cliente varios" no genera evolución.
- Cobro al contado (`0005`): si `p_venta` no trae `adelanto`, la venta queda pagada y `saldo = 0`.
  El formulario ya no pide adelanto; `adelanto`/`saldo` solo se muestran si una venta antigua los tiene.

- Boleta **electrónica** → serie `B001`, `estado_sunat = 'pendiente'` (la envía el Agente Define, Fase 2).
- Boleta **interna** → serie `INT`, `estado_sunat = 'no_aplica'`. Suma a los ingresos.

Contadores independientes; `unique (tipo_comprobante, serie, numero)` como red de seguridad.

Una venta emitida **nunca se edita ni se borra**. Un error se corrige con `anular_venta(id, motivo)`
(`0011`): marca `anulada_at`/`anulada_por`/`motivo_anulacion` y conserva el número. La evolución
enlazada **no se borra** (`0013`: el tratamiento fue real): `/ventas/nueva?desde=<id>` copia venta y
evolución, y `registrar_venta` con `corrige_venta_id` le pasa esa evolución (con fotos, y a otra
clienta si ese era el error) a la venta nueva. Cada anulada se corrige una sola vez (`unique`). Los reportes excluyen las anuladas (`sin_anuladas`); la lista de comprobantes las
muestra tachadas. Solo se anulan internas: las electrónicas requieren comunicación de baja (Fase 2).
Régimen **Nuevo RUS**: el comprobante muestra monto único, **sin desglose de IGV** — no agregues
cálculo de impuestos.

Cualquier validación de venta nueva va en la función SQL, no solo en el formulario.

### Citas y recordatorios

El trigger `programar_recordatorios` (`0014`, vigente en `0017`) crea, mueve o cancela los recordatorios y
`preparar_cita` marca `gcal_estado = 'pendiente'`: el frontend solo guarda la cita. La Edge Function
`supabase/functions/procesar-citas` envía lo pendiente; la llaman la app (`procesarPendientes()`) y
pg_cron cada 5 min (`invocar_procesar_citas`, URL y clave en Vault). Es idempotente:
`tomar_recordatorios()` entrega cada recordatorio una sola vez (`enviando`) y el id del evento de
Google es el de la cita sin guiones. No copies las notas de la cita a Google: pueden traer datos de
salud. La función exige `x-cron-secret` o la sesión de un usuario activo (`verify_jwt = false`).

### Paquetes, inventario y consentimientos

- `sesiones_usadas` y `estado` del paquete los llevan triggers (`0015`): para usar una sesión se
  inserta en `paquete_consumos`; para devolverla se borra esa fila.
- El stock solo cambia con el RPC `registrar_movimiento`. `authenticated` no tiene permiso de
  escribir `insumos.stock` ni `movimientos_insumo`. En un ajuste se manda lo contado.
- Un consentimiento firmado no se edita ni se borra (sin permisos de update/delete, `0016`). La firma
  vive en el bucket privado `consentimientos`; el texto base, en `config_negocio`.

### Seguridad

RLS activo en las 14 tablas con una política única `staff_total` que exige `es_staff_activo()`
(perfil existente y `activo = true`). **Un perfil nuevo nace con `activo = false`** (migración
`0006`): el trigger `crear_perfil_para_usuario` no fija el campo, así que una cuenta recién
registrada no lee nada hasta que alguien la habilite a mano desde el panel de Supabase. Los datos
de salud de las clientas son sensibles: sin sesión no hay lectura posible. `perfiles` tiene políticas propias y un trigger que impide que un usuario se
cambie `activo` o `rol` a sí mismo — eso solo se hace desde el panel de Supabase.

Las fotos de evolución viven en el bucket **privado** `evolucion-fotos` (ruta
`<clienta_id>/<evolucion_id>/<uuid>.jpg`), con políticas en `storage.objects` que exigen
`es_staff_activo()`. Se muestran con URLs firmadas de una hora (`listarEvoluciones`), nunca públicas.
El navegador las comprime antes de subir (`lib/imagenes.ts`). Postgres no puede borrar archivos del
bucket: al eliminar una evolución, `clientas/api.ts` lee las rutas antes y borra los archivos
después. Una clienta con evoluciones o consentimientos no se puede eliminar (`on delete restrict`,
`0013`): así su historia y sus fotos nunca se van en cascada. `respaldar.sh` baja también las fotos y las firmas.

La llave `service_role` **nunca** entra a este repositorio ni al bundle: solo la llave anónima
(`VITE_SUPABASE_ANON_KEY`) va en el frontend.

### Migraciones

`0001_esquema.sql` (tablas, índices, triggers `updated_at` aplicados en bucle) ·
`0002_rls.sql` (RLS en bucle sobre el array de tablas) · `0003_funciones.sql` ·
`0004_datos_iniciales.sql` (config + catálogo de 60 servicios; idempotente, se aplica también en la
nube) · `0005` venta al contado · `0006` perfil inactivo por defecto · `0007` DNI de la clienta
(opcional, 8 dígitos, único cuando existe) · `0008` DNI en el comprobante · `0009` la venta se anota
en la historia · `0010` con el total como presupuesto · `0011` anulación de ventas · `0012` bucket
privado `evolucion-fotos` para las fotos del antes y el después · `0013` historial protegido (sin
borrado en cascada de clientas; la anulación conserva la evolución) · `0014` citas, recordatorios y
cron · `0015` paquetes e inventario · `0016` consentimientos · `0017` confirmar al cambiar la clienta. `seed.sql` es solo local.

Las migraciones ya aplicadas en producción no se editan: todo cambio va en un archivo nuevo
numerado en secuencia.

El esquema ya incluye las tablas de las fases 2–4 (`citas`, `recordatorios`, `evolucion_fotos`,
`consentimientos`, `paquetes`, `paquete_consumos`, `insumos`, `movimientos_insumo`) con su RLS: al
implementar esas fases no hacen falta migraciones destructivas. Si agregas una tabla, su migración
debe activarle RLS con la política `staff_total` y el trigger `updated_at` (los bucles de `0001` y
`0002` ya no vuelven a correr en producción), y hay que sumarla al array `TABLAS` de `respaldar.sh`.

## Convenciones de UI

- Tailwind CSS 4 sin archivo de config: el tema de marca se define con `@theme` en `src/index.css`
  (`morado`, `morado-oscuro`, `lila`, `lila-suave`, `navbar`, `hueso`, `gris`, `plomo`;
  `font-display` para títulos). Usa esos tokens, no hex sueltos.
- Formularios: componentes controlados con `useState` y los campos de `componentes/Campos.tsx`.
  `react-hook-form` y `zod` están en `package.json` pero **no se usan en ningún archivo** — no
  asumas que hay validación por esquema.
- Impresión: el comprobante se imprime con `window.print()`. Las clases `no-imprimir` y
  `solo-impresion` (definidas en `index.css`) controlan qué sale en papel; el chrome de la app
  (Layout, Encabezado, barras de acción) lleva `no-imprimir`.
- Layout responsive: barra lateral en escritorio, barra inferior en celular (los 4 primeros módulos
  y «Más» con el resto).
- Recharts se carga con `lazy()` solo en `/reportes` para no engordar el bundle inicial.
- Las fechas `date` de Postgres se parsean como fecha local en `lib/formato.ts`; no uses
  `new Date("2026-09-20")` directamente o el día se corre por UTC-5.

## Estado del proyecto

Fases 1, 3 y 4 construidas. Google Calendar y WhatsApp esperan credenciales del negocio. La Fase 2
(Agente Define, SUNAT) no está empezada: no asumas el formato de los archivos planos del SFS, tiene
que confirmarlo el negocio con su contador. Mientras tanto `EMISION_ELECTRONICA_HABILITADA` sigue en
`false` — ver la sección "Fases" del `README.md`.
