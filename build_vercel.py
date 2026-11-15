"""Publish the existing /static URLs through Vercel's public asset directory."""
from pathlib import Path
import shutil


def prepare_assets(root=None):
    root = Path(root) if root is not None else Path(__file__).parent
    destination = root / 'public' / 'static'
    if destination.exists():
        shutil.rmtree(destination)
    shutil.copytree(root / 'static', destination)
    return destination


if __name__ == '__main__':
    target = prepare_assets()
    print(f'Prepared static assets in {target.relative_to(Path(__file__).parent)}')
