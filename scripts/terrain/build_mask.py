"""Cut the terrain down to the ski mountain: public/terrain/panorama-mask.bin.

The mountain is every grid cell whose steepest way UP ends at one of the
peaks the ski runs and lifts climb toward. Neighbouring mountains climb to
other peaks, so the edge between them falls on the valley bottoms (the lines
of local minimums). Cells below VALLEY_FLOOR_METRES are also cut off.

Inputs (from build_terrain.py): panorama.json, panorama.bin,
panorama-trails.json. Output: one uint8 per grid cell, same order as
panorama.bin, 1 = keep, 0 = cut. Also records the kept elevation range in
panorama.json.

Run from the repo root (needs numpy and scipy):
  .venv-terrain/bin/python scripts/terrain/build_mask.py
"""

import json
from pathlib import Path

import numpy as np
from scipy import ndimage

TERRAIN_DIR = Path(__file__).resolve().parents[2] / 'public' / 'terrain'

# Smoothing before finding peaks, in grid cells (one cell is about 30 m).
# Without it, every small bump becomes its own peak.
SMOOTHING_CELLS = 3
# Just under the lowest run or lift point (the Village gondola bottom, 1144 m),
# so nothing on the trail map is cut.
VALLEY_FLOOR_METRES = 1140

NEIGHBOURS = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def read_grid(metadata):
    raw = np.frombuffer((TERRAIN_DIR / 'panorama.bin').read_bytes(), '<u2')
    return raw.reshape(metadata['rows'], metadata['columns']) / metadata['unitsPerMetre']


def steepest_ascent(heights):
    """Index into NEIGHBOURS of each cell's steepest uphill neighbour, -1 at peaks."""
    rows, columns = heights.shape
    padded = np.pad(heights, 1, constant_values=-np.inf)
    best_slope = np.zeros_like(heights)
    direction = np.full(heights.shape, -1)
    for index, (dr, dc) in enumerate(NEIGHBOURS):
        neighbour = padded[1 + dr:1 + dr + rows, 1 + dc:1 + dc + columns]
        slope = (neighbour - heights) / np.hypot(dr, dc)
        steeper = slope > best_slope
        best_slope = np.where(steeper, slope, best_slope)
        direction = np.where(steeper, index, direction)
    return direction


def peak_of_each_cell(heights):
    """Flat index of the peak each cell climbs to."""
    rows, columns = heights.shape
    direction = steepest_ascent(heights)
    peak = np.empty(heights.size, dtype=np.int64)
    # Highest first, so a cell's uphill neighbour is always resolved before it.
    for flat in np.argsort(-heights, axis=None):
        row, column = divmod(int(flat), columns)
        step = direction[row, column]
        if step < 0:
            peak[flat] = flat
        else:
            dr, dc = NEIGHBOURS[step]
            peak[flat] = peak[(row + dr) * columns + column + dc]
    return peak.reshape(rows, columns)


def grid_cell(metadata, longitude, latitude):
    bounds = metadata['bounds']
    row = (bounds['north'] - latitude) / (bounds['north'] - bounds['south']) * (metadata['rows'] - 1)
    column = (longitude - bounds['west']) / (bounds['east'] - bounds['west']) * (metadata['columns'] - 1)
    return int(round(row)), int(round(column))


def trail_cells(metadata, trails):
    lines = [item['line'] for item in trails['runs'] + trails['lifts']]
    return [grid_cell(metadata, *point) for line in lines for point in line]


def mountain_mask(metadata, elevation, trails):
    peaks = peak_of_each_cell(ndimage.gaussian_filter(elevation, SMOOTHING_CELLS))
    cells = trail_cells(metadata, trails)
    ski_peaks = {peaks[cell] for cell in cells}
    mask = np.isin(peaks, list(ski_peaks)) & (elevation >= VALLEY_FLOOR_METRES)

    # Keep only the largest connected piece, so no islands float free.
    labels, count = ndimage.label(mask)
    sizes = ndimage.sum(mask, labels, range(1, count + 1))
    mask = labels == 1 + int(np.argmax(sizes))

    cut_cells = sum(not mask[cell] for cell in cells)
    return mask, len(ski_peaks), cut_cells


def main():
    metadata = json.loads((TERRAIN_DIR / 'panorama.json').read_text())
    trails = json.loads((TERRAIN_DIR / 'panorama-trails.json').read_text())
    elevation = read_grid(metadata)

    mask, peak_count, cut_cells = mountain_mask(metadata, elevation, trails)
    if cut_cells:
        raise SystemExit(f'{cut_cells} run or lift points fall outside the mountain')

    (TERRAIN_DIR / 'panorama-mask.bin').write_bytes(mask.astype(np.uint8).tobytes())
    kept = elevation[mask]
    metadata['mask'] = {
        'file': 'panorama-mask.bin',
        'peaks': peak_count,
        'valleyFloorMetres': VALLEY_FLOOR_METRES,
        'minElevation': round(float(kept.min())),
        'maxElevation': round(float(kept.max()))
    }
    (TERRAIN_DIR / 'panorama.json').write_text(json.dumps(metadata, indent=2) + '\n')
    print(f'kept {mask.sum()} of {mask.size} cells, {peak_count} peaks, '
          f"{metadata['mask']['minElevation']}..{metadata['mask']['maxElevation']} m")


if __name__ == '__main__':
    main()
