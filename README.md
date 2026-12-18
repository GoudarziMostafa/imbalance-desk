# Imbalance Desk

[Open the live dashboard](https://goudarzimostafa.github.io/imbalance-desk/)

Finland's June 2026 imbalance price change, repriced quarter-hour by quarter-hour: who pays less, who pays more, and what it means for a wind book's worst days. Built on the working paper *Redistribution and downside risk under imbalance pricing reform: Evidence from Finland* (Mostafa Goudarzi, under review).

On 1 June 2026 Finland replaced the more extreme of two reserve energy prices with their volume-weighted mean. Holding positions and reserve activations fixed, the paper reprices every quarter-hour under both rules. It shows:

- **Where the money moved.** Across all Finnish balance responsible parties from June to November 2026, positions that aggravated the system imbalance cost €9.35 million less and positions that helped it cost €6.32 million more, a net fall of €3.03 million (8.98%). Monthly values for both periods.
- **A 100 MW wind book.** Its ten costliest days became cheaper by €927 per day on average, while the other 173 days became more expensive by €9.43 per day.
- **Reserve deliveries.** The mean cost of the ten costliest days falls by between 2.32% and 6.77% after the reform and by between 2.87% and 8.41% in the replay, under every aligned adjustment within the activation proxy.
- **Replay check.** Which findings recur when the new formula is replayed on December 2025 to May 2026, and which differ.

The dashboard shows published results only. Every value comes from the paper's replication package ([DOI 10.5281/zenodo.25239779](https://doi.org/10.5281/zenodo.25239779)).

## Run it locally

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory dashboard
```

Open [localhost:8765](http://127.0.0.1:8765/). The page uses `dashboard/data.json` and needs no JavaScript packages or network services.

## Rebuild the data

Unpack the replication package, run `bash scripts/paper_replicate.sh` in it, then from this repository:

```sh
python3 scripts/export_data.py PATH_TO_REPLICATION_PACKAGE
```

The exporter reads the published result tables, writes `dashboard/data.json`, and stops if any value does not round to the figure printed in the paper.

## Data

Fingrid Open Data (Source Fingrid / data.fingrid.fi, license CC 4.0 BY) and eSett Open Data (CC0 1.0). Fingrid and eSett provide their data as is.
