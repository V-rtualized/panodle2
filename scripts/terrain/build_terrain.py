"""Build the Panorama terrain heightmap used by the Trails page.

Reads Copernicus GLO-30 elevation straight from its public S3 bucket,
crops it to the area around the ski hill, adds the runs and lifts from
OpenStreetMap, and writes three files to
public/terrain/:

  panorama.bin   little-endian uint16 grid, row-major, north row first,
                 value = elevation in decimetres
  panorama.json  grid size, geographic bounds, and real-world size in metres
  panorama-trails.json
                 ski runs and lifts from OpenStreetMap (ODbL), as lines of
                 [longitude, latitude] points

Run from the repo root:

  python3 -m venv .venv-terrain
  .venv-terrain/bin/pip install rasterio numpy
  .venv-terrain/bin/python scripts/terrain/build_terrain.py
"""

import json
import math
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
from rasterio.windows import from_bounds

COPERNICUS_TILE_URL = (
    'https://copernicus-dem-30m.s3.amazonaws.com/'
    'Copernicus_DSM_COG_10_N50_00_W117_00_DEM/'
    'Copernicus_DSM_COG_10_N50_00_W117_00_DEM.tif'
)

# West, south, east, north in degrees. Covers the ski area boundary from
# OpenStreetMap (50.424..50.461 N, -116.248..-116.178 E) plus the ridges
# around it, so the hill does not sit on a cliff edge.
BOUNDS = (-116.29, 50.400, -116.14, 50.480)

OVERPASS_URL = 'https://overpass-api.de/api/interpreter'
OVERPASS_RETRY_SECONDS = (10, 20, 40, 80)

# OpenStreetMap piste:difficulty -> the game's difficulty names.
RUN_DIFFICULTY = {
    'novice': 'Green',
    'easy': 'Green',
    'intermediate': 'Blue',
    'advanced': 'Black',
    'expert': 'Double Black'
}

# Station and pylon points are not lift lines. Goods lifts, carpets and
# platters are left off the map.
SKIPPED_LIFT_KINDS = ('station', 'pylon', 'goods', 'magic_carpet', 'platter')
# The Village gondola only links the village; it is left off the map.
SKIPPED_LIFT_NAMES = ('Village',)

# Pieces whose OpenStreetMap name or difficulty is wrong, by way id.
# A person who knows the hill gave each fix.
PIECE_FIXES = {
    # The south one of the two "Sunburst" pieces is Sundog (it starts
    # higher, as Sundog does in the old run list).
    774866292: {'name': 'Sundog'},
    # The unnamed piece from Draino's bottom, past the bottom of Schober's
    # Dream, to Out Rider is the end of Draino.
    86069440: {'name': 'Draino'},
    # The "Moose Trail" piece that leaves Downhill near its bottom is part
    # of Downhill.
    1347243074: {'name': 'Downhill', 'difficulty': 'Black'},
    # Cliff Glades is Double Black, not Black.
    777349954: {'difficulty': 'Double Black'},
    777349955: {'difficulty': 'Double Black'},
}

# Pieces that are two runs, by way id. The piece is cut at point `at`
# (counted from the first point, which is its top). The part above keeps
# nothing of the original but its line and tags; it gets the id
# -<way id> and the name `upperName`. The part below keeps the way id.
PIECE_SPLITS = {
    # Horseshoe above the point where Downhill's bottom meets it is Moose
    # Trail.
    48210791: {'at': 3, 'upperName': 'Moose Trail'},
}

DECIMETRES_PER_METRE = 10
OUTPUT_DIR = Path(__file__).resolve().parents[2] / 'public' / 'terrain'
EARTH_METRES_PER_DEGREE = 111_320


def read_elevation(bounds):
    with rasterio.open(COPERNICUS_TILE_URL) as dataset:
        window = from_bounds(*bounds, dataset.transform)
        return dataset.read(1, window=window).astype(np.float64)


def size_in_metres(bounds):
    west, south, east, north = bounds
    mid_latitude = math.radians((south + north) / 2)
    width = (east - west) * EARTH_METRES_PER_DEGREE * math.cos(mid_latitude)
    depth = (north - south) * EARTH_METRES_PER_DEGREE
    return width, depth


def fetch_overpass(query):
    body = urllib.parse.urlencode({'data': query}).encode()
    request = urllib.request.Request(
        OVERPASS_URL, data=body, headers={'User-Agent': 'panodle-terrain/1.0'}
    )
    for wait in (*OVERPASS_RETRY_SECONDS, None):
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                return json.load(response)
        except (urllib.error.URLError, json.JSONDecodeError):
            if wait is None:
                raise
            time.sleep(wait)


def read_trails(bounds):
    west, south, east, north = bounds
    box = f'({south},{west},{north},{east})'
    query = (
        '[out:json][timeout:90];('
        f'way["piste:type"="downhill"]{box};'
        f'way["aerialway"]{box};'
        ');out geom;'
    )
    runs, lifts = [], []
    for way in fetch_overpass(query)['elements']:
        tags = way['tags']
        line = [[round(p['lon'], 6), round(p['lat'], 6)] for p in way['geometry']]
        if 'aerialway' in tags:
            if tags['aerialway'] in SKIPPED_LIFT_KINDS:
                continue
            if tags.get('name') in SKIPPED_LIFT_NAMES:
                continue
            lifts.append({'name': tags.get('name'), 'kind': tags['aerialway'], 'line': line})
        else:
            difficulty = RUN_DIFFICULTY.get(tags.get('piste:difficulty'))
            # Areas are outlines, not runs. Pieces with no difficulty are
            # short unnamed connectors near the base, so they are left out.
            if tags.get('area') == 'yes' or difficulty is None:
                continue
            runs.append({
                'osmId': way['id'],
                'name': tags.get('name'),
                'difficulty': difficulty,
                'terrain': terrain_from_tags(tags),
                'grooming': tags.get('piste:grooming'),
                'line': line
            })
    by_id = lambda item: item.get('osmId', 0)
    return {
        'source': 'OpenStreetMap contributors (ODbL)',
        'runs': sorted(apply_piece_fixes(runs), key=by_id),
        'lifts': sorted(lifts, key=lambda lift: lift['name'] or '')
    }


def apply_piece_fixes(runs):
    """Applies PIECE_FIXES and PIECE_SPLITS. Running it twice changes nothing."""
    fixed = []
    for piece in runs:
        piece = {**piece, **PIECE_FIXES.get(piece['osmId'], {})}
        split = PIECE_SPLITS.get(piece['osmId'])
        is_split = split and not any(other['osmId'] == -piece['osmId'] for other in runs)
        if is_split:
            cut = split['at']
            fixed.append({**piece, 'osmId': -piece['osmId'], 'name': split['upperName'],
                          'line': piece['line'][:cut + 1]})
            piece = {**piece, 'line': piece['line'][cut:]}
        fixed.append(piece)
    return fixed


def terrain_from_tags(tags):
    """The game's Terrain value when an OpenStreetMap tag says it directly.

    `backcountry` grooming is left as None: it can mean Outback or
    Ungroomed, so a person must decide.
    """
    if tags.get('gladed') == 'yes':
        return 'Glades'
    return {'classic': 'Groomed', 'mogul': 'Ungroomed'}.get(tags.get('piste:grooming'))


def main():
    elevation = read_elevation(BOUNDS)
    rows, columns = elevation.shape
    width_m, depth_m = size_in_metres(BOUNDS)

    encoded = np.round(elevation * DECIMETRES_PER_METRE).astype('<u2')
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUTPUT_DIR / 'panorama.bin').write_bytes(encoded.tobytes())

    metadata = {
        'source': 'Copernicus GLO-30 DEM (ESA, 30 m)',
        'columns': columns,
        'rows': rows,
        'unitsPerMetre': DECIMETRES_PER_METRE,
        'bounds': dict(zip(('west', 'south', 'east', 'north'), BOUNDS)),
        'widthMetres': round(width_m),
        'depthMetres': round(depth_m),
        'minElevation': round(float(elevation.min())),
        'maxElevation': round(float(elevation.max()))
    }
    (OUTPUT_DIR / 'panorama.json').write_text(json.dumps(metadata, indent=2) + '\n')
    print(json.dumps(metadata, indent=2))

    trails = read_trails(BOUNDS)
    (OUTPUT_DIR / 'panorama-trails.json').write_text(
        json.dumps(trails, separators=(',', ':')) + '\n'
    )
    print(f"{len(trails['runs'])} runs, {len(trails['lifts'])} lifts")


if __name__ == '__main__':
    main()
