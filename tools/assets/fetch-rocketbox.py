"""Downloads selected Microsoft Rocketbox avatars and motions (MIT) into assets-src/rocketbox. Needs tree.json from the GitHub tree API."""
import json, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'assets-src' / 'rocketbox'
BASE = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/'
AVATARS = ['Male_Adult_05', 'Male_Adult_12', 'Male_Adult_15', 'Male_Adult_17', 'Male_Adult_19', 'Male_Adult_21', 'Female_Adult_06', 'Female_Adult_10',
           'Male_Adult_01', 'Male_Adult_08', 'Male_Adult_10', 'Construction_Male_01', 'Construction_Male_03', 'Delivery_Male_01', 'Gardener_Male_01',
           'Business_Female_01', 'Business_Female_04', 'Medical_Female_01', 'Medical_Female_02', 'Female_Adult_09', 'Construction_Female_01',
           'Business_Male_04', 'Business_Male_05', 'Business_Male_07', 'Medical_Male_01']
MOTIONS = ['m_idle_breathe_01', 'm_idle_neutral_01', 'm_walk_neutral', 'm_run_neutral', 'm_gestic_talk_neutral_01', 'm_sit_chair_idle_neutral_01', 'f_idle_breathe_01', 'f_walk_neutral', 'f_gestic_talk_neutral_01', 'f_cell_phone_textmessage', 'm_cell_phone_textmessage', 'f_sit_chair_breathe_01',
           *(f'{sex}_{name}' for sex in 'mf' for name in ('gestic_laugh_loud', 'gestic_shrug_01', 'gestic_talk_sad_01', 'wave_01', 'claphands_01', 'drink_drinking', 'gestic_thoughtful_01')), 'm_gestic_listen_angry_01', 'f_gestic_talk_angry_01',
           *(f'm_{name}' for name in ('walk_start', 'walk_stop', 'run_start', 'run_stop', 'run_to_walk', 'walk_to_run', 'turn_left_90', 'turn_right_90', 'turn_left_180', 'turn_right_180'))]

def wanted(entry):
    path = entry['path']
    if entry['type'] != 'blob' or not path.startswith('Assets/'): return False
    name = path.rsplit('/', 1)[-1]
    if any(f'/{a}/' in path for a in AVATARS):
        return name in {f'{a}.fbx' for a in AVATARS} or (name.endswith('.tga') and 'specular' not in name)
    return name in {f'{m}.max.fbx' for m in MOTIONS}

def fetch(entry):
    path = entry['path']
    parts = path.split('/')
    out = ROOT / ('motions' if 'Animations' in path else parts[4 if parts[2] == 'Avatars' else 3]) / parts[-1]
    if 'Animations' not in path: out = ROOT / 'avatars' / next(a for a in AVATARS if f'/{a}/' in path) / parts[-1]
    if out.exists() and out.stat().st_size == entry['size']: return 0
    data = urllib.request.urlopen(BASE + urllib.parse.quote(path), timeout=90).read()
    if len(data) != entry['size']: raise SystemExit(f'Incomplete download: {path}')
    out.parent.mkdir(parents=True, exist_ok=True); out.write_bytes(data)
    return len(data)

entries = [e for e in json.loads((ROOT / 'tree.json').read_text())['tree'] if wanted(e)]
with ThreadPoolExecutor(8) as pool: total = sum(pool.map(fetch, entries))
print(len(entries), 'files,', round(total / 1e6), 'MB downloaded')
