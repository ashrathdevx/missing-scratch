"""Run three systems in both conditions with one checkpoint per model and mode."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from fcntl import LOCK_EX, LOCK_NB, flock
import hashlib
import json
import math
import os
from pathlib import Path
from time import sleep
from urllib.error import HTTPError, URLError

from .evaluate import HAIKU_SETTINGS, PROVIDER_KEYS, input_hashes, input_hashes_match, request_model
from .publish_reports import report


def read_checkpoint(path, identity, cases):
    if not path.exists():
        return None, []
    meta, *rows = map(json.loads, path.read_text().splitlines())
    if (any(meta.get(key) != value for key, value in identity.items())
            or len(rows) > len(cases)
            or any(row.get('id') != case['id'] or not isinstance(row.get('response'), str)
                   or 'error' in row or not input_hashes_match(case, identity['mode'], row)
                   for row, case in zip(rows, cases))):
        raise ValueError(f'{path}: invalid successful prefix for this dataset, model, or mode')
    return meta, rows


def failure_code(error):
    """Use the machine code and leave provider payloads out of local status output."""
    try:
        problem = json.load(error).get('error', {})
        code = problem.get('code')
        if isinstance(code, str) and code.replace('_', '').isalnum() and len(code) < 80:
            return code
    except (ValueError, AttributeError, OSError):
        pass
    return None


def send(provider, model, case, folder, mode, *, on_retry=None):
    for attempt in range(3):
        try:
            return request_model(provider, model, case, folder, mode)
        except HTTPError as error:
            code = failure_code(error)
            error.close()
            if error.code not in {429, 500, 502, 503, 504} or code in {'credit_balance_exhausted', 'insufficient_quota'} or attempt == 2:
                raise RuntimeError(f'HTTP {error.code}' + (f' ({code})' if code else '')) from None
            try:
                delay = float(error.headers.get('Retry-After', '65' if error.code == 429 else str(10 * (attempt + 1))))
            except ValueError:
                delay = 65
            if not 0 <= delay <= 120:
                raise RuntimeError(f'HTTP {error.code} (provider requests a longer cooldown)') from None
            interval = max(25, delay + 1)
            if on_retry:
                on_retry(attempt + 1, f'HTTP {error.code}', interval)
            sleep(interval)
        except (URLError, TimeoutError, ConnectionError, KeyError, IndexError) as error:
            if attempt == 2:
                raise RuntimeError(type(error).__name__) from None
            interval = 10 * (attempt + 1)
            if on_retry:
                on_retry(attempt + 1, type(error).__name__, interval)
            sleep(interval)


def run_provider(provider, model, args, digest, cases):
    lock_path = args.out / f'{provider}.lock'
    with lock_path.open('a') as lock:
        try:
            flock(lock, LOCK_EX | LOCK_NB)
        except BlockingIOError:
            raise SystemExit(f'{provider}: another writer holds this checkpoint') from None
        return run_batches(provider, model, args, digest, cases)


def run_batches(provider, model, args, digest, cases):
    failures = []
    modes = (args.mode,) if getattr(args, 'mode', None) else ('vision', 'question-only')
    for mode in modes:
        path = args.out / f'{provider}-{mode}.jsonl'
        identity = dict(dataset=digest, provider=provider, model=model, mode=mode)
        meta, rows = read_checkpoint(path, identity, cases)
        haiku = provider == 'anthropic' and model == 'claude-haiku-5-5'
        if haiku and meta and meta.get('settings') != HAIKU_SETTINGS:
            raise ValueError(f'{path}: start a new folder for Haiku’s current request settings')
        interval = {('groq', 'vision'): 22, ('groq', 'question-only'): 3}.get((provider, mode), 7)
        if provider == 'openai':
            interval = 1
        configured_interval = getattr(args, 'request_interval', None)
        if configured_interval is not None:
            interval = configured_interval
        print(f'{provider}/{mode}: resuming at {len(rows)}/{len(cases)}', flush=True)
        with path.open('a' if meta else 'x') as log:
            if not meta:
                log.write(json.dumps(dict(identity, recorded_at=datetime.now(timezone.utc).isoformat(),
                                          settings=HAIKU_SETTINGS if haiku else {'prompt': 'frozen question and ordered lettered choices',
                                                    'image': 'exact frozen PNG' if mode == 'vision' else None,
                                                    'sampling': 'provider defaults'})) + '\n')
                log.flush()
            for index, case in enumerate(cases[len(rows):], start=len(rows) + 1):
                if index > len(rows) + 1:
                    sleep(interval)
                def on_retry(attempt, reason, delay):
                    with (args.out / f'{provider}-retries.jsonl').open('a') as retries:
                        retries.write(json.dumps(dict(identity, id=case['id'], attempt=attempt, reason=reason,
                                                      delay_seconds=delay, at=datetime.now(timezone.utc).isoformat())) + '\n')

                try:
                    answer = send(provider, model, case, args.dataset.parent, mode, on_retry=on_retry)
                except RuntimeError as error:
                    with (args.out / f'{provider}-errors.jsonl').open('a') as errors:
                        errors.write(json.dumps(dict(identity, id=case['id'], error=str(error),
                                                     at=datetime.now(timezone.utc).isoformat())) + '\n')
                    print(f'{provider}/{mode}: stopped at {index - 1}/{len(cases)}: {error}', flush=True)
                    failures.append(str(error))
                    break
                row = dict(id=case['id'], response=answer, at=datetime.now(timezone.utc).isoformat(),
                           **input_hashes(case, mode))
                log.write(json.dumps(row) + '\n')
                log.flush()
                if index % 10 == 0 or index == len(cases):
                    print(f'{provider}/{mode}: {index}/{len(cases)}', flush=True)
        if failures and any(code in failures[-1] for code in ('credit_balance_exhausted', 'insufficient_quota', 'HTTP 401', 'HTTP 403')):
            break
        if provider == 'groq' and mode == 'vision' and len(modes) > 1:
            sleep(25)
    return failures


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, required=True)
    parser.add_argument('--gemini', required=True)
    third = parser.add_mutually_exclusive_group(required=True)
    third.add_argument('--openai')
    third.add_argument('--claude')
    parser.add_argument('--groq', required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--execute', action='store_true', help='Run all six batches, consuming provider quota')
    parser.add_argument('--only', choices=('gemini', 'groq', 'openai', 'anthropic'),
                        help='Run one stopped provider while other providers continue')
    parser.add_argument('--mode', choices=('vision', 'question-only'),
                        help='Resume a specific mode of one provider')
    parser.add_argument('--request-interval', type=float,
                        help='Seconds between calls for a single selected provider')
    args = parser.parse_args()
    if args.request_interval is not None and (
            not args.only or not math.isfinite(args.request_interval) or args.request_interval <= 0):
        parser.error('--request-interval requires --only and a positive finite number')
    if args.mode and not args.only:
        parser.error('--mode requires --only')
    systems = [('gemini', args.gemini), ('groq', args.groq),
               ('openai', args.openai) if args.openai else ('anthropic', args.claude)]
    data = args.dataset.read_bytes()
    cases = json.loads(data)['cases']
    digest = hashlib.sha256(data).hexdigest()
    print(f'Target: {len(cases)} scenes × 3 models × 2 modes = {len(cases) * 6} scored responses.', flush=True)
    selected = [(provider, model) for provider, model in systems if not args.only or provider == args.only]
    if not selected:
        parser.error('--only must name a configured provider')
    missing = [PROVIDER_KEYS[provider] for provider, _ in selected if not os.environ.get(PROVIDER_KEYS[provider])]
    if missing:
        parser.exit(2, 'Set the missing environment variables: ' + ', '.join(missing) + '\n')
    if not args.execute:
        return

    args.out.mkdir(parents=True, exist_ok=True)
    # Validate the selected checkpoints before sending any request.
    for provider, model in selected:
        for mode in ('vision', 'question-only'):
            read_checkpoint(args.out / f'{provider}-{mode}.jsonl',
                            dict(dataset=digest, provider=provider, model=model, mode=mode), cases)
    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs = [pool.submit(run_provider, provider, model, args, digest, cases) for provider, model in selected]
        failures = [failure for job in jobs for failure in job.result()]
    if failures:
        parser.exit(2, 'Comparison incomplete; successful responses remain in the checkpoints.\n')
    if args.only:
        print('Selected batches complete. Run scratch.snapshot to publish the available results.', flush=True)
        return
    logs = [args.out / f'{provider}-{mode}.jsonl' for provider, _ in systems
            for mode in ('vision', 'question-only')]
    aggregate = args.out / 'aggregate.json'
    temporary = aggregate.with_suffix('.tmp')
    temporary.write_text(json.dumps(report(args.dataset, logs), indent=2) + '\n')
    temporary.replace(aggregate)


if __name__ == '__main__':
    main()
