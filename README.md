# Define — Sistema de gestión y ventas

Sistema web para **Define — Belleza Integral** (San Borja, Lima): punto de venta con boletas
electrónicas y internas, fichas de clientas con historial clínico, y reportes de ingresos.

Estado actual: **Fase 1 — Núcleo en la nube** (ver [Fases](#fases)).

---

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS 4 |
| Datos / Auth | Supabase (PostgreSQL + Auth + RLS) |
| Estado servidor | TanStack Query |
| Gráficos | Recharts |

Toda la interfaz está en **español (Perú)**: moneda `S/`, fechas `dd/mm/aaaa`.
Régimen tributario **Nuevo RUS**: los comprobantes muestran monto único, **sin desglose de IGV**.

---

## Requisitos

- Node.js 20 o superior
- Docker (solo para levantar Supabase en local)

## Puesta en marcha (desarrollo)

```bash
npm install
npx supabase start        # levanta Postgres, Auth y Studio en Docker
npm run dev               # http://localhost:5173
```

`supabase start` aplica las migraciones y los datos de prueba automáticamente.
Las variables de entorno locales ya están en `.env.local` (las llaves públicas que genera el CLI
de Supabase son idénticas en todas las instalaciones y no son secretas).

**Usuarios de prueba** (solo en local):

| Correo | Contraseña |
|---|---|
| `recepcion@define.pe` | `define123` |
| `duena@define.pe` | `define123` |

Paneles útiles en local: Supabase Studio en http://127.0.0.1:54323.

### Comandos

```bash
npm run dev                 # servidor de desarrollo
npm run build               # verificación de tipos + build de producción
npx supabase db reset       # recrea la base local desde las migraciones + seed
npx supabase gen types typescript --local > src/tipos/database.ts   # regenerar tipos
```

Después de cambiar el esquema hay que **regenerar los tipos**, o el build fallará.

---

## Estructura

```
supabase/
  migrations/
    0001_esquema.sql          tablas, índices, triggers
    0002_rls.sql              Row Level Security en todas las tablas
    0003_funciones.sql        registrar_venta() — emisión atómica de comprobantes
    0004_datos_iniciales.sql  configuración del negocio + catálogo de 60 servicios
  seed.sql                    datos de prueba (SOLO local)
src/
  lib/          cliente de Supabase, formatos de Perú, traducción de errores
  auth/         sesión, ruta protegida, pantalla de ingreso
  componentes/  layout y piezas de UI compartidas
  modulos/      ventas · clientas · servicios · reportes · configuracion
  tipos/        database.ts (generado desde el esquema)
```

### Cómo se emite un comprobante

El correlativo **no** se calcula en el navegador. `registrar_venta(p_venta, p_items)` corre en
Postgres y en una sola transacción: bloquea la fila de `config_negocio`, toma el siguiente número
de la serie que corresponda, **recalcula los montos desde los ítems** (no confía en los totales que
manda el cliente), e inserta la venta con sus ítems.

- Boleta **electrónica** → serie `B001`, `estado_sunat = 'pendiente'`.
- Boleta **interna** → serie `INT`, `estado_sunat = 'no_aplica'`. Suma a los ingresos, se puede
  filtrar aparte en reportes.

Los dos contadores son independientes, y un `unique (tipo_comprobante, serie, numero)` impide
duplicados aunque dos cajas emitan al mismo tiempo.

### Seguridad

- **RLS activo en las 14 tablas.** Solo un usuario autenticado con perfil activo lee o escribe.
  Los datos de salud de las clientas son sensibles: sin sesión no hay lectura posible.
- El frontend usa **únicamente la llave anónima**. La `service_role` vive solo en el Agente Define
  (Fase 2) y en las Edge Functions (Fase 3) — nunca en este repositorio ni en el bundle.
- Un usuario no puede reactivarse ni cambiarse el rol a sí mismo: eso se hace desde el panel de
  Supabase.

---

## Despliegue a producción

1. Crear el proyecto en [supabase.com](https://supabase.com) — región **`sa-east-1`** o
   **`us-east-1`** (las más cercanas a Perú).
2. Enlazar y aplicar el esquema:
   ```bash
   npx supabase link --project-ref <ref-del-proyecto>
   npx supabase db push
   ```
   `db push` aplica las 4 migraciones, incluido el catálogo de servicios. `seed.sql` **no** se
   aplica en la nube.
3. Crear los 2 usuarios desde *Authentication → Users* del panel de Supabase.
4. Activar los **backups automáticos** del proyecto.
5. Desplegar el frontend (Vercel o Netlify) con:
   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   ```
   El build es una SPA: configurar la reescritura de todas las rutas a `/index.html`.
6. Entrar a **Configuración** y cargar razón social, RUC y dirección del negocio.

---

## Fases

| Fase | Alcance | Estado |
|---|---|---|
| 1 | Ventas (electrónica/interna), clientas, evoluciones, servicios, reportes | ✅ Completa |
| 2 | Agente Define: archivos planos del SFS, envío a SUNAT, lectura del CDR, Resumen Diario | Pendiente |
| 3 | Citas + Google Calendar + recordatorios por WhatsApp | Pendiente |
| 4 | Fotos antes/después, consentimientos firmados, paquetes, inventario | Pendiente |
| 5 | Pulido, pruebas, respaldos, capacitación | Pendiente |

Las tablas de las fases 2 a 4 ya existen en el esquema (con su RLS), así que ninguna requerirá
cambios destructivos.

### Datos que faltan del negocio

Estos valores son configuración, no están escritos en el código:

- **RUC**, razón social y dirección → se cargan en la pantalla de Configuración.
- Confirmación de que el **Facturador SUNAT (SFS)**, el **JDK 8** y el **certificado digital** están
  instalados en la laptop de recepción, con su versión y rutas.
- **Estructura exacta de los archivos planos del SFS** para Nuevo RUS, validada con la documentación
  vigente y con el contador (bloquea la Fase 2).
- Número dedicado para **WhatsApp API**, verificación del negocio en Meta y los textos de las 3
  plantillas de recordatorio (bloquea la Fase 3).
- **Credenciales de Google** del calendario del estudio (bloquea la Fase 3).
