#!/usr/bin/env python3
"""Compare repository terms with Skyfield's independent apparent-solar-longitude solver."""

import argparse
import hashlib
import json
import sys
from datetime import datetime, timedelta, timezone
from importlib.metadata import version
from pathlib import Path

from skyfield import almanac, almanac_east_asia
from skyfield.api import load, load_file


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ephemeris", type=Path, help="Local JPL SPK ephemeris")
    parser.add_argument("years", nargs="+", type=int)
    args = parser.parse_args()

    table_path = Path(__file__).resolve().parents[1] / "data/jieqi/jieqi-1900-2100.json"
    table = json.loads(table_path.read_text(encoding="utf-8"))["years"]
    local = timezone(timedelta(hours=8))
    timescale = load.timescale(builtin=True)
    ephemeris = load_file(str(args.ephemeris))
    event = almanac_east_asia.solar_terms(ephemeris)
    rows = []
    for year in sorted(set(args.years)):
        # Local New Year's midnight is 16:00 UTC on the preceding day.
        begin, end = timescale.utc([year - 1, year], 12, 31, 16)
        times, indices = almanac.find_discrete(begin, end, event, epsilon=0.01 / 86400)
        actual = dict(table[str(year)])
        for time, index in zip(times, indices):
            name = almanac_east_asia.SOLAR_TERMS_ZHS[index]
            independent = time.utc_datetime().astimezone(local)
            engine = datetime.fromisoformat(actual[name]).replace(tzinfo=local)
            rows.append({
                "term": name,
                "skyfield_utc_plus_8": independent.isoformat(timespec="milliseconds"),
                "repository_lunar_js_utc_plus_8": engine.isoformat(),
                "repository_minus_reference_seconds": round((engine - independent).total_seconds(), 3),
            })
        if len(indices) != 24 or len(set(indices)) != 24:
            raise SystemExit(f"{year}: expected 24 distinct terms, got {len(indices)}")

    json.dump({
        "skyfield": version("skyfield"),
        "ephemeris": args.ephemeris.name,
        "ephemeris_sha256": hashlib.sha256(args.ephemeris.read_bytes()).hexdigest(),
        "reference": "apparent geocentric solar ecliptic longitude of date, 15 degree crossings",
        "time_scale": "Skyfield built-in timescale; UTC converted to fixed UTC+08:00",
        "search_tolerance_seconds": 0.01,
        "count": len(rows),
        "max_absolute_delta_seconds": max(abs(row["repository_minus_reference_seconds"]) for row in rows),
        "rows": rows,
    }, sys.stdout, ensure_ascii=False, indent=2)
    print()


if __name__ == "__main__":
    main()
