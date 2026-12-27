#!/usr/bin/env python3
"""Download the latest IBC How Cars Measure Up xlsm and rebuild eval-data.json."""
import io
import json
import re
import sys
import urllib.request

IBC_PAGE = "https://www.ibc.ca/insurance-basics/auto/how-cars-measure-up"
FALLBACK = "https://assets.ibc.ca/f/339220/x/719a45ef28/hcmu_e_2026.xlsm"
UA = {"User-Agent": "Mozilla/5.0 (compatible; mtl-tools data updater)"}


def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def find_xlsm_url():
    try:
        html = fetch(IBC_PAGE).decode("utf-8", "ignore")
        m = re.findall(r"https://assets\.ibc\.ca/[^\"']*hcmu_e_(\d+)\.xlsm", html)
        urls = re.findall(r"(https://assets\.ibc\.ca/[^\"']*hcmu_e_\d+\.xlsm)", html)
        if urls:
            # pick the newest edition year
            pairs = sorted(zip(m, urls))
            return pairs[-1][1]
    except Exception as e:
        print("IBC page fetch failed, using fallback:", e)
    return FALLBACK


def main():
    import openpyxl

    url = find_xlsm_url()
    print("Downloading", url)
    data = fetch(url)
    wb = openpyxl.load_workbook(io.BytesIO(data), data_only=True, read_only=True)
    ws = None
    for name in wb.sheetnames:
        if "Model Years" in name:
            ws = wb[name]
            break
    if ws is None:
        print("Model Years sheet not found:", wb.sheetnames)
        sys.exit(1)
    rows = []
    for r in ws.iter_rows(min_row=4, values_only=True):
        make, model, body, year, power = r[8], r[10], r[12], r[14], r[16]
        if not make or not model or not year:
            continue
        rows.append([
            str(make).strip(), str(model).strip(), str(body or "").strip(), int(year),
            r[0], r[2], r[4], r[6], r[18], str(power or "").strip(),
        ])
    if len(rows) < 1000:
        print("Suspiciously few rows:", len(rows))
        sys.exit(1)
    out = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
    try:
        with open("insurance/eval-data.json", encoding="utf-8") as f:
            old = f.read()
    except FileNotFoundError:
        old = ""
    if old == out:
        print("No change,", len(rows), "rows")
        return
    with open("insurance/eval-data.json", "w", encoding="utf-8") as f:
        f.write(out)
    print("Updated eval-data.json:", len(rows), "rows")


if __name__ == "__main__":
    main()
