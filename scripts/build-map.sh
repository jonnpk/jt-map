#!/usr/bin/env bash
# public/korea-sigun.json 을 처음부터 다시 만든다. (Git Bash에서 실행: bash scripts/build-map.sh)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data-raw

# 1) 원본 행정동 GeoJSON 받기 (이미 있으면 건너뜀)
SRC=data-raw/HangJeongDong_ver20260701.geojson
[ -f "$SRC" ] || curl -sL -o "$SRC" \
  https://raw.githubusercontent.com/vuski/admdongkor/master/ver20260701/HangJeongDong_ver20260701.geojson

# 2) 행정동마다 합쳐질 지역(id, name, sido) 라벨 붙이기
node scripts/tag.js "$SRC" data-raw/tagged.geojson

# 3) 같은 id끼리 합치고 경계선 단순화
npx -y mapshaper@0.7.94 data-raw/tagged.geojson \
  -dissolve id copy-fields=name,sido \
  -simplify 3% weighted keep-shapes \
  -clean \
  -o public/korea-sigun.json format=geojson precision=0.0001

# 4) 결과 검사
node scripts/check.js public/korea-sigun.json
node scripts/holes.js public/korea-sigun.json
