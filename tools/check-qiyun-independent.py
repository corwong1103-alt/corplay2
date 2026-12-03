#!/usr/bin/env python3
"""Compare elapsed-time qiyun against a source-derived three-days-per-year conversion."""

import argparse
import json
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

CASES = [
    ("before-lichun-reverse", "2024-02-04 16:26:00", "male"),
    ("before-lichun-forward", "2024-02-04 16:26:00", "female"),
    ("same-minute-before-crossing", "2024-02-04 16:27:00", "male"),
    ("same-minute-after-crossing", "2024-02-04 16:27:30", "male"),
    ("after-lichun-forward", "2024-02-04 16:28:00", "male"),
    ("after-lichun-reverse", "2024-02-04 16:28:00", "female"),
    ("year-crossing-forward", "2023-12-31 23:55:00", "female"),
    ("year-crossing-reverse", "2024-01-01 00:05:00", "male"),
    ("before-march-jie", "1995-03-06 09:15:00", "female"),
    ("after-march-jie", "1995-03-06 09:17:00", "male"),
]
JIE = set("小寒 立春 惊蛰 清明 芒种 立夏 小暑 立秋 白露 寒露 立冬 大雪".split())
LOCAL = timezone(timedelta(hours=8))


def from_parts(values):
    return datetime(*(values[key] for key in ("y", "m", "d", "h", "mi", "s")), tzinfo=LOCAL)


def civil_start(birth, anchor):
    # 三命通會「論大運」: 3 elapsed days = 1 symbolic 360-day year.
    # Render the resulting age using civil year/month plus remaining elapsed days.
    symbolic = abs(anchor - birth) * 120
    years, days = divmod(symbolic.days, 360)
    months, days = divmod(days, 30)
    civil_year, month_index = divmod(birth.year * 12 + birth.month - 1 + years * 12 + months, 12)
    month_start = birth.replace(year=civil_year, month=month_index + 1, day=1)
    return month_start + timedelta(days=birth.day - 1 + days, seconds=symbolic.seconds,
                                  microseconds=symbolic.microseconds)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("terms", type=Path)
    parser.add_argument("--node", default="node")
    args = parser.parse_args()
    terms = sorted(
        (datetime.fromisoformat(row["skyfield_utc_plus_8"]), row["term"])
        for row in json.loads(args.terms.read_text())["rows"] if row["term"] in JIE
    )
    root = Path(__file__).resolve().parents[1]
    invocation = """
import fs from 'node:fs';
import { cast } from './src/index.js';
const inputs = JSON.parse(fs.readFileSync(0, 'utf8'));
const results = inputs.map(([, solar, sex]) => {
  const result = cast({solar, sex, truesolar: false, tzOffsetMin: 480, jieqiSource: 'lunar-js'});
  return { direction: result.yun.direction, start: result.yun.start };
});
console.log(JSON.stringify(results));
"""
    engine = json.loads(subprocess.run(
        [args.node, "--input-type=module", "-e", invocation], input=json.dumps(CASES),
        text=True, cwd=root, capture_output=True, check=True,
    ).stdout)
    rows = []
    for (case_id, civil, sex), actual in zip(CASES, engine, strict=True):
        birth = datetime.fromisoformat(civil).replace(tzinfo=LOCAL)
        lichun = next(at for at, name in terms if name == "立春" and at.year == birth.year)
        solar_year = birth.year - int(birth < lichun)
        forward = ((solar_year - 1984) % 2 == 0) == (sex == "male")
        anchor, name = (min(pair for pair in terms if pair[0] > birth) if forward else
                        max(pair for pair in terms if pair[0] <= birth))
        observed_anchor = from_parts(actual["start"]["jieqi"]["at"])
        with_observed_anchor = civil_start(birth, observed_anchor)
        reference_start = civil_start(birth, anchor)
        observed_start = from_parts(actual["start"])
        rows.append({
            "id": case_id,
            "birth": birth.isoformat(),
            "sex": sex,
            "independent_direction": "forward" if forward else "backward",
            "repository_direction": actual["direction"],
            "independent_anchor": [name, anchor.isoformat()],
            "repository_anchor": [actual["start"]["jieqi"]["name"], observed_anchor.isoformat()],
            "independent_civil_start": reference_start.isoformat(),
            "independent_using_repository_anchor": with_observed_anchor.isoformat(),
            "repository_start": observed_start.isoformat(),
            "fold_only_delta_seconds": (observed_start - with_observed_anchor).total_seconds(),
            "end_to_end_delta_seconds": (observed_start - reference_start).total_seconds(),
        })
    print(json.dumps(rows, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
