#!/usr/bin/env bash
set -eu
# From the project root. Originals are retained only in .work.
mkdir -p .work/raw
cd .work/raw
get_asset() {
  if [ ! -s "$1" ]; then
    curl -fLsS --retry 3 "$2" -o "$1.partial" && mv "$1.partial" "$1"
  fi
}
base='https://assets.science.nasa.gov/content/dam/science'
get_asset igoal-git.glb "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/International%20Space%20Station%20(ISS)%20(D)%20(IGOAL)/International%20Space%20Station%20(ISS).glb"
get_asset emu.glb 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Extravehicular%20Mobility%20Unit/Extravehicular%20Mobility%20Unit.glb'
get_asset glove.glb 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Astronaut%20Glove/Astronaut%20Glove.glb'
get_asset day.jpg "$base/esd/eo/images/bmng/bmng-topography/august/world.topo.200408.3x21600x10800.jpg" &
get_asset night.jpg "$base/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_3km_gray.jpg" &
get_asset plain.jpg "$base/esd/eo/images/bmng/bmng-base/august/world.200408.3x21600x10800.jpg" &
get_asset sky.exr "$base/cds/svs/a000000/a004800/a004851/starmap_2020_8k.exr" &
get_asset hygdata_v41.csv 'https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv' &
wait
ls -lh *.jpg *.exr
get_asset moon.jpg "$base/cds/svs/a000000/a004700/a004720/lroc_color_2k.jpg"
geo='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson'
get_asset countries.json "$geo/ne_50m_admin_0_countries.geojson"
get_asset oceans.json "$geo/ne_50m_geography_marine_polys.geojson"
get_asset cities.json "$geo/ne_10m_populated_places_simple.geojson"
