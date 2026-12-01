"""Back up or restore private Our Atlas data. Requires Python 3.9 or newer."""
import argparse
from contextlib import closing
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import sys
import tempfile
import zipfile

REPO = Path(__file__).resolve().parents[1]
FORMAT = "our-atlas-local/1"
DATABASE = "data/our-page.sqlite"
UPLOAD = r"upload-[a-f0-9-]{36}"
ASSET = rf"(?:[a-f0-9]{{64}}|{UPLOAD})"
TRIP = r"[A-Za-z0-9_-]{1,64}"
MEDIA_PATH = re.compile(rf"album/(?:trips/{TRIP}/)?(?:manifest\.json|uploads/{UPLOAD}\.json|{ASSET}(?:-thumb)?\.jpg)")
PHOTO_KEYS = ("id", "title", "group", "width", "height", "asset")


def private_target(raw):
    target = Path(raw).expanduser().absolute()
    if target.resolve().is_relative_to(REPO):
        raise ValueError("Keep private backups and restores outside the project repository.")
    if os.path.lexists(target):
        raise ValueError("Target already exists. Choose a new path.")
    return target


def regular(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError("Album contains an invalid or missing asset.")
    return path


def photo_metadata(record):
    clean = {k: record[k] for k in PHOTO_KEYS}
    if not isinstance(clean["asset"], str) or not re.fullmatch(ASSET, clean["asset"]):
        raise ValueError("Album contains an invalid asset reference.")
    return clean


def write_album(archive, folder, prefix):
    """Only export metadata used by the app and the images it references."""
    if folder.is_symlink():
        raise ValueError("Album directories must not be links.")
    counts = 0
    assets = set()
    manifest_path = folder / "manifest.json"
    if manifest_path.exists():
        source = json.loads(regular(manifest_path).read_text())
        manifest = {k: source[k] for k in ("title", "description", "cover")}
        manifest["photos"] = [photo_metadata(p) for p in source["photos"]]
        archive.writestr(prefix+"manifest.json", json.dumps(manifest, ensure_ascii=False))
        assets.update(p["asset"] for p in manifest["photos"])
        counts += 1
    uploads = folder / "uploads"
    if uploads.is_symlink():
        raise ValueError("Upload directory must not be a link.")
    for path in sorted(uploads.glob("upload-*.json")):
        if not re.fullmatch(UPLOAD+r"\.json", path.name):
            continue
        record = photo_metadata(json.loads(regular(path).read_text()))
        archive.writestr(prefix+"uploads/"+path.name, json.dumps(record, ensure_ascii=False))
        assets.add(record["asset"])
        counts += 1
    for asset in sorted(assets):
        for suffix in (".jpg", "-thumb.jpg"):
            name = asset + suffix
            archive.write(regular(folder/name), prefix+name)
    return counts


def check_database(conn):
    if conn.execute("PRAGMA quick_check").fetchone() != ("ok",):
        raise ValueError("The SQLite integrity check failed.")


def backup(output):
    target = private_target(output)
    data = Path(os.environ.get("OUR_PAGE_DATA_DIR") or "~/.local/share/our-page").expanduser()
    album = Path(os.environ.get("OUR_ATLAS_ALBUM_DIR") or "~/.local/share/our-atlas/album").expanduser()
    target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        work = Path(temp)
        packed = work / "backup.zip"
        count = 0
        with zipfile.ZipFile(packed, "x", zipfile.ZIP_STORED, allowZip64=True) as archive:
            archive.writestr("format.txt", FORMAT)
            database = data / "our-page.sqlite"
            if database.exists():
                uri = regular(database).resolve().as_uri() + "?mode=ro"
                with closing(sqlite3.connect(uri, uri=True)) as source, closing(sqlite3.connect(work/"snapshot.sqlite")) as dest:
                    source.backup(dest)
                    check_database(dest)
                archive.write(work/"snapshot.sqlite", DATABASE, compress_type=zipfile.ZIP_DEFLATED)
                count += 1
            count += write_album(archive, album, "album/")
            trips = album / "trips"
            if trips.is_symlink():
                raise ValueError("Trip directory must not be a link.")
            for folder in sorted(trips.glob("*")):
                if re.fullmatch(TRIP, folder.name) and folder.is_dir():
                    count += write_album(archive, folder, "album/trips/"+folder.name+"/")
        if not count:
            raise ValueError("No local data found.")
        packed.chmod(0o600)
        # Publish only a complete archive; an existing destination is never replaced.
        os.link(packed, target)
    print("Saved private local backup:", target)


def restore(source, output):
    target = private_target(output)
    with zipfile.ZipFile(Path(source).expanduser()) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)) or "format.txt" not in names:
            raise ValueError("Invalid backup.")
        if archive.getinfo("format.txt").file_size > 64 or archive.read("format.txt").decode() != FORMAT:
            raise ValueError("Unsupported backup format.")
        entries = [n for n in names if n != "format.txt"]
        if not entries or any(n != DATABASE and not MEDIA_PATH.fullmatch(n) for n in entries):
            raise ValueError("Unexpected backup contents.")
        target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        if sum(archive.getinfo(n).file_size for n in entries) > shutil.disk_usage(target.parent).free:
            raise ValueError("Insufficient space to restore.")
        target.mkdir(mode=0o700)
        try:
            for name in entries:
                file = target/name
                file.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
                with archive.open(name) as src, file.open("xb") as dest:
                    shutil.copyfileobj(src, dest)
            if DATABASE in entries:
                uri = (target/DATABASE).as_uri()+"?mode=ro&immutable=1"
                with closing(sqlite3.connect(uri, uri=True)) as conn:
                    check_database(conn)
            for directory in ("data","album"):
                (target/directory).mkdir(mode=0o700, exist_ok=True)
        except BaseException:
            shutil.rmtree(target)
            raise
    print("Restored private data and album into:", target)


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="operation", required=True)
    save = commands.add_parser("create")
    save.add_argument("archive", help="new output ZIP path outside the repository")
    recover = commands.add_parser("restore")
    recover.add_argument("archive", help="local backup ZIP")
    recover.add_argument("destination", help="new directory for data/ and album/")
    args = parser.parse_args()
    if args.operation == "create":
        backup(args.archive)
    else:
        restore(args.archive, args.destination)


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, ValueError, sqlite3.Error, zipfile.BadZipFile) as error:
        sys.exit(str(error))
