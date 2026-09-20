import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Encabezado } from '@/componentes/Layout'
import { Boton } from '@/componentes/Boton'
import { CampoTexto } from '@/componentes/Campos'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'
import { supabase } from '@/lib/supabase'
import { mensajeError } from '@/lib/errores'
import { useAuth } from '@/auth/contexto'
import { numeroComprobante } from '@/lib/formato'
import { obtenerConfigNegocio, type ConfigNegocio } from '@/modulos/ventas/api'

export function PaginaConfiguracion() {
  const { perfil } = useAuth()

  const { data: config, isPending } = useQuery({
    queryKey: ['config-negocio'],
    queryFn: obtenerConfigNegocio,
  })

  if (isPending || !config) return <Cargando />

  return (
    <>
      <Encabezado
        titulo="Configuración"
        descripcion="Datos del negocio y numeración de comprobantes"
      />

      <div className="max-w-2xl space-y-5">
        <FormNegocio config={config} />

        <section className="rounded-xl border border-gris bg-white p-5">
          <h2 className="mb-3 font-display text-lg text-morado">Numeración actual</h2>
          <p className="mb-3 text-xs text-plomo/60">
            Los correlativos los lleva la base de datos automáticamente al emitir cada comprobante.
          </p>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-plomo/60">Última boleta electrónica</dt>
              <dd className="font-mono">
                {config.correlativo_electronica > 0
                  ? numeroComprobante(config.serie_boleta, config.correlativo_electronica)
                  : 'Ninguna emitida'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-plomo/60">Última boleta interna</dt>
              <dd className="font-mono">
                {config.correlativo_interna > 0
                  ? numeroComprobante(config.serie_interna, config.correlativo_interna)
                  : 'Ninguna emitida'}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-gris bg-white p-5">
          <h2 className="mb-3 font-display text-lg text-morado">Sesión</h2>
          <p className="text-sm">
            Usuario: <strong>{perfil?.nombre ?? '—'}</strong>
          </p>
          <p className="mt-1 text-xs text-plomo/60">
            Para crear o desactivar usuarios se usa el panel de Supabase del proyecto.
          </p>
        </section>
      </div>
    </>
  )
}

/** Se monta con la configuración ya cargada: su estado inicial sale de las props. */
function FormNegocio({ config }: { config: ConfigNegocio }) {
  const qc = useQueryClient()
  const [guardado, setGuardado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [f, setF] = useState({
    razon_social: config.razon_social,
    ruc: config.ruc,
    direccion: config.direccion,
    serie_boleta: config.serie_boleta,
    serie_interna: config.serie_interna,
  })

  const guardar = useMutation({
    mutationFn: async () => {
      const { error: err } = await supabase
        .from('config_negocio')
        .update({
          razon_social: f.razon_social.trim(),
          ruc: f.ruc.trim(),
          direccion: f.direccion.trim(),
          serie_boleta: f.serie_boleta.trim().toUpperCase(),
          serie_interna: f.serie_interna.trim().toUpperCase(),
        })
        .eq('id', config.id)
      if (err) throw err
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['config-negocio'] })
      setGuardado(true)
      setError(null)
      window.setTimeout(() => setGuardado(false), 3000)
    },
    onError: (e) => setError(mensajeError(e)),
  })

  const rucIncompleto = f.ruc.trim().length !== 11

  return (
    <div className="space-y-5">
      {error && <Aviso tono="error">{error}</Aviso>}
      {guardado && <Aviso tono="exito">Configuración guardada.</Aviso>}

      {rucIncompleto && (
        <Aviso tono="alerta" titulo="Falta el RUC del negocio">
          Las boletas electrónicas no se pueden enviar a SUNAT sin el RUC (11 dígitos). Complétalo
          antes de emitir en producción.
        </Aviso>
      )}

      <form
        className="space-y-4 rounded-xl border border-gris bg-white p-5"
        onSubmit={(e) => {
          e.preventDefault()
          guardar.mutate()
        }}
      >
        <h2 className="font-display text-lg text-morado">Datos del negocio</h2>

        <CampoTexto
          etiqueta="Razón social"
          value={f.razon_social}
          onChange={(e) => setF({ ...f, razon_social: e.target.value })}
          placeholder="Tal como figura en la ficha RUC"
        />
        <CampoTexto
          etiqueta="RUC"
          inputMode="numeric"
          maxLength={11}
          value={f.ruc}
          onChange={(e) => setF({ ...f, ruc: e.target.value.replace(/\D/g, '') })}
          ayuda="11 dígitos. Aparece en el comprobante impreso."
        />
        <CampoTexto
          etiqueta="Dirección"
          value={f.direccion}
          onChange={(e) => setF({ ...f, direccion: e.target.value })}
        />

        <h2 className="pt-2 font-display text-lg text-morado">Comprobantes</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            etiqueta="Serie boleta electrónica"
            value={f.serie_boleta}
            onChange={(e) => setF({ ...f, serie_boleta: e.target.value })}
            ayuda="Debe coincidir con la serie declarada en SUNAT."
          />
          <CampoTexto
            etiqueta="Serie boleta interna"
            value={f.serie_interna}
            onChange={(e) => setF({ ...f, serie_interna: e.target.value })}
            ayuda="Numeración propia, no se envía a SUNAT."
          />
        </div>

        <div className="flex justify-end pt-2">
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar cambios
          </Boton>
        </div>
      </form>
    </div>
  )
}
