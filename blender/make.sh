#!/bin/bash
# Runs the whole Blender pipeline and rebuilds index.html. About an hour on a desktop graphics card, nearly all of it step 4.
#   BLENDER=/path/to/blender blender/make.sh [step to start from, 0-6]
set -e; cd "$(dirname "$0")"; B=${BLENDER:-blender}; PY=${PYTHON:-$(dirname "$(readlink -f "$B")")/5.3/python/bin/python3.13}; from=${1:-0}
export PYTHONDONTWRITEBYTECODE=1; run() { [ "$1" -ge "$from" ] || return 0; echo "== $2"; shift 2; "$@"; }
run 0 'download scanned models and materials' node polyhaven.mjs
run 1 'read the floor plan and furniture layout' node 1_export.mjs
run 1 'furniture, plants and tools' "$B" -b --factory-startup -P 0_models.py
run 2 'surfaces' "$PY" 2_textures.py
run 3 'put the building together' "$B" -b --factory-startup -P 3_build.py
run 4 'light on walls, floors and ceilings: lamps' "$B" -b work/hometec.blend -P 4_light.py -- 768 0 0
run 4 'light: sky and sun' "$B" -b work/hometec.blend -P 4_light.py -- 320 0 123
run 4 'light with the tables or all furniture gone' "$B" -b work/hometec.blend -P 4_light.py -- 256 12 0123
run 4 'light for everything that moves' "$PY" 4_volume.py 384 012
run 5 'clean the light' "$PY" 5_finish_light.py 012
run 6 'pack for the web' "$PY" 6_export.py
cd .. && node build.mjs
