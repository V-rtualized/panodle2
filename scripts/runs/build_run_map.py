"""Suggest where each lift and run leads, for the run map editor.

A lift leads to the runs that start at its top. A run leads to the runs
you can turn onto along it or at its bottom, and to a lift when the run
ends at that lift's top. "Run leads to lift" is a short way to say "run
leads to every run from that lift's top"; it never means riding the lift
from its bottom. Most links come from points that OpenStreetMap lines share; lift
stations are matched by distance. A person checks every suggestion in the
editor on the Trails page (?edit=connections), so a wrong guess here is
fixed there, not in this script.

Reads public/terrain/panorama*.{json,bin} and api/data/osm-runs.json.
Writes public/terrain/run-map-suggestions.json:

  lifts        [{key, name}], lifts on the 3D map
  runs         [{key, id, name, difficulty, lift, osmIds}]
  order        keys in editing order: lifts, then runs by lift and height
  suggestions  {key: [keys it leads to]}

Run from the repo root with the venv used for build_terrain.py:

  .venv-terrain/bin/python scripts/runs/build_run_map.py
"""

import json
import math
from collections import defaultdict
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
TERRAIN = ROOT / 'public' / 'terrain'
OUTPUT = TERRAIN / 'run-map-suggestions.json'

# A piece that drops less than this keeps the direction it is drawn in
# OpenStreetMap; a steeper piece runs downhill whatever its drawn direction.
FLAT_DROP_METRES = 15
# A lift station links to run points within this distance.
STATION_METRES = 60
METRES_PER_DEGREE = 111_320


def load_elevation():
    metadata = json.loads((TERRAIN / 'panorama.json').read_text())
    columns, rows = metadata['columns'], metadata['rows']
    grid = np.fromfile(TERRAIN / 'panorama.bin', '<u2').reshape(rows, columns)
    grid = grid / metadata['unitsPerMetre']
    bounds = metadata['bounds']

    def elevation(point):
        longitude, latitude = point
        column = (longitude - bounds['west']) / (bounds['east'] - bounds['west']) * (columns - 1)
        row = (bounds['north'] - latitude) / (bounds['north'] - bounds['south']) * (rows - 1)
        left, top = int(column), int(row)
        across, down = column - left, row - top
        upper = grid[top, left] * (1 - across) + grid[top, left + 1] * across
        lower = grid[top + 1, left] * (1 - across) + grid[top + 1, left + 1] * across
        return upper * (1 - down) + lower * down

    mid_latitude = math.radians((bounds['north'] + bounds['south']) / 2)
    return elevation, math.cos(mid_latitude)


def main():
    elevation, longitude_scale = load_elevation()

    def metres_between(a, b):
        return math.hypot(
            (a[0] - b[0]) * longitude_scale * METRES_PER_DEGREE,
            (a[1] - b[1]) * METRES_PER_DEGREE
        )

    trails = json.loads((TERRAIN / 'panorama-trails.json').read_text())
    runs = json.loads((ROOT / 'api' / 'data' / 'osm-runs.json').read_text())['runs']
    run_key_of_piece = {
        osm_id: f"run:{run['id']}" for run in runs for osm_id in run['osmIds']
    }

    # Nodes are shared OpenStreetMap points; an edge goes downhill along a piece.
    # Pieces in no game run are unnamed connectors, followed through below.
    leaving = defaultdict(set)
    arriving = defaultdict(set)
    for piece in trails['runs']:
        line = [tuple(point) for point in piece['line']]
        if elevation(line[0]) - elevation(line[-1]) <= -FLAT_DROP_METRES:
            line.reverse()
        key = run_key_of_piece.get(piece['osmId'], f"connector:{piece['osmId']}")
        for start, end in zip(line, line[1:]):
            leaving[start].add(key)
            arriving[end].add(key)

    def reached_points(key):
        return [point for point, keys in arriving.items() if key in keys]

    def through_connectors(keys, seen):
        result = set()
        for key in keys:
            if key in seen:
                continue
            seen.add(key)
            if key.startswith('connector:'):
                turns = {k for point in reached_points(key) for k in leaving[point]}
                result |= through_connectors(turns - {key}, seen)
            else:
                result.add(key)
        return result

    lifts = []
    for lift in trails['lifts']:
        line = [tuple(point) for point in lift['line']]
        if elevation(line[0]) > elevation(line[-1]):
            line.reverse()
        lifts.append({'key': f"lift:{lift['name']}", 'name': lift['name'],
                      'bottom': line[0], 'top': line[-1]})

    suggestions = {}
    for lift in lifts:
        starts = {
            key
            for point, keys in leaving.items()
            if metres_between(point, lift['top']) < STATION_METRES
            for key in keys
        }
        suggestions[lift['key']] = sorted(through_connectors(starts, {lift['key']}))

    for run in runs:
        key = f"run:{run['id']}"
        points = reached_points(key)
        turns = {k for point in points for k in leaving[point]} - {key}
        ends = [point for point in points if key not in leaving[point]]
        to_lifts = {
            lift['key']
            for lift in lifts
            if any(metres_between(point, lift['top']) < STATION_METRES for point in ends)
        }
        suggestions[key] = sorted(through_connectors(turns, {key}) | to_lifts)

    lift_order = {lift['name']: i for i, lift in enumerate(lifts)}
    ordered_runs = sorted(
        runs,
        key=lambda run: (lift_order.get(run['lift'], len(lifts)), run['lift'],
                         -run['starting_elevation'], run['name'])
    )
    output = {
        'source': 'Suggested from OpenStreetMap lines (ODbL); check in the editor',
        'lifts': [{'key': lift['key'], 'name': lift['name']} for lift in lifts],
        'runs': [
            {'key': f"run:{run['id']}", 'id': run['id'], 'name': run['name'],
             'difficulty': run['difficulty'], 'lift': run['lift'], 'osmIds': run['osmIds']}
            for run in ordered_runs
        ],
        'order': [lift['key'] for lift in lifts]
        + [f"run:{run['id']}" for run in ordered_runs],
        'suggestions': suggestions
    }
    OUTPUT.write_text(json.dumps(output, indent=1) + '\n')
    empty = [key for key, keys in suggestions.items() if not keys]
    print(f"{len(lifts)} lifts, {len(runs)} runs, {len(empty)} with no suggestion: {empty}")


if __name__ == '__main__':
    main()
