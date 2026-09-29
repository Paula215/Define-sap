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
npx supabase start          # Postgres + Auth + Studio en Docker (aplica migraciones y seed)
npx supabase db reset       # recrea la base local desde migraciones + seed
npx supabase gen types typescript --local > src/tipos/database.ts
```

No hay framework de pruebas configurado. `npm run build` es la única verificación automática:
corre el typecheck completo, así que úsalo para validar cambios.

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
`['ventas-clienta', id]`, `['reportes', filtros]`, `['config-negocio']`. Tras una mutación se
invalidan explícitamente. Defaults globales en `App.tsx`: `staleTime` 30 s, `retry` 1, sin refetch
al enfocar la ventana.

### Emisión de comprobantes — la regla central

El correlativo y los montos **nunca** se calculan en el navegador. `registrarVenta()` llama al RPC
`registrar_venta(p_venta, p_items)` (`supabase/migrations/0003_funciones.sql`), que en una sola
transacción: verifica `es_staff_activo()`, valida cantidades/descuento/adelanto, **recalcula el
subtotal desde los ítems ignorando los totales del cliente**, bloquea con `for update` la fila única
de `config_negocio`, toma el siguiente número de la serie e inserta venta + ítems. Lo que devuelve
el RPC es la verdad del comprobante.

- Boleta **electrónica** → serie `B001`, `estado_sunat = 'pendiente'` (la envía el Agente Define, Fase 2).
- Boleta **interna** → serie `INT`, `estado_sunat = 'no_aplica'`. Suma a los ingresos.

Contadores independientes; `unique (tipo_comprobante, serie, numero)` como red de seguridad.
Régimen **Nuevo RUS**: el comprobante muestra monto único, **sin desglose de IGV** — no agregues
cálculo de impuestos.

Cualquier validación de venta nueva va en la función SQL, no solo en el formulario.

### Seguridad

RLS activo en las 14 tablas con una política única `staff_total` que exige `es_staff_activo()`
(perfil existente y `activo = true`). **Un perfil nuevo nace con `activo = false`** (migración
`0006`): el trigger `crear_perfil_para_usuario` no fija el campo, así que una cuenta recién
registrada no lee nada hasta que alguien la habilite a mano desde el panel de Supabase. Los datos de salud de las clientas son sensibles: sin sesión
no hay lectura posible. `perfiles` tiene políticas propias y un trigger que impide que un usuario se
cambie `activo` o `rol` a sí mismo — eso solo se hace desde el panel de Supabase.

La llave `service_role` **nunca** entra a este repositorio ni al bundle: solo la llave anónima
(`VITE_SUPABASE_ANON_KEY`) va en el frontend.

### Migraciones

`0001_esquema.sql` (tablas, índices, triggers `updated_at` aplicados en bucle) ·
`0002_rls.sql` (RLS en bucle sobre el array de tablas) · `0003_funciones.sql` ·
`0004_datos_iniciales.sql` (config + catálogo de 60 servicios; idempotente, se aplica también en la
nube). `seed.sql` es solo local.

El esquema ya incluye las tablas de las fases 2–4 (`citas`, `recordatorios`, `evolucion_fotos`,
`consentimientos`, `paquetes`, `paquete_consumos`, `insumos`, `movimientos_insumo`) con su RLS: al
implementar esas fases no hacen falta migraciones destructivas. Si agregas una tabla, añádela a los
dos arrays en bucle de `0001` y `0002`, o se quedará sin `updated_at` ni RLS.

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
- Layout responsive: barra lateral en escritorio, barra inferior en celular (los 5 primeros módulos).
- Recharts se carga con `lazy()` solo en `/reportes` para no engordar el bundle inicial.
- Las fechas `date` de Postgres se parsean como fecha local en `lib/formato.ts`; no uses
  `new Date("2026-09-20")` directamente o el día se corre por UTC-5.

## Estado del proyecto

Fase 1 (ventas, clientas, evoluciones, servicios, reportes) completa. Fases 2–5 pendientes y
bloqueadas por datos del negocio, no por código — ver la sección "Fases" del `README.md`.
