#!/usr/bin/env bash
# public/seoul-gu.json (짬뽕 모드 서울 상자에 쓰는 서울 25개 구 지도)을 다시 만든다.
# (Git Bash에서 실행: bash scripts/build-seoul.sh)  원본은 전국 지도(build-map.sh)와 같은 행정동 파일.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data-raw
SRC=data-raw/HangJeongDong_ver20260701.geojson
[ -f "$SRC" ] || curl -sL -o "$SRC" \
  https://raw.githubusercontent.com/vuski/admdongkor/master/ver20260701/HangJeongDong_ver20260701.geojson

# 서울 행정동만 골라 구 라벨(id = 구 번호, name = 구 이름) 붙이기 → 구끼리 합치기
node scripts/tag-seoul.cjs "$SRC" data-raw/seoul-tagged.geojson
npx -y mapshaper@0.7.94 data-raw/seoul-tagged.geojson \
  -dissolve id copy-fields=name,sido \
  -simplify 8% weighted keep-shapes \
  -clean \
  -o public/seoul-gu.json format=geojson precision=0.0001
