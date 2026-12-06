"""Max Slope of each game run, from OpenSkiMap elevation profiles.

An OpenSkiMap feature is one OpenStreetMap run line with a height every
`resolution` metres (about 25 m). Each profile point belongs to the game run
whose piece passes nearest to it (within OWNER_METRES). The slope between
two neighbouring points counts only when both belong to the same run, so a
line that crosses from one run onto another does not mix their slopes.

Max Slope is the steepest such step, in degrees: steepness over about 25 m.
"""

import json
import math

PROFILE_FILE_NAME = 'openskimap-panorama.ndjson'
OWNER_METRES = 9
METRES_PER_DEGREE = 111_320


def _local_metres(origin):
    scale = math.cos(math.radians(origin[1])) * METRES_PER_DEGREE

    def to_metres(point):
        return ((point[0] - origin[0]) * scale, (point[1] - origin[1]) * METRES_PER_DEGREE)
    return to_metres


def _distance_to_segment(point, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    length_squared = dx * dx + dy * dy or 1
    t = max(0, min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / length_squared))
    return math.hypot(point[0] - a[0] - dx * t, point[1] - a[1] - dy * t)


def _point_along(line, distance):
    walked = 0
    for a, b in zip(line, line[1:]):
        step = math.hypot(b[0] - a[0], b[1] - a[1])
        if step > 0 and walked + step >= distance:
            t = (distance - walked) / step
            return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        walked += step
    return line[-1]


def max_slopes(profile_file, runs, pieces):
    """{run id: max slope in degrees} for each run that has profile data.

    runs: game runs with 'id' and 'osmIds'. pieces: trail pieces with
    'osmId' and 'line' ([longitude, latitude] points).
    """
    run_of_piece = {osm_id: run['id'] for run in runs for osm_id in run['osmIds']}
    origin = pieces[0]['line'][0]
    to_metres = _local_metres(origin)
    segments = [
        (run_of_piece[piece['osmId']], to_metres(a), to_metres(b))
        for piece in pieces if piece['osmId'] in run_of_piece
        for a, b in zip(piece['line'], piece['line'][1:])
    ]

    def owner(point):
        best_run, best_distance = None, OWNER_METRES
        for run_id, a, b in segments:
            distance = _distance_to_segment(point, a, b)
            if distance < best_distance:
                best_run, best_distance = run_id, distance
        return best_run

    steepest = {}
    with open(profile_file) as lines:
        for raw in lines:
            feature = json.loads(raw)
            profile = feature['properties'].get('elevationProfile')
            geometry = feature['geometry']
            if ('downhill' not in feature['properties'].get('uses', [])
                    or not profile or geometry['type'] != 'LineString'):
                continue
            heights, resolution = profile['heights'], profile['resolution']
            line = [to_metres(point) for point in geometry['coordinates']]
            owners = [owner(_point_along(line, i * resolution)) for i in range(len(heights))]
            for i in range(len(heights) - 1):
                run_id = owners[i]
                if run_id is None or owners[i + 1] != run_id:
                    continue
                degrees = math.degrees(math.atan(abs(heights[i + 1] - heights[i]) / resolution))
                steepest[run_id] = max(steepest.get(run_id, 0), degrees)
    return {run_id: round(degrees) for run_id, degrees in steepest.items()}
