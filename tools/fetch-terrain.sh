#!/usr/bin/env bash
set -eu
mkdir -p .work/raw/tiles
cd .work/raw/tiles
base='https://assets.science.nasa.gov/content/dam/science/esd/eo/images'
fetch_tile() {
  if [ ! -s "$1" ]; then
    curl -fLsS --retry 3 "$2" -o "$1.tmp" && mv "$1.tmp" "$1"
  fi
}
for tile in A1 B1 C1 D1 A2 B2 C2 D2; do
 fetch_tile "plain-$tile.jpg" "$base/bmng/bmng-base/august/world.200408.3x21600x21600.$tile.jpg" &
 fetch_tile "night-$tile.jpg" "$base/imagerecords/144000/144897/BlackMarble_2016_${tile}_gray.jpg" &
 wait
 ls -lh *-"$tile".jpg
done
if [ ! -f ../etopo30.tif ]; then
  etopo=https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/30s/30s_surface_elev_gtif
  curl -fLsS --retry 3 -C - "$etopo/ETOPO_2022_v1_30s_N90W180_surface.tif" -o ../etopo30.tif.part
  mv ../etopo30.tif.part ../etopo30.tif
fi
