"""Build the game's OpenStreetMap run list: api/data/osm-runs.json.

Inputs:
  public/terrain/panorama-trails.json   run pieces from OpenStreetMap
  public/terrain/panorama.{json,bin}    elevation grid
  db/data/runs.csv                      old run list, for lift and zone only
  scripts/runs/run_decisions.json       decisions a person made
  scripts/runs/data/openskimap-panorama.ndjson
                                        elevation profiles (fetch_openskimap.py)

Rules:
  - Pieces with the same name and difficulty join into one run. A name with
    pieces of different difficulties becomes one run for each difficulty,
    unless the decisions file gives that name one difficulty.
  - Difficulty, length, and elevations come from OpenStreetMap and the
    elevation grid. Max Slope (whole degrees, over about 25 m) comes from
    the OpenSkiMap profiles; a run with no profile data fails the build.
    Lift and zone come from the old list by name, or from
    the decisions file for runs the old list does not have.
  - Names in the decisions file's "excluded" list are left out of the
    game, with the reason. The game says that some runs are missing.
    They are written apart, under "nameOnlyRuns": an id and a name, every
    other value blank. Only a round 2 groups game may use them; they are
    never a daily answer, a guess, or a name the guess box fills in.
  - Terrain comes from OpenStreetMap only when every piece of the run has
    the same tag value. Every other run needs an answer in the decisions
    file. Runs with no answer are listed and the build fails.

Run from the repo root:  python3 scripts/runs/build_runs.py
Add --draft to write the file even when terrain answers are missing (for
development only; those runs get terrain null).
"""

import csv
import json
import math
import re
import sys
from array import array
from collections import defaultdict
from pathlib import Path

from max_slope import PROFILE_FILE_NAME, max_slopes

ROOT = Path(__file__).resolve().parents[2]
TRAILS_FILE = ROOT / 'public' / 'terrain' / 'panorama-trails.json'
GRID_METADATA_FILE = ROOT / 'public' / 'terrain' / 'panorama.json'
GRID_FILE = ROOT / 'public' / 'terrain' / 'panorama.bin'
OLD_RUNS_FILE = ROOT / 'db' / 'data' / 'runs.csv'
DECISIONS_FILE = Path(__file__).resolve().parent / 'run_decisions.json'
# The year each run opened (null: not known), from dated trail maps and
# Panorama news. A run known only to be on a map by a year gets that year.
YEARS_FILE = Path(__file__).resolve().parent / 'run_years.json'
OUTPUT_FILE = ROOT / 'api' / 'data' / 'osm-runs.json'
PROFILE_FILE = Path(__file__).resolve().parent / 'data' / PROFILE_FILE_NAME

TERRAIN_VALUES = ('Groomed', 'Ungroomed', 'Glades', 'Outback', 'Cat Track')
SAMPLE_SPACING_METRES = 15


class ElevationGrid:
    def __init__(self, metadata_file, grid_file):
        self.meta = json.loads(metadata_file.read_text())
        values = array('H')
        values.frombytes(grid_file.read_bytes())
        if sys.byteorder != 'little':
            values.byteswap()
        self.values = values

    def _at(self, column, row):
        columns, rows = self.meta['columns'], self.meta['rows']
        column = min(columns - 1, max(0, column))
        row = min(rows - 1, max(0, row))
        return self.values[row * columns + column] / self.meta['unitsPerMetre']

    def elevation(self, longitude, latitude):
        """Bilinear elevation in metres, with the same grid mapping as the 3D map."""
        bounds = self.meta['bounds']
        column = (longitude - bounds['west']) / (bounds['east'] - bounds['west']) * (self.meta['columns'] - 1)
        row = (bounds['north'] - latitude) / (bounds['north'] - bounds['south']) * (self.meta['rows'] - 1)
        left, top = math.floor(column), math.floor(row)
        across, down = column - left, row - top
        upper = self._at(left, top) * (1 - across) + self._at(left + 1, top) * across
        lower = self._at(left, top + 1) * (1 - across) + self._at(left + 1, top + 1) * across
        return upper * (1 - down) + lower * down

    def metres_between(self, a, b):
        mid_latitude = math.radians((a[1] + b[1]) / 2)
        east = (b[0] - a[0]) * 111_320 * math.cos(mid_latitude)
        north = (b[1] - a[1]) * 111_320
        return math.hypot(east, north)


def slug(text):
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')


def line_length(grid, line):
    return sum(grid.metres_between(a, b) for a, b in zip(line, line[1:]))


def line_elevations(grid, line):
    """Elevations sampled along the line every SAMPLE_SPACING_METRES."""
    samples = [grid.elevation(*line[0])]
    for a, b in zip(line, line[1:]):
        steps = max(1, math.ceil(grid.metres_between(a, b) / SAMPLE_SPACING_METRES))
        for step in range(1, steps + 1):
            t = step / steps
            samples.append(grid.elevation(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return samples


def group_pieces(pieces, renames, difficulty_overrides):
    groups = defaultdict(list)
    for piece in pieces:
        if not piece['name']:
            continue
        name = renames.get(piece['name'], piece['name'])
        difficulty = difficulty_overrides.get(name, piece['difficulty'])
        groups[(name, difficulty)].append(piece)
    return groups


def run_terrain(run_id, pieces, decisions):
    """(terrain, question). One of the two is None.

    A decision wins over the OpenStreetMap grooming tag: the tag is
    sometimes wrong (cat tracks tagged as groomed pistes). A decision that
    only repeats the tag is an error, so stale decisions do not pile up.
    """
    tagged = {piece['terrain'] for piece in pieces}
    from_osm = next(iter(tagged)) if len(tagged) == 1 and None not in tagged else None
    decided = decisions.get(run_id)
    if from_osm and decided == from_osm:
        raise ValueError(f'{run_id}: OpenStreetMap already gives {from_osm}; remove the decision')
    if decided and decided not in TERRAIN_VALUES:
        raise ValueError(f'{run_id}: unknown terrain {decided!r}')
    if from_osm or decided:
        return decided or from_osm, None
    grooming = sorted({piece['grooming'] or 'no tag' for piece in pieces})
    return None, ', '.join(grooming)


def build(decisions):
    grid = ElevationGrid(GRID_METADATA_FILE, GRID_FILE)
    trails = json.loads(TRAILS_FILE.read_text())
    old_runs = {row['Name'].lower(): row for row in csv.DictReader(OLD_RUNS_FILE.open())}

    groups = group_pieces(trails['runs'], decisions['renames'], decisions['difficulty'])
    excluded = decisions['excluded']
    unknown_exclusions = set(excluded) - {name for name, _ in groups}
    groups = {key: pieces for key, pieces in groups.items() if key[0] not in excluded}
    difficulties_by_name = defaultdict(set)
    for name, difficulty in groups:
        difficulties_by_name[name].add(difficulty)

    runs, questions, problems = [], [], []
    problems += [f'{name}: excluded but no run has that name' for name in sorted(unknown_exclusions)]
    for (name, difficulty), pieces in sorted(groups.items()):
        is_split = len(difficulties_by_name[name]) > 1
        run_id = slug(name) + (f'-{slug(difficulty)}' if is_split else '')

        old_name = decisions['oldDataNames'].get(name, name)
        old = old_runs.get(old_name.lower())
        place = decisions['liftAndZone'].get(name) or (
            {'lift': old['Lift'], 'zone': old['Zone']} if old else None
        )
        if place is None:
            problems.append(f'{name}: no lift and zone (not in old data or decisions)')
            continue

        terrain, question = run_terrain(run_id, pieces, decisions['terrain'])
        elevations = [e for piece in pieces for e in line_elevations(grid, piece['line'])]
        run = {
            'id': run_id,
            # A shown-name fix keeps the id from the OpenStreetMap name, so
            # daily answers and saved links to the run do not change.
            'name': decisions['displayNames'].get(name, name),
            'lift': place['lift'],
            'zone': place['zone'],
            'difficulty': difficulty,
            'terrain': terrain,
            'length': round(sum(line_length(grid, piece['line']) for piece in pieces)),
            'starting_elevation': round(max(elevations)),
            'ending_elevation': round(min(elevations)),
            'osmIds': sorted(piece['osmId'] for piece in pieces)
        }
        runs.append(run)
        if question:
            questions.append((run, question))
    slopes = max_slopes(PROFILE_FILE, runs, trails['runs'])
    years = json.loads(YEARS_FILE.read_text())
    for run in runs:
        run['max_slope'] = slopes.get(run['id'])
        run['year'] = years.get(run['id'])
    problems += [f"{run['id']}: not in run_years.json" for run in runs if run['id'] not in years]
    problems += [f"{run['id']}: no slope data" for run in runs if run['max_slope'] is None]
    unused = set(decisions['terrain']) - {run['id'] for run in runs}
    problems += [f'{run_id}: terrain decision for a run that does not exist' for run_id in sorted(unused)]
    ids = [run['id'] for run in runs]
    problems += [f'{run_id}: two runs have this id' for run_id in sorted({i for i in ids if ids.count(i) > 1})]
    return runs, questions, problems


def name_only_runs(decisions):
    """The excluded runs, with an id and a name and every other value blank."""
    return [
        {
            'id': slug(name),
            'name': name,
            'lift': None,
            'zone': None,
            'difficulty': None,
            'terrain': None,
            'length': None,
            'max_slope': None,
            'year': None,
            'osmIds': []
        }
        for name in sorted(decisions['excluded'])
    ]


def main():
    decisions = json.loads(DECISIONS_FILE.read_text())
    runs, questions, problems = build(decisions)
    for problem in problems:
        print('PROBLEM:', problem)
    if questions:
        print(f'{len(questions)} runs need a terrain decision (OpenStreetMap grooming tag shown):')
        for run, grooming in questions:
            print(f"  {run['id']}\t{run['difficulty']}\t{run['zone']}\t{run['length']} m\t[{grooming}]")
    draft = '--draft' in sys.argv
    if problems or (questions and not draft):
        sys.exit(1)
    OUTPUT_FILE.write_text(json.dumps({
        'source': 'OpenStreetMap contributors (ODbL); elevation Copernicus GLO-30',
        'runs': runs,
        'nameOnlyRuns': name_only_runs(decisions)
    }, indent=2) + '\n')
    print(f'{len(runs)} runs written to {OUTPUT_FILE.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
