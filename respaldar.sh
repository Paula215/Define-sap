#!/usr/bin/env bash
# ============================================================================
# Respaldo de los datos de producción.
#
# El plan gratuito de Supabase no trae respaldos automáticos. El esquema no
# hace falta respaldarlo: vive en supabase/migrations y está en GitHub. Lo que
# esto guarda son los datos, que es lo único irrecuperable.
#
#   ./respaldar.sh [carpeta-destino]
#
# Por defecto escribe en ~/Define-respaldos/<fecha>/. Los archivos llevan datos
# personales de las clientas: no los pongas dentro del repositorio.
# ============================================================================
set -euo pipefail

REF="pzztdjzfxlzftncvewnl"
DESTINO="${1:-$HOME/Define-respaldos}/$(date +%Y-%m-%d_%H%M)"
TABLAS=(clientas servicios ventas venta_items evoluciones config_negocio perfiles
        citas recordatorios evolucion_fotos consentimientos paquetes
        paquete_consumos insumos movimientos_insumo)

LLAVE=$(npx supabase projects api-keys --project-ref "$REF" -o json 2>/dev/null \
  | python3 -c "import json,sys; ks=json.load(sys.stdin); print(next((k['api_key'] for k in ks if k['name']=='service_role'),''))")

if [ -z "$LLAVE" ]; then
  echo "No se pudo leer la llave del proyecto. ¿Sesión del CLI activa? Corre: npx supabase login"
  exit 1
fi

mkdir -p "$DESTINO"
echo "Respaldando en $DESTINO"
total=0
for t in "${TABLAS[@]}"; do
  curl -sf -m 120 "https://$REF.supabase.co/rest/v1/$t?select=*" \
    -H "apikey: $LLAVE" -H "Authorization: Bearer $LLAVE" \
    -o "$DESTINO/$t.json"
  n=$(python3 -c "import json;print(len(json.load(open('$DESTINO/$t.json'))))")
  total=$((total + n))
  printf "  %-20s %5d filas\n" "$t" "$n"
done
echo "Listo: $total filas en total."
