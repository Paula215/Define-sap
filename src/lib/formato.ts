/** Formatos de Perú: moneda en soles y fechas dd/mm/aaaa. */

const soles = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
})

/** 490 → "S/ 490.00" */
export function money(valor: number | string | null | undefined): string {
  const n = typeof valor === 'string' ? Number(valor) : (valor ?? 0)
  return soles.format(Number.isFinite(n) ? n : 0).replace(/ /g, ' ')
}

/** "2026-09-20" → "20/09/2026" */
export function fecha(valor: string | Date | null | undefined): string {
  if (!valor) return '—'
  const d = typeof valor === 'string' ? parsearFecha(valor) : valor
  if (!d || Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

/** "2026-09-20T14:30:00Z" → "20/09/2026, 09:30 a. m." */
export function fechaHora(valor: string | Date | null | undefined): string {
  if (!valor) return '—'
  const d = typeof valor === 'string' ? parsearFecha(valor) : valor
  if (!d || Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

/**
 * Las fechas `date` de Postgres vienen como "2026-09-20" y el constructor de
 * Date las interpreta en UTC, lo que en Lima (UTC-5) las corre un día atrás.
 * Por eso las fechas sin hora se arman como fecha local.
 */
function parsearFecha(valor: string): Date {
  const soloFecha = /^\d{4}-\d{2}-\d{2}$/.exec(valor)
  if (soloFecha) {
    const [a, m, d] = valor.split('-').map(Number)
    return new Date(a, m - 1, d)
  }
  return new Date(valor)
}

/** Fecha de hoy en formato "aaaa-mm-dd" según la hora local. */
export function hoyISO(): string {
  return aISO(new Date())
}

function aISO(d: Date): string {
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mes}-${dia}`
}

/** Suma días a una fecha "aaaa-mm-dd". */
export function sumarDias(dia: string, dias: number): string {
  const d = parsearFecha(dia)
  d.setDate(d.getDate() + dias)
  return aISO(d)
}

/** Lunes de la semana a la que pertenece la fecha. */
export function lunesDe(dia: string): string {
  return sumarDias(dia, -((parsearFecha(dia).getDay() + 6) % 7))
}

/** "2026-09-20" → "domingo, 20 de septiembre" */
export function fechaLarga(dia: string): string {
  return new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(parsearFecha(dia))
}

/** "2026-09-20" → "dom" */
export function diaCorto(dia: string): string {
  return new Intl.DateTimeFormat('es-PE', { weekday: 'short' }).format(parsearFecha(dia))
}

/** "15:30:00" → "3:30 p. m." */
export function hora(valor: string): string {
  const [h, m] = valor.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`
}

/** Edad cumplida a partir de la fecha de nacimiento. */
export function edad(fechaNacimiento: string | null | undefined): number | null {
  if (!fechaNacimiento) return null
  const nac = parsearFecha(fechaNacimiento)
  if (Number.isNaN(nac.getTime())) return null
  const hoy = new Date()
  let años = hoy.getFullYear() - nac.getFullYear()
  const mes = hoy.getMonth() - nac.getMonth()
  if (mes < 0 || (mes === 0 && hoy.getDate() < nac.getDate())) años--
  return años >= 0 ? años : null
}

/** "B001" + 42 → "B001-00000042" */
export function numeroComprobante(serie: string, numero: number): string {
  return `${serie}-${String(numero).padStart(8, '0')}`
}

/** Nombre completo de una clienta, tolerante a apellidos vacíos. */
export function nombreCompleto(c: { nombre: string; apellido?: string | null }): string {
  return `${c.nombre} ${c.apellido ?? ''}`.trim()
}
