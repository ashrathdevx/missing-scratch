"""Build the playground and install the byte-identical frozen V4 assets."""

from pathlib import Path
import shutil

from .build import main as build
from .verify_release import verify


def main():
    frozen = Path("datasets/v4")
    verify(frozen, Path("site/reproduction.json"))
    build()
    shutil.copytree(frozen, "dist", dirs_exist_ok=True)


if __name__ == "__main__":
    main()
