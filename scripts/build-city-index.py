# /// script
# requires-python = ">=3.10"
# dependencies = ["opencc-python-reimplemented==0.1.7"]
# ///
"""Build the local gazetteer. Run with uv run scripts/build-city-index.py."""
import gzip
import io
import json
from collections import defaultdict
from pathlib import Path
from urllib.request import urlretrieve
from zipfile import ZipFile

from opencc import OpenCC

cache = Path.home() / ".cache" / "our-atlas-runtime" / "geonames"
cache.mkdir(parents=True, exist_ok=True)
base = "https://download.geonames.org/export/dump/"
for filename in ("cities5000.zip", "cities500.zip", "alternateNamesV2.zip", "admin1CodesASCII.txt"):
    if not (cache / filename).exists():
        target = cache / (filename + ".part")
        urlretrieve(base + filename, target)
        target.replace(cache / filename)

cities = {}
for size in (5000, 500):
    name = f"cities{size}"
    with ZipFile(cache / (name + ".zip")) as archive:
        for line in io.TextIOWrapper(archive.open(name + ".txt"), encoding="utf-8"):
            row = line.rstrip("\n").split("\t")
            # Include smaller towns in mainland China, Hong Kong, Macau and Taiwan.
            if size == 500 and row[8] not in {"CN", "HK", "MO", "TW"}:
                continue
            if row[7] in {"PPLH", "PPLQ", "PPLW", "PPLX"}:
                continue
            cities[row[0]] = row

regions = {}
for line in (cache / "admin1CodesASCII.txt").read_text().splitlines():
    code, name, _, identifier = line.split("\t")
    regions[code] = (identifier, name)

wanted = cities.keys() | {entry[0] for entry in regions.values()}
zh = defaultdict(list)
en = defaultdict(list)
with ZipFile(cache / "alternateNamesV2.zip") as archive:
    for line in archive.open("alternateNamesV2.txt"):
        fields = line.split(b"\t")
        lang = fields[2]
        if lang not in {b"zh", b"zh-CN", b"zh-Hans", b"zh-Hant", b"zh-TW", b"en"}:
            continue
        identifier = fields[1].decode()
        if identifier not in wanted or fields[7] == b"1":
            continue
        text = fields[3].decode().strip()
        if not text:
            continue
        if lang == b"en":
            en[identifier].append(text)
        else:
            priority = (lang not in {b"zh-Hans", b"zh-CN"}, fields[4] != b"1", lang != b"zh", len(text))
            zh[identifier].append((priority, text))

simplify = OpenCC("t2s").convert

def chinese(identifier, fallback):
    if identifier in zh:
        return simplify(min(zh[identifier])[1])
    return fallback

# Standard short forms used on the map; retain all source names as search aliases.
short_names = {
    "5128581": ("纽约", "纽约市", "紐約", "New York", "NYC"),
    "1850147": ("东京", "東京都", "Tokyo"),
    "1735161": ("吉隆坡", "Kuala Lumpur", "KL"),
    "1733432": ("亚庇", "哥打基纳巴卢", "Kota Kinabalu"),
    "1880252": ("新加坡", "狮城", "Singapore"),
    "1819729": ("香港", "Hong Kong"),
    "1821274": ("澳门", "Macau", "Macao"),
}
regional_names = {key: chinese(i, name) for key, (i, name) in regions.items()}
records = []
for row in sorted(cities.values(), key=lambda r: (-int(r[14] or 0), int(r[0]))):
    identifier, native, latin = row[:3]
    # In parts of China GeoNames keeps the Chinese spelling as an untagged alias.
    han = [n for n in row[3].split(",") if n and all("\u3400" <= c <= "\u9fff" for c in n)]
    native_fallback = simplify(han[0]) if han and row[8] in {"CN", "TW", "HK", "MO", "JP"} else native
    city = chinese(identifier, native_fallback)
    short = short_names.get(identifier, ())
    aliases = set(short) | {native, latin, city} | set(en[identifier])
    for _, alias in zh[identifier]:
        aliases.update((alias, simplify(alias)))
    for alias in han:
        aliases.update((alias, simplify(alias)))
    if short:
        city = short[0]
    elif row[8] == "CN" and len(city) > 2:
        city = city.removesuffix("市")
    aliases.discard(city)
    records.append([identifier, city, regional_names.get(row[8] + "." + row[10], ""), row[8],
                    float(row[4]), float(row[5]), sorted(aliases)])

output = Path(__file__).resolve().parents[1] / "data" / "city-search.json.gz"
output.parent.mkdir(exist_ok=True)
with output.open("wb") as out:
    with gzip.GzipFile(fileobj=out, mode="wb", mtime=0) as zipped:
        zipped.write(json.dumps(records, ensure_ascii=False, separators=(",", ":")).encode())
print(f"Indexed {len(records):,} places ({output.stat().st_size:,} bytes).")
