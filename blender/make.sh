#!/bin/bash
# Runs the whole Blender pipeline and rebuilds index.html. About two hours on a desktop graphics card, nearly all of it step 4.
#   BLENDER=/path/to/blender blender/make.sh [step to start from, 0-7]
#   After changing a few rooms only, start at step 1 with their rectangle on the plan, in feet (west, north, east, south), and just those are lit again:
#   ONLY=0,14.3,24.3,66 BLENDER=... blender/make.sh 1
set -e; cd "$(dirname "$0")"; B=${BLENDER:-blender}; PY=${PYTHON:-$(dirname "$(readlink -f "$B")")/5.3/python/bin/python3.13}; from=${1:-0}
export PYTHONDONTWRITEBYTECODE=1; run() { [ "$1" -ge "$from" ] || return 0; echo "== $2"; shift 2; "$@"; }
run 0 'download scanned models and materials' node polyhaven.mjs
run 1 'read the floor plan and furniture layout' node 1_export.mjs
run 1 'furniture, plants and tools' "$B" -b --factory-startup -P 0_models.py
run 2 'surfaces' "$PY" 2_textures.py
run 3 'put the building together' "$B" -b --factory-startup -P 3_build.py
run 4 'light on walls, floors and ceilings: lamps' "$B" -b work/hometec.blend -P 4_light.py -- 3072 0 0
run 4 'light: sky and sun' "$B" -b work/hometec.blend -P 4_light.py -- 1024 0 123
run 4 'light with the tables or all furniture gone' "$B" -b work/hometec.blend -P 4_light.py -- 640 12 0123
run 4 'light for everything that moves' "$PY" 4_volume.py 384 012
# needs about 20 GB of memory: nothing else that is heavy at the same time
run 5 'clean the light' "$PY" 5_finish_light.py 012
run 6 'pack for the web' "$PY" 6_export.py
if [ "$from" -le 7 ]; then echo '== evening skies and sharper scans for the pictures'; node polyhaven.mjs sky 4k qwantani_dusk_2_puresky qwantani_night_puresky qwantani_sunset_puresky kloofendal_48d_partly_cloudy_puresky; CACHE=$PWD/cache/hi node polyhaven.mjs tex 2k $(grep -oP "(?:scan|strips)\('\w+', '\K\w+" 2_textures.py | sort -u); mkdir -p work/hi; CACHE=$PWD/cache/hi WORK=$PWD/work/hi "$PY" 2_textures.py > /dev/null; fi
# the people (src/data/people.bin) are made apart from this, with people.py, people_scene.py and people_pack.py; see people.py. Without their shapes in cache/people/look the pictures below come out with empty rooms
run 6 'half-size pictures, so the hosted page opens sooner' "$PY" small.py
run 7 'home screen pictures' "$B" -b work/hometec.blend -P home.py -- 2560 896 all
cd .. && node build.mjs
