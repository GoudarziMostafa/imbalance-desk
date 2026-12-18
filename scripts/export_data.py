"""Build dashboard/data.json from the paper's replication outputs.

Usage:
    python scripts/export_data.py PATH_TO_REPLICATION_ROOT

PATH_TO_REPLICATION_ROOT is the unpacked replication package (Zenodo DOI 10.5281/zenodo.25239779)
after `bash scripts/paper_replicate.sh` has run, or the author's working repository. The script only
reads published result tables; it computes no new statistic except the per-day averages of Section 5
(ten costliest days against the rest), which it checks against the paper.

Every value that the page prints is compared below with the figure printed in the submitted paper.
"""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path


def rows(path: Path) -> list[dict[str, str]]:
    with path.open(newline="") as handle:
        return list(csv.DictReader(handle))


def by(items: list[dict[str, str]], **match: str) -> dict[str, str]:
    found = [r for r in items if all(r[k] == v for k, v in match.items())]
    if len(found) != 1:
        raise ValueError(f"expected one row for {match}, found {len(found)}")
    return found[0]


def f(value: str) -> float:
    return float(value)


def check(label: str, value: float, printed: float, digits: int) -> None:
    """Fail unless value rounds to the figure printed in the paper."""
    if round(value, digits) != round(printed, digits):
        raise AssertionError(f"{label}: {value} does not round to the paper's {printed}")


def main(root: Path) -> None:
    paper = root / "paper"
    out = root / "outputs" / "paper"

    # Section 4 and Table 3: settled national imbalances of all Finnish balance responsible parties.
    nat = rows(paper / "tables_v07" / "v07_national_summary.csv")
    monthly = rows(paper / "tables_v07" / "v07_national_monthly.csv")
    national = {}
    for window in ("post", "prior"):
        r = by(nat, window=window)
        national[window] = {
            "days": int(r["n_days"]),
            "quarter_hours": int(r["n_qh"]),
            "repriced_qh": int(r["repriced_qh"]),
            "aggravating_share_pct": 100 * f(r["share_qh_net_aggravating"]),
            "mean_net_mwh": f(r["mean_net_mwh"]),
            "old_cost_m": f(r["old_cost"]) / 1e6,
            "saving_m": f(r["saving"]) / 1e6,
            "saving_pct": 100 * f(r["saving"]) / f(r["old_cost"]),
            "saving_ci7_m": [f(r["saving_ci7_lo"]) / 1e6, f(r["saving_ci7_hi"]) / 1e6],
            "relief_m": f(r["relief_gross"]) / 1e6,
            "higher_cost_m": f(r["lost_gross"]) / 1e6,
            "worst5_pct": f(r["worst5_red_pct"]),
            "worst10_pct": f(r["worst10_red_pct"]),
            "worst10_ci7": [f(r["worst10_red_pct_ci7_lo"]), f(r["worst10_red_pct_ci7_hi"])],
            "worst20_pct": f(r["worst20_red_pct"]),
            "p95_pct": f(r["p95_red_pct"]),
            "p95_ci7": [f(r["p95_red_pct_ci7_lo"]), f(r["p95_red_pct_ci7_hi"])],
            "p95_loo": [f(r["p95_red_loo_min"]), f(r["p95_red_loo_max"])],
            "top10_cheaper": [int(r["improve10_old_rank"]), int(r["improve10_new_rank"])],
            "top20_cheaper": [int(r["improve20_old_rank"]), int(r["improve20_new_rank"])],
            "days_cheaper": int(r["days_cheaper"]),
            "top10_share_pct": [100 * f(r["top10_share_old"]), 100 * f(r["top10_share_new"])],
            "months": [
                {
                    "month": m["month"],
                    "relief_m": f(m["relief"]) / 1e6,
                    "higher_cost_m": f(m["higher_cost_helping"]) / 1e6,
                    "saving_m": f(m["saving"]) / 1e6,
                }
                for m in monthly
                if m["window"] == window
            ],
        }
    post, prior = national["post"], national["prior"]
    for label, value, printed, digits in [
        ("national saving", post["saving_m"], 3.03, 2),
        ("national saving %", post["saving_pct"], 8.98, 2),
        ("national relief", post["relief_m"], 9.35, 2),
        ("national higher cost", post["higher_cost_m"], -6.32, 2),
        ("national old cost", post["old_cost_m"], 33.72, 2),
        ("replay saving", prior["saving_m"], 4.27, 2),
        ("replay saving %", prior["saving_pct"], 7.78, 2),
        ("replay relief", prior["relief_m"], 14.54, 2),
        ("replay higher cost", prior["higher_cost_m"], -10.27, 2),
        ("replay old cost", prior["old_cost_m"], 54.88, 2),
        ("national ci lo", post["saving_ci7_m"][0], 2.49, 2),
        ("national ci hi", post["saving_ci7_m"][1], 3.51, 2),
        ("replay ci lo", prior["saving_ci7_m"][0], 3.28, 2),
        ("replay ci hi", prior["saving_ci7_m"][1], 5.30, 2),
        ("national worst10", post["worst10_pct"], 3.49, 2),
        ("replay worst10", prior["worst10_pct"], 4.68, 2),
        ("national p95", post["p95_pct"], 4.55, 2),
        ("replay p95", prior["p95_pct"], 3.85, 2),
        ("national aggravating share", post["aggravating_share_pct"], 71.3, 1),
        ("replay aggravating share", prior["aggravating_share_pct"], 71.3, 1),
        ("national top10 share old", post["top10_share_pct"][0], 32.8, 1),
        ("national top10 share new", post["top10_share_pct"][1], 34.8, 1),
    ]:
        check(label, value, printed, digits)
    to_25_oct = by(nat, window="post")["saving_to_25oct"]
    check("saving to 25 Oct", f(to_25_oct) / 1e6, 2.56, 2)
    national["post"]["saving_to_25oct_m"] = f(to_25_oct) / 1e6

    # Section 5, Tables 4, 5 and 8: wind portfolio before reserve adjustments.
    summary = rows(paper / "tables_v06" / "v06_summary.csv")
    boot = rows(paper / "tables_v06" / "v06_bootstrap.csv")
    loo = rows(paper / "tables_v06" / "v06_loo.csv")
    wind = {}
    for window in ("post", "prior"):
        s = by(summary, window=window)

        def ci(stat: str) -> list[float]:
            b = by(boot, window=window, statistic=stat, block_days="7")
            return [f(b["ci_low"]), f(b["ci_high"])]

        def leave_one_out(stat: str) -> list[float]:
            b = by(loo, window=window, statistic=stat)
            return [f(b["loo_min"]), f(b["loo_max"])]

        wind[window] = {
            "first_day": s["first_day"],
            "last_day": s["last_day"],
            "days": int(s["n_days"]),
            "old_cost": f(s["old_cost"]),
            "new_cost": f(s["new_cost"]),
            "saving": f(s["saving"]),
            "saving_pct": f(s["saving_pct_of_old"]),
            "saving_ci7": ci("saving_eur"),
            "relief": f(s["relief"]),
            "lost": f(s["lost"]),
            "tail": {
                key: {
                    "old": f(s[f"{key}_old"]),
                    "new": f(s[f"{key}_new"]),
                    "pct": f(s[f"{key}_red_pct"]),
                    "ci7": ci(f"{key}_red_pct"),
                    "loo": leave_one_out(f"{key}_red_pct"),
                }
                for key in ("worst5", "worst10", "worst20", "p95")
            },
            "top10_cheaper": [int(s["improve10_old_rank"]), int(s["improve10_new_rank"])],
            "top20_cheaper": [int(s["improve20_old_rank"]), int(s["improve20_new_rank"])],
        }
    w, r = wind["post"], wind["prior"]
    for label, value, printed, digits in [
        ("wind saving", w["saving"], 7643, 0),
        ("wind old cost", w["old_cost"], 349578, 0),
        ("wind new cost", w["new_cost"], 341935, 0),
        ("wind saving %", w["saving_pct"], 2.19, 2),
        ("wind ci lo", w["saving_ci7"][0], -7327, 0),
        ("wind ci hi", w["saving_ci7"][1], 16952, 0),
        ("wind relief", w["relief"], 48430, 0),
        ("wind lost", w["lost"], -40786, 0),
        ("wind worst5", w["tail"]["worst5"]["pct"], 3.07, 2),
        ("wind worst10", w["tail"]["worst10"]["pct"], 4.94, 2),
        ("wind worst20", w["tail"]["worst20"]["pct"], 4.94, 2),
        ("wind p95", w["tail"]["p95"]["pct"], 18.38, 2),
        ("wind worst10 old", w["tail"]["worst10"]["old"], 18764, 0),
        ("wind worst10 new", w["tail"]["worst10"]["new"], 17837, 0),
        ("wind worst10 ci lo", w["tail"]["worst10"]["ci7"][0], 2.5, 1),
        ("wind worst10 ci hi", w["tail"]["worst10"]["ci7"][1], 10.8, 1),
        ("wind p95 loo lo", w["tail"]["p95"]["loo"][0], 2.99, 2),
        ("replay saving", r["saving"], 16043, 0),
        ("replay old cost", r["old_cost"], 641016, 0),
        ("replay saving %", r["saving_pct"], 2.50, 2),
        ("replay ci lo", r["saving_ci7"][0], -9141, 0),
        ("replay ci hi", r["saving_ci7"][1], 44444, 0),
        ("replay relief", r["relief"], 92412, 0),
        ("replay lost", r["lost"], -76369, 0),
        ("replay worst5", r["tail"]["worst5"]["pct"], 5.49, 2),
        ("replay worst10", r["tail"]["worst10"]["pct"], 5.30, 2),
        ("replay worst20", r["tail"]["worst20"]["pct"], 4.54, 2),
        ("replay p95", r["tail"]["p95"]["pct"], 2.04, 2),
        ("replay worst10 ci lo", r["tail"]["worst10"]["ci7"][0], 1.7, 1),
        ("replay worst10 ci hi", r["tail"]["worst10"]["ci7"][1], 8.1, 1),
        ("replay p95 loo lo", r["tail"]["p95"]["loo"][0], 0.01, 2),
        ("replay p95 loo hi", r["tail"]["p95"]["loo"][1], 2.50, 2),
    ]:
        check(label, value, printed, digits)
    assert w["top10_cheaper"] == [10, 10] and w["top20_cheaper"] == [19, 19]
    assert r["top10_cheaper"] == [8, 8] and r["top20_cheaper"] == [16, 16]

    # Costliest days (Figure 3 for June-November; the replay's ten costliest from tables_v06).
    def day_rows(path: Path, date_key: str) -> list[dict]:
        return [
            {
                "day": d[date_key],
                "old": f(d["X"]),
                "new": f(d["Z"]),
                "saving": f(d["B"]),
                "relief": f(d["relief"]),
                "lost": f(d["lost"]),
                "rank_old": int(float(d["rank_old"])),
                "rank_new": int(float(d["rank_new"])),
            }
            for d in rows(path)
        ]

    wind["post"]["days_costliest"] = day_rows(out / "wind_worst20_old_days.csv", "ts_utc")
    wind["prior"]["days_costliest"] = day_rows(paper / "tables_v06" / "v06_prior_worst10_days.csv", "Unnamed: 0")
    nov2 = by(rows(out / "wind_worst20_old_days.csv"), ts_utc="2026-11-02")
    check("2 Nov saving", f(nov2["B"]), -287, 0)
    jan12 = next(d for d in wind["prior"]["days_costliest"] if d["day"] == "2026-01-12")
    check("12 Jan saving", jan12["saving"], -445, 0)

    # Ten costliest days against the other 173 (Section 5).
    daily = rows(out / "daily_wind.csv")
    top10 = {d["day"] for d in wind["post"]["days_costliest"] if d["rank_old"] <= 10}
    top = [f(d["B"]) for d in daily if d["ts_utc"] in top10]
    rest = [f(d["B"]) for d in daily if d["ts_utc"] not in top10]
    assert len(top) == 10 and len(rest) == 173
    per_day_top, per_day_rest = sum(top) / 10, -sum(rest) / 173
    check("ten costliest per day", per_day_top, 927, 0)
    check("other days per day", per_day_rest, 9.43, 2)
    relief_top = sum(f(d["relief"]) for d in daily if d["ts_utc"] in top10)
    lost_top = sum(f(d["lost"]) for d in daily if d["ts_utc"] in top10)
    check("ten costliest relief", relief_top, 11183, 0)
    check("ten costliest lost reward", -lost_top, 1908, 0)
    wind["post"]["daily"] = [
        [d["ts_utc"], round(f(d["X"]), 2), round(f(d["B"]), 2), round(f(d["relief"]), 2), round(f(d["lost"]), 2)]
        for d in daily
    ]
    wind["post"]["ten_costliest"] = {
        "per_day_saving": per_day_top,
        "other_days": 173,
        "other_per_day_loss": per_day_rest,
        "relief": relief_top,
        "lost": lost_top,
    }

    # Section 6, Tables 7 and 8: range over all aligned reserve adjustments and sharp counts.
    bounds = rows(paper / "tables_v06" / "v06_bounds.csv")
    counts = rows(paper / "tables_v07" / "v07_rank_place_counts.csv")
    ranges = {}
    for window in ("post", "prior"):
        ranges[window] = {}
        for k in ("5", "10", "20"):
            b = by(bounds, window=window, k=k)
            ranges[window][k] = {
                "unadjusted": f(b["at_u0"]),
                "min": f(b["lower_certified"]),
                "max": f(b["upper_certified"]),
                "fewest_old": int(by(counts, window=window, k=k, rule="old")["guaranteed"]),
                "fewest_new": int(by(counts, window=window, k=k, rule="new")["guaranteed"]),
            }
    printed_ranges = {
        ("post", "5"): (2.31, 4.96, 5, 5),
        ("post", "10"): (2.32, 6.77, 9, 9),
        ("post", "20"): (3.17, 7.51, 18, 17),
        ("prior", "5"): (4.84, 9.85, 3, 3),
        ("prior", "10"): (2.87, 8.41, 6, 6),
        ("prior", "20"): (3.01, 6.59, 14, 14),
    }
    for (window, k), (lo, hi, n_old, n_new) in printed_ranges.items():
        cell = ranges[window][k]
        check(f"{window} k={k} min", cell["min"], lo, 2)
        check(f"{window} k={k} max", cell["max"], hi, 2)
        assert (cell["fewest_old"], cell["fewest_new"]) == (n_old, n_new), (window, k)

    data = {
        "paper": {
            "title": "Redistribution and downside risk under imbalance pricing reform: Evidence from Finland",
            "author": "Mostafa Goudarzi",
            "status": "Submitted to Energy Economics, December 2026",
            "replication_doi": "10.5281/zenodo.25239779",
        },
        "national": national,
        "wind": wind,
        "ranges": ranges,
    }
    target = Path(__file__).resolve().parent.parent / "dashboard" / "data.json"
    target.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {target}; all checks against the paper passed")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
