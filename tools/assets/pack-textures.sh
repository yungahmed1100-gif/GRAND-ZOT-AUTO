#!/bin/sh
# Converts the Poly Haven sources the game uses into public/assets/tex as WebP: <name>-c (colour), <name>-n (normal), <name>-r (shade, roughness, height).
set -eu
cd "$(dirname "$0")/../.."
out=public/assets/tex
mkdir -p "$out"
pack() { # source folder, game name
  src="assets-src/polyhaven/$1"
  ffmpeg -v error -y -i "$src/Diffuse.jpg" -c:v libwebp -quality 82 "$out/$2-c.webp" &
  ffmpeg -v error -y -i "$src/nor_gl.jpg" -c:v libwebp -quality 88 "$out/$2-n.webp" &
  wait
}
pack asphalt_02 asphalt
pack gravel_ground_01 gravel
pack dry_ground_rocks ground
pack brown_mud_dry soil
pack rock_face_03 rock
pack painted_plaster_wall plaster
pack concrete_block_wall block
pack clay_plaster mud
node tools/assets/pack-relief.mjs asphalt_02 asphalt gravel_ground_01 gravel dry_ground_rocks ground brown_mud_dry soil rock_face_03 rock painted_plaster_wall plaster concrete_block_wall block clay_plaster mud
du -sh "$out"
