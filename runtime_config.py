"""Deployment paths without writing into a serverless function's code bundle."""
from pathlib import Path
from typing import Mapping


def is_vercel(environment: Mapping[str, str]) -> bool:
    return environment.get('VERCEL') == '1'


def database_path(root: Path, environment: Mapping[str, str]) -> Path:
    if environment.get('MENTORA_DATABASE'):
        return Path(environment['MENTORA_DATABASE'])
    if is_vercel(environment):
        # Writable scratch space only. This is NOT persistent database storage.
        return Path('/tmp') / 'mentora' / 'mentora.sqlite3'
    return root / 'instance' / 'mentora.sqlite3'
