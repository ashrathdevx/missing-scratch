"""Build the playground and install the byte-identical frozen V4 assets."""

import json
from pathlib import Path
import shutil

from PIL import Image

from .build import main as build
from .verify_release import verify


def equipment_pixels(image):
    # Compare the equipment silhouettes in the base panel. Font rasterization
    # can vary across platforms even though the equipment is in the same place.
    colors = {(117, 208, 255), (221, 245, 139), (113, 234, 236), (246, 168, 96)}
    pixels = image.crop((0, 67, 680, 214)).get_flattened_data()
    return {index: pixel for index, pixel in enumerate(pixels) if pixel in colors}


def bind_featured_previews(dist, frozen):
    cases = json.loads((frozen / "cases.json").read_text())["cases"]
    for case in cases:
        preview = dist / f'featured-{case["id"]}.json'
        if not preview.exists():
            continue
        geometry = json.loads(preview.read_text())
        if geometry["image_sha256"] == case["image_sha256"]:
            continue
        with Image.open(dist / case["image"]) as generated, Image.open(frozen / case["image"]) as reference:
            if equipment_pixels(generated) != equipment_pixels(reference):
                raise ValueError(f'Featured geometry differs from the frozen image: {case["id"]}')
        geometry["image_sha256"] = case["image_sha256"]
        preview.write_text(json.dumps(geometry, sort_keys=True) + '\n')


def main():
    frozen = Path("datasets/v4")
    verify(frozen, Path("site/reproduction.json"))
    build()
    dist = Path("dist")
    bind_featured_previews(dist, frozen)
    shutil.copytree(frozen, dist, dirs_exist_ok=True)


if __name__ == "__main__":
    main()
