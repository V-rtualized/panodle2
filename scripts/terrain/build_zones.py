"""Zone areas for the 3D map: public/terrain/panorama-zones.bin.

Each kept grid cell (panorama-mask.bin) takes the zone of the nearest game
run, when a run is within REACH_METRES. A smoothing pass then removes small
spots and makes the borders less jagged. Cells far from every run have no
zone.

Inputs: panorama.json, panorama-mask.bin, panorama-trails.json,
api/data/osm-runs.json (zone of each run).
Output: one uint8 per grid cell, same order as panorama.bin; 0 = no zone,
n = zones[n - 1]. Adds a "zones" block to panorama.json:
  {file, zones: [{name, color, label: [longitude, latitude]}]}

Run from the repo root after build_runs.py (needs numpy and scipy):
  .venv-terrain/bin/python scripts/terrain/build_zones.py
"""

import json
from pathlib import Path

import numpy as np
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
TERRAIN_DIR = ROOT / 'public' / 'terrain'
RUNS_FILE = ROOT / 'api' / 'data' / 'osm-runs.json'

REACH_METRES = 240
# Width of the smoothing, in grid cells (one cell is about 30 m).
SMOOTHING_CELLS = 2.5
# Easy to tell apart on the green-brown ground, and not the run colours
# (green, blue, black) or the lift yellow.
ZONE_COLORS = [
    '#e6194b', '#f58231', '#911eb4', '#46f0f0', '#f032e6', '#bcf60c',
    '#fabebe', '#008080', '#e6beff', '#9a6324', '#800000', '#aaffc3',
    '#808000', '#ffd8b1'
]


def main():
    metadata = json.loads((TERRAIN_DIR / 'panorama.json').read_text())
    rows, columns = metadata['rows'], metadata['columns']
    bounds = metadata['bounds']
    mask = np.frombuffer((TERRAIN_DIR / 'panorama-mask.bin').read_bytes(), np.uint8)
    mask = mask.reshape(rows, columns).astype(bool)
    cell_metres = metadata['widthMetres'] / (columns - 1)

    runs = json.loads(RUNS_FILE.read_text())['runs']
    zone_names = sorted({run['zone'] for run in runs})
    if len(zone_names) > len(ZONE_COLORS):
        raise SystemExit(f'{len(zone_names)} zones but only {len(ZONE_COLORS)} colours')
    zone_of_piece = {
        osm_id: zone_names.index(run['zone']) + 1
        for run in runs for osm_id in run['osmIds']
    }

    def to_cell(point):
        column = (point[0] - bounds['west']) / (bounds['east'] - bounds['west']) * (columns - 1)
        row = (bounds['north'] - point[1]) / (bounds['north'] - bounds['south']) * (rows - 1)
        return row, column

    # Draw each run's line into the grid, a point every third of a cell.
    seeds = np.zeros((rows, columns), np.uint8)
    trails = json.loads((TERRAIN_DIR / 'panorama-trails.json').read_text())
    for piece in trails['runs']:
        zone = zone_of_piece.get(piece['osmId'])
        if not zone:
            continue
        cells = [to_cell(point) for point in piece['line']]
        for (row_a, column_a), (row_b, column_b) in zip(cells, cells[1:]):
            steps = max(1, int(3 * max(abs(row_b - row_a), abs(column_b - column_a))))
            for t in np.linspace(0, 1, steps + 1):
                row = int(round(row_a + (row_b - row_a) * t))
                column = int(round(column_a + (column_b - column_a) * t))
                if 0 <= row < rows and 0 <= column < columns:
                    seeds[row, column] = zone

    distance, (near_rows, near_columns) = ndimage.distance_transform_edt(
        seeds == 0, return_indices=True
    )
    nearest = seeds[near_rows, near_columns]
    nearest[(distance * cell_metres > REACH_METRES) | ~mask] = 0

    # Smoothing: each cell takes the zone (or "none") with the most weight nearby.
    weights = np.stack([
        ndimage.gaussian_filter((nearest == zone).astype(float), SMOOTHING_CELLS)
        for zone in range(len(zone_names) + 1)
    ])
    zones = weights.argmax(axis=0).astype(np.uint8)
    zones[~mask] = 0

    entries = []
    for index, name in enumerate(zone_names, start=1):
        inside = zones == index
        if not inside.any():
            raise SystemExit(f'{name}: no cells after smoothing')
        # The label goes at the cell farthest from the zone's edge.
        depth = ndimage.distance_transform_edt(np.pad(inside, 1))[1:-1, 1:-1]
        row, column = np.unravel_index(depth.argmax(), depth.shape)
        longitude = bounds['west'] + column / (columns - 1) * (bounds['east'] - bounds['west'])
        latitude = bounds['north'] - row / (rows - 1) * (bounds['north'] - bounds['south'])
        entries.append({'name': name, 'color': ZONE_COLORS[index - 1],
                        'label': [round(longitude, 6), round(latitude, 6)]})
        print(f'{name}: {int(inside.sum())} cells')

    (TERRAIN_DIR / 'panorama-zones.bin').write_bytes(zones.tobytes())
    metadata['zones'] = {'file': 'panorama-zones.bin', 'zones': entries}
    (TERRAIN_DIR / 'panorama.json').write_text(json.dumps(metadata, indent=2) + '\n')


if __name__ == '__main__':
    main()
