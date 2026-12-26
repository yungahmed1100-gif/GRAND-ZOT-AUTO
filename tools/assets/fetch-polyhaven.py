"""Downloads the CC0 Poly Haven sources listed below into assets-src/polyhaven. Safe to rerun: finished files are skipped."""
import hashlib, json, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'assets-src' / 'polyhaven'
TEXTURES = ['asphalt_02', 'gravel_ground_01', 'rock_face_03', 'dry_ground_rocks', 'brown_mud_dry', 'painted_plaster_wall', 'concrete_block_wall', 'clay_plaster', 'plastered_wall_04', 'coast_sand_rocks_02']
MAPS = ['Diffuse', 'nor_gl', 'arm', 'Displacement']
HDRIS = ['goegap', 'qwantani_noon', 'nowhere_road']
MODELS = ['namaqualand_boulder_02', 'namaqualand_rocks_01', 'namaqualand_stones_01', 'didelta_spinosa', 'Sofa_01']

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch'}), timeout=60).read()

def jobs_for(kind, name):
    files = json.loads(get(f'https://api.polyhaven.com/files/{name}'))
    if kind == 'texture':
        for m in MAPS:
            if m in files: yield files[m]['1k']['jpg'], OUT / name / f'{m}.jpg'
            else: print('missing map', name, m)
    elif kind == 'hdri':
        yield files['hdri']['1k']['hdr'], OUT / 'hdri' / f'{name}.hdr'
    else:
        entry = files['gltf']['1k']['gltf']
        yield entry, OUT / name / f'{name}.gltf'
        for path, item in entry['include'].items(): yield item, OUT / name / path

def save(job):
    item, path = job
    if path.exists() and hashlib.md5(path.read_bytes()).hexdigest() == item['md5']: return 0
    data = get(item['url'])
    if hashlib.md5(data).hexdigest() != item['md5']: sys.exit(f'Checksum mismatch: {path}')
    path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(data)
    return len(data)

with ThreadPoolExecutor(8) as pool:
    wanted = [('texture', n) for n in TEXTURES] + [('hdri', n) for n in HDRIS] + [('model', n) for n in MODELS]
    jobs = [j for group in pool.map(lambda a: list(jobs_for(*a)), wanted) for j in group]
    print(len(jobs), 'files,', round(sum(pool.map(save, jobs)) / 1e6, 1), 'MB downloaded')
