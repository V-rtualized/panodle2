"""Save OpenSkiMap's run data for Panorama: scripts/runs/data/openskimap-panorama.ndjson.

OpenSkiMap (openskimap.org) adds an elevation profile to every OpenStreetMap
run: a height about every 25 m along the line. build_runs.py takes each
run's Max Slope from these profiles.

The source file has every run in the world (about 850 MB). This script
streams it once and keeps only the runs inside the map area or in the
Panorama ski area, one GeoJSON feature per line. It downloads a lot, so it
is run by hand, not by the build.

Run from the repo root:  python3 scripts/runs/fetch_openskimap.py
"""

import json
import time
import urllib.request
from pathlib import Path

SOURCE_URL = 'https://tiles.openskimap.org/geojson/runs.geojson'
OUTPUT_FILE = Path(__file__).resolve().parent / 'data' / 'openskimap-panorama.ndjson'
# West, south, east, north; the same box as scripts/terrain/build_terrain.py.
BOUNDS = (-116.29, 50.400, -116.14, 50.480)
PANORAMA_SKI_AREA_ID = '7f0f9748509826cf58fa1961ee12560933bbf7ab'


def points_of(geometry):
    """Every [longitude, latitude, ...] point of a (Multi)LineString or (Multi)Polygon."""
    def walk(value):
        if isinstance(value[0], (int, float)):
            yield value
        else:
            for item in value:
                yield from walk(item)
    return walk(geometry['coordinates'])


def is_panorama(feature):
    west, south, east, north = BOUNDS
    in_ski_area = any(
        area['properties'].get('id') == PANORAMA_SKI_AREA_ID
        for area in feature['properties'].get('skiAreas', [])
    )
    return in_ski_area or any(
        west <= point[0] <= east and south <= point[1] <= north
        for point in points_of(feature['geometry'])
    )


def main():
    request = urllib.request.Request(SOURCE_URL, headers={'User-Agent': 'panodle-terrain/1.0'})
    started = time.time()
    read = kept = 0
    temporary = OUTPUT_FILE.with_suffix('.tmp')
    with urllib.request.urlopen(request, timeout=120) as response, temporary.open('w') as output:
        for raw in response:
            line = raw.decode('utf-8').strip().rstrip(',')
            if not line.startswith('{"type":"Feature"'):
                continue
            read += 1
            # Cheap text test first; most of the world's runs fail it.
            if PANORAMA_SKI_AREA_ID not in line and '-116.' not in line:
                continue
            feature = json.loads(line)
            if is_panorama(feature):
                output.write(json.dumps(feature, separators=(',', ':')) + '\n')
                kept += 1
    temporary.replace(OUTPUT_FILE)
    print(f'{read} runs read, {kept} kept in {time.time() - started:.0f} s')


if __name__ == '__main__':
    main()
