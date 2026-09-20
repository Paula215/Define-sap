export function Cargando({
  pantallaCompleta = false,
  texto = 'Cargando…',
}: {
  pantallaCompleta?: boolean
  texto?: string
}) {
  return (
    <div
      className={
        pantallaCompleta
          ? 'flex min-h-screen items-center justify-center'
          : 'flex items-center justify-center py-12'
      }
    >
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-lila border-t-morado" />
        <p className="text-sm text-plomo/70">{texto}</p>
      </div>
    </div>
  )
}
