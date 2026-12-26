#!/usr/bin/env python3
"""Manually update pre-saved CanBase year files.
Usage: python3 update_canbase.py
Downloads CanBase 2025+2026 year PGNs into this folder.
Then push canbase-2025.pgn / canbase-2026.pgn to GitHub.
Add new years to YEARS when they appear."""
import urllib.request, os
YEARS = [2020, 2021, 2022, 2023, 2024, 2025, 2026]
here = os.path.dirname(os.path.abspath(__file__))
for y in YEARS:
    url = f"https://canbase.fqechecs.qc.ca/cbv/20202029/{y}.pgn"
    print("fetch", url)
    data = urllib.request.urlopen(url, timeout=120).read()
    open(os.path.join(here, f"canbase-{y}.pgn"), "wb").write(data)
    print(y, len(data), "bytes")
