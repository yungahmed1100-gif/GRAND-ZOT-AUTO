#!/bin/sh
# Converts the Poly Haven sources the game uses into public/assets/tex as WebP: <name>-c (colour), <name>-n (normal), <name>-r (AO, roughness, metal).
set -eu
cd "$(dirname "$0")/../.."
out=public/assets/tex
mkdir -p "$out"
pack() { # source folder, game name
  src="assets-src/polyhaven/$1"
  ffmpeg -v error -y -i "$src/Diffuse.jpg" -c:v libwebp -quality 82 "$out/$2-c.webp" &
  ffmpeg -v error -y -i "$src/nor_gl.jpg" -c:v libwebp -quality 88 "$out/$2-n.webp" &
  ffmpeg -v error -y -i "$src/arm.jpg" -c:v libwebp -quality 78 "$out/$2-r.webp" &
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
du -sh "$out"
