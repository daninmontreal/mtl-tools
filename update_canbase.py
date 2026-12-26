#!/usr/bin/env python3
"""Manually update pre-saved CanBase games for tracked players.
Usage: python3 update_canbase.py
Downloads CanBase year PGNs (2023-current) and extracts games
for PLAYERS into canbase-games.pgn in this folder. Then push
canbase-games.pgn to GitHub."""
import urllib.request, re, datetime, os

PLAYERS = ["Wang, Ruoyu", "Wang, Louis"]
YEARS = range(2023, datetime.date.today().year + 1)
out = []
for y in YEARS:
    url = f"https://canbase.fqechecs.qc.ca/cbv/20202029/{y}.pgn"
    print("fetch", url)
    try:
        text = urllib.request.urlopen(url, timeout=60).read().decode("utf-8", "ignore")
    except Exception as e:
        print("skip", y, e); continue
    games = re.split(r"\n(?=\[Event )", text)
    for g in games:
        if any(p in g for p in PLAYERS):
            out.append(g.strip())
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "canbase-games.pgn")
open(path, "w").write("\n\n".join(out) + "\n")
print(f"{len(out)} games -> {path}")
