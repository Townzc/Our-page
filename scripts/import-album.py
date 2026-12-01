# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow==13.0.0", "pillow-heif==1.9.0"]
# ///
"""Build a private album on this Mac from a local JSON specification.

Usage: uv run scripts/import-album.py /path/to/private-spec.json

The spec contains title, description, cover (a photo ID), and photos. Each
photo has id, path, title and group. Source paths are relative to the spec.
The resulting manifest records only display fields, never source filenames.
"""
import argparse
import hashlib
import json
import os
from io import BytesIO
from pathlib import Path
import re
import tempfile

from PIL import Image, ImageCms, ImageOps
import pillow_heif

DEFAULT_DIR = Path.home() / ".local/share/our-atlas/album"
PHOTO_ID = re.compile(r"[a-z0-9][a-z0-9-]{0,63}")


def publish(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as file:
        name = file.name
        try:
            file.write(data)
            file.flush()
            os.fsync(file.fileno())
        except BaseException:
            os.unlink(name)
            raise
    os.replace(name, path)


def encode(image, max_edge, quality):
    copy = image.copy()
    copy.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
    copy.info.clear()
    buffer = BytesIO()
    copy.save(buffer, "JPEG", quality=quality, optimize=True, progressive=True)
    return buffer.getvalue(), copy.size


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("spec", type=Path)
    parser.add_argument("--directory", type=Path, default=DEFAULT_DIR)
    args = parser.parse_args()
    spec_path = args.spec.expanduser().resolve()
    spec = json.loads(spec_path.read_text())
    folder = args.directory.expanduser()
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    pillow_heif.register_heif_opener()
    photos = []
    seen = set()
    for item in spec["photos"]:
        photo_id = item["id"]
        if not PHOTO_ID.fullmatch(photo_id) or photo_id in seen or photo_id == "cover" or photo_id.startswith("upload-"):
            raise ValueError(f"Invalid or duplicate photo id: {photo_id}")
        seen.add(photo_id)
        with Image.open(spec_path.parent / Path(item["path"]).expanduser()) as original:
            original.load()
            image = ImageOps.exif_transpose(original)
            icc = image.info.get("icc_profile")
            if icc:
                try:
                    image = ImageCms.profileToProfile(image, BytesIO(icc), ImageCms.createProfile("sRGB"), outputMode="RGB")
                except ImageCms.PyCMSError:
                    image = image.convert("RGB")
            else:
                image = image.convert("RGB")
            full, (width, height) = encode(image, 2048, 86)
            thumb, _ = encode(image, 640, 80)
        asset = hashlib.sha256(full).hexdigest()
        publish(folder / f"{asset}.jpg", full)
        publish(folder / f"{asset}-thumb.jpg", thumb)
        photos.append(dict(id=photo_id, asset=asset, title=item["title"], group=item["group"], width=width, height=height))
    if photos and spec["cover"] not in seen:
        raise ValueError("Cover must match one photo ID")
    manifest = dict(title=spec["title"], description=spec.get("description", ""), cover=spec["cover"], photos=photos)
    publish(folder / "manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2).encode())
    print(f"Imported {len(photos)} photos and thumbnails to {folder}")


if __name__ == "__main__":
    main()
