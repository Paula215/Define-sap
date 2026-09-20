import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes, ReactNode } from 'react'

const BASE =
  'w-full rounded-lg border border-gris bg-white px-3 py-2 text-plomo placeholder:text-plomo/40 ' +
  'focus:border-morado focus:outline-none focus:ring-1 focus:ring-morado disabled:bg-hueso'

function Envoltura({
  etiqueta,
  error,
  ayuda,
  requerido,
  children,
}: {
  etiqueta?: string
  error?: string
  ayuda?: string
  requerido?: boolean
  children: ReactNode
}) {
  return (
    <label className="block">
      {etiqueta && (
        <span className="mb-1 block text-sm font-medium text-plomo">
          {etiqueta}
          {requerido && <span className="ml-0.5 text-red-600">*</span>}
        </span>
      )}
      {children}
      {ayuda && !error && <span className="mt-1 block text-xs text-plomo/60">{ayuda}</span>}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
}

type PropsTexto = InputHTMLAttributes<HTMLInputElement> & {
  etiqueta?: string
  error?: string
  ayuda?: string
}

export function CampoTexto({ etiqueta, error, ayuda, className = '', ...props }: PropsTexto) {
  return (
    <Envoltura etiqueta={etiqueta} error={error} ayuda={ayuda} requerido={props.required}>
      <input
        {...props}
        className={`${BASE} ${error ? 'border-red-400' : ''} ${className}`}
      />
    </Envoltura>
  )
}

type PropsSelect = SelectHTMLAttributes<HTMLSelectElement> & {
  etiqueta?: string
  error?: string
  ayuda?: string
}

export function CampoSelect({ etiqueta, error, ayuda, className = '', children, ...props }: PropsSelect) {
  return (
    <Envoltura etiqueta={etiqueta} error={error} ayuda={ayuda} requerido={props.required}>
      <select {...props} className={`${BASE} ${error ? 'border-red-400' : ''} ${className}`}>
        {children}
      </select>
    </Envoltura>
  )
}

type PropsArea = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  etiqueta?: string
  error?: string
  ayuda?: string
}

export function CampoArea({ etiqueta, error, ayuda, className = '', ...props }: PropsArea) {
  return (
    <Envoltura etiqueta={etiqueta} error={error} ayuda={ayuda} requerido={props.required}>
      <textarea
        rows={3}
        {...props}
        className={`${BASE} resize-y ${error ? 'border-red-400' : ''} ${className}`}
      />
    </Envoltura>
  )
}
