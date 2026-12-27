#!/usr/bin/env bash
# ============================================================================
# Respaldo de los datos de producción.
#
# El plan gratuito de Supabase no trae respaldos automáticos. El esquema no
# hace falta respaldarlo: vive en supabase/migrations y está en GitHub. Lo que
# esto guarda son los datos, las fotos de evolución y las firmas de los
# consentimientos, que es lo único irrecuperable.
#
#   ./respaldar.sh [carpeta-destino]
#
# Por defecto escribe en ~/Define-respaldos/<fecha>/. Los archivos llevan datos
# personales de las clientas: no los pongas dentro del repositorio.
# ============================================================================
set -euo pipefail

REF="pzztdjzfxlzftncvewnl"
DESTINO="${1:-$HOME/Define-respaldos}/$(date +%Y-%m-%d_%H%M)"

# Para probar contra la base local se pueden definir DEFINE_URL y DEFINE_LLAVE.
export DEFINE_URL="${DEFINE_URL:-https://$REF.supabase.co}"
if [ -z "${DEFINE_LLAVE:-}" ]; then
  DEFINE_LLAVE=$(npx supabase projects api-keys --project-ref "$REF" -o json 2>/dev/null \
    | python3 -c "import json,sys; ks=json.load(sys.stdin); print(next((k['api_key'] for k in ks if k['name']=='service_role'),''))") || true
fi
export DEFINE_LLAVE

if [ -z "$DEFINE_LLAVE" ]; then
  echo "No se pudo leer la llave del proyecto. ¿Sesión del CLI activa? Corre: npx supabase login"
  exit 1
fi

mkdir -p "$DESTINO"
echo "Respaldando en $DESTINO"
python3 - "$DESTINO" <<'PY'
import json, os, pathlib, sys, urllib.parse, urllib.request

URL, LLAVE = os.environ["DEFINE_URL"], os.environ["DEFINE_LLAVE"]
DESTINO = pathlib.Path(sys.argv[1])
TABLAS = """clientas servicios ventas venta_items evoluciones config_negocio perfiles
            citas recordatorios evolucion_fotos consentimientos paquetes
            paquete_consumos insumos movimientos_insumo""".split()
# Archivos: bucket, tabla que los nombra y columna con la ruta.
ARCHIVOS = [("evolucion-fotos", "evolucion_fotos", "storage_path"),
            ("consentimientos", "consentimientos", "firma_path")]
TANDA = 1000  # la API nunca entrega más filas que estas por consulta


def pedir(ruta):
    r = urllib.request.Request(URL + ruta, headers={"apikey": LLAVE, "Authorization": f"Bearer {LLAVE}"})
    with urllib.request.urlopen(r, timeout=120) as respuesta:
        return respuesta.read()


datos, total = {}, 0
for tabla in TABLAS:
    filas = []
    while True:
        # Se sigue desde el último id leído, no por posición: si alguien registra
        # o borra algo durante el respaldo, no se saltan ni se repiten filas.
        despues = f"&id=gt.{filas[-1]['id']}" if filas else ""
        tanda = json.loads(pedir(f"/rest/v1/{tabla}?select=*&order=id&limit={TANDA}{despues}"))
        filas += tanda
        if len(tanda) < TANDA:
            break
    datos[tabla] = filas
    total += len(filas)
    (DESTINO / f"{tabla}.json").write_text(json.dumps(filas, ensure_ascii=False), encoding="utf-8")
    print(f"  {tabla:<20} {len(filas):5d} filas")

fallidos = 0
for bucket, tabla, columna in ARCHIVOS:
    for fila in datos[tabla]:
        ruta = fila[columna]
        archivo = DESTINO / "archivos" / bucket / ruta
        archivo.parent.mkdir(parents=True, exist_ok=True)
        try:
            archivo.write_bytes(pedir(f"/storage/v1/object/{bucket}/{urllib.parse.quote(ruta)}"))
        except OSError as e:
            fallidos += 1
            print(f"  NO se pudo descargar {bucket}/{ruta}: {e}")
    print(f"  {bucket:<20} {len(datos[tabla]):5d} archivos")

print(f"Listo: {total} filas en total.")
if fallidos:
    sys.exit(f"ATENCIÓN: faltan {fallidos} archivo(s) en este respaldo.")
PY
