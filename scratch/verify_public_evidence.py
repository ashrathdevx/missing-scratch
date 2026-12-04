"""Re-score the published V4 evidence without credentials or private checkpoints."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
from string import ascii_uppercase

from .evaluate import HAIKU_SETTINGS, input_hashes, metrics, selected_option
from .evidence_report import baseline, visibility_summary
from .publish_reports import matched_uncertainty
from .question_only import summarize
from .reply_audit import category
from .stability import plan, repeat_findings


def require(condition, message):
    if not condition:
        raise ValueError(message)


def rows_from_choices(cases, choices):
    require(list(choices) == [case['id'] for case in cases], 'Published choices do not match the cohort order')
    rows = []
    for case in cases:
        choice = choices[case['id']]
        require(choice is None or choice in case['options'], f"Choice outside the frozen options for {case['id']}")
        rows.append({'response': '' if choice is None else ascii_uppercase[case['options'].index(choice)]})
    return rows


def score(cases, mode):
    rows = rows_from_choices(cases, mode['choices'])
    require(metrics(cases, rows) == mode['scores'], 'Published scene or strict-pair score differs from the case choices')
    if 'visibility' in mode:
        require(visibility_summary(cases, rows) == mode['visibility'],
                'Published visibility errors differ from the case choices')
    return rows


def verify_claude_extension(cases, payload):
    runs = payload['runs']
    require([run['mode'] for run in runs] == ['vision', 'question-only', 'vision']
            and all((run['provider'], run['model']) == ('anthropic', 'claude-haiku-5-5') for run in runs),
            'Unexpected Claude trial plan')
    require(len({run['source_sha256'] for run in runs}) == 3, 'Duplicate Claude checkpoint')
    for run in runs:
        require(run['settings'] == HAIKU_SETTINGS, 'Unexpected Claude request settings')
        replies = run['replies']
        require([row['id'] for row in replies] == [case['id'] for case in cases]
                and all(isinstance(row['response'], str) for row in replies),
                'Claude replies must match the complete frozen case order')
        require(all(row.get(key) == value and key in row
                    for case, row in zip(cases, replies, strict=True)
                    for key, value in input_hashes(case, run['mode']).items()),
                'Claude reply input hashes differ')
        require(all(run[key] == value for key, value in summarize(cases, replies).items()),
                'Published Claude replies do not reproduce their scores')
    image, text, repeat = runs
    require(matched_uncertainty(cases, image['replies'], text['replies']) == payload['matched_comparison'],
            'Claude matched uncertainty differs')
    agreement = sum(choice == repeat['choices'][case['id']]
                    for case in cases if (choice := image['choices'][case['id']]) is not None)
    require(agreement == payload['image_valid_agreement'], 'Claude repeat agreement differs')
    require(visibility_summary(cases, image['replies']) == payload['image_visibility'],
            'Claude visibility failures differ')
    return sum(len(run['replies']) for run in runs)


def verify(dataset, site):
    raw = dataset.read_bytes()
    digest = sha256(raw).hexdigest()
    cases = json.loads(raw)['cases']

    def read(name):
        payload = json.loads((site / (name + '.json')).read_text())
        require(payload['dataset'] == digest, f'{name} belongs to another release')
        return payload

    progress = read('model-progress')
    received = {(row['provider'], row['model'], row['mode']): row['received'] for row in progress['runs']}
    require(len(received) == len(progress['runs']), 'Duplicate checkpoint progress entry')
    require(all(row['target'] == len(cases) and 0 <= row['received'] <= row['target']
                for row in progress['runs']), 'Invalid checkpoint counts')

    full = read('model-reports')['reports']
    completed = {}
    for run in full:
        for mode, result in run['modes'].items():
            key = (run['provider'], run['model'], mode)
            require(key not in completed, 'Duplicate full evaluation mode')
            completed[key] = score(cases, result)
    require(set(completed) == {key for key, count in received.items() if count == len(cases)},
            'Full reports and checkpoint progress disagree')
    evidence = read('v4-evidence')
    require(evidence['random_choice'] == baseline(cases), 'Full random-choice baseline differs')
    identities = set()
    for run in evidence['runs']:
        key = (run['provider'], run['model'], run['mode'])
        require(key not in identities and key in completed, 'Unexpected full failure report identity')
        identities.add(key)
        require(visibility_summary(cases, completed[key]) == run['visibility'],
                'Full visibility errors differ from the case choices')
    require(identities == set(completed), 'A completed mode has no full failure report')
    manifest = {case['id']: case for case in cases}
    for row in evidence['showcase']:
        case = manifest[row['case']]
        require(row['image_sha256'] == case['image_sha256'] and row['answer'] == case['answer'],
                'Showcase image or answer differs from the frozen manifest')
        run = completed[('gemini', 'gemini-3.1-flash-lite', 'vision')]
        expected = selected_option(case, run[cases.index(case)])
        require(selected_option(case, {'response': row['reply']}) == row['choice'] == expected,
                'Showcase reply differs from the full image run')

    claude = read('v4-claude-replies')
    claude_replies = verify_claude_extension(cases, claude)
    claude_matched = {(run['provider'], run['model'], run['mode']): run for run in claude['runs'][:2]}
    shared = read('v4-matched-prefix')
    prefix = cases[:shared['candidate_scenes']]
    pairs = Counter(case['pair'] for case in prefix)
    cohort = [case for case in prefix if pairs[case['pair']] == 2]
    require(shared['case_ids'] == [case['id'] for case in cohort], 'The shared cohort must contain whole frozen pairs')
    require(shared['random_choice'] == baseline(cohort), 'Shared random-choice baseline differs')
    shared_counts = {}
    for run in shared['reports']:
        rows_by_mode = {}
        for mode, result in run['modes'].items():
            key = (run['provider'], run['model'], mode)
            require(key not in shared_counts, 'Duplicate mode in the matched cohort')
            archived = claude_matched.get(key)
            expected_count = len(archived['replies']) if archived else received[key]
            require(result['received'] == expected_count, 'Shared cohort and checkpoint progress disagree')
            shared_counts[key] = result['received']
            rows_by_mode[mode] = score(cohort, result)
            if archived:
                require(result['checkpoint_sha256'] == archived['source_sha256']
                        and result['choices'] == {case['id']: archived['choices'][case['id']] for case in cohort},
                        'Matched Haiku choices or checkpoint differ from the original trial')
            if key in completed:
                full_by_id = dict(zip(manifest, completed[key], strict=True))
                require(rows_by_mode[mode] == [full_by_id[case['id']] for case in cohort],
                        'Shared choices differ from the corresponding full evaluation')
            counts = result['categories']['overall']
            overall = result['scores']['overall']
            require(sum(counts.values()) == len(cohort) and counts.get('correct', 0) == overall['correct']
                    and sum(counts.get(category, 0) for category in ('blank', 'image_requested', 'invalid_other')) == overall['invalid'],
                    'Reply categories do not reconcile with the public score')
        require(matched_uncertainty(cohort, rows_by_mode['vision'], rows_by_mode['question-only']) ==
                run['matched_comparison'], 'Shared layout-group intervals differ')
    require(set(shared_counts) == set(received) | set(claude_matched), 'Matched cohort is missing a recorded mode')
    require(min(shared_counts.values()) == shared['candidate_scenes'], 'Shared cohort exceeds a recorded mode')

    text_runs = read('v4-question-only-replies')['runs']
    image_runs = read('v4-codex-image-replies')['runs']
    reply_identities = {
        ('gemini', 'gemini-3.1-flash-lite', 'question-only'),
        ('gemini', 'gemini-3.5-flash-lite', 'question-only'),
        ('codex-cli', 'gpt-6-luna', 'question-only'),
        ('codex-cli', 'gpt-6-luna', 'vision'),
    }
    require(len(text_runs) == 3 and len(image_runs) == 1
            and all(run['mode'] == 'question-only' for run in text_runs)
            and image_runs[0]['mode'] == 'vision', 'Wrong coverage for published original replies')
    full_reports = {(run['provider'], run['model']): run for run in full}
    failure_reports = {(run['provider'], run['model'], run['mode']): run for run in evidence['runs']}
    for run in text_runs + image_runs:
        identity = (run['provider'], run['model'], run['mode'])
        require(identity in reply_identities, 'Unexpected or duplicate published reply run')
        reply_identities.remove(identity)
        replies = run['replies']
        require([row['id'] for row in replies] == list(manifest)
                and all(isinstance(row['response'], str) for row in replies),
                'Published original replies must match the complete frozen case order')
        summary = summarize(cases, replies)
        require(all(run[key] == value for key, value in summary.items()),
                'Published original replies do not reproduce their summary')
        if identity[0] == 'gemini':
            official = full_reports[identity[:2]]['modes']['question-only']
            failures = failure_reports[identity]['replies']
            require(all(run[key] == official[key] for key in ('source_sha256', 'choices', 'scores'))
                    and failures == run['categories'],
                    'Published Gemini replies differ from the official benchmark')
        else:
            require(bool(run['cli_version'] and run['tool_policy']),
                    'Codex CLI must document its runner and tool policy')

    repeats = read('v4-stability')
    require(repeats['plan'] == plan(raw), 'The published repeat plan differs from the frozen plan')
    wanted = {case_id for group in repeats['plan']['strata'] for case_id in group['ids']}
    sample = [case for case in cases if case['id'] in wanted]
    require(len(sample) == repeats['unique_scenes'], 'Wrong repeat sample size')
    trials = 0
    for run in repeats['reports']:
        attempts = set()
        choices = []
        for trial in run['trials']:
            attempt = trial['attempt']
            require(1 <= attempt <= repeats['plan']['trials'] and attempt not in attempts, 'Invalid repeat attempt')
            attempts.add(attempt)
            score(sample, trial)
            choices.append([trial['choices'][case['id']] for case in sample])
            trials += 1
        require(bool(choices), 'Repeat report has no scored trials')
        for key, expected in repeat_findings(sample, choices).items():
            require(run[key] == expected, 'Repeat agreement or recurring failure differs from the case choices')
    reply_audit = read('v4-reply-audit')
    raw_runs = {run['source_sha256']: run for run in [*text_runs, *image_runs, *claude['runs']]}
    expected_audit = {mode['source_sha256']: (mode['scores']['overall'], mode['scores']['both_pair_members'])
                      for run in full for mode in run['modes'].values()}
    expected_audit.update({digest: (run['scores']['overall'], run['scores']['both_pair_members'])
                           for digest, run in raw_runs.items()})
    for row in reply_audit['runs']:
        source = row['source_sha256']
        require(expected_audit.pop(source) == (row['scenes'], row['pairs']), 'Reply audit scores differ')
        counts = row['categories']
        visual = row['visual_context_requests']
        require(sum(counts.values()) == row['scenes']['total']
                and counts.get('correct', 0) == row['scenes']['correct']
                and counts.get('wrong_valid', 0) == row['scenes']['total'] - row['scenes']['invalid'] - row['scenes']['correct']
                and len(set(visual)) == len(visual) == counts.get('visual_context_request', 0)
                and set(visual) <= set(manifest), 'Reply audit categories do not reconcile')
        if source in raw_runs:
            original = raw_runs[source]['replies']
            classified = [category(case, reply) for case, reply in zip(cases, original, strict=True)]
            require(Counter(classified) == counts and visual == [
                case['id'] for case, label in zip(cases, classified, strict=True) if label == 'visual_context_request'
            ], 'Published reply audit categories differ from the raw replies')
    require(not expected_audit, 'Reply audit is missing a completed run')
    return dict(manifest_sha256=digest, successful_replies=sum(received.values()) + claude_replies,
                direct_api_matched_replies=sum(received.values()) + 2 * len(cases),
                claude_replies=claude_replies, complete_modes=len(completed) + 2,
                shared_scenes=len(cohort), shared_pairs=len(cohort) // 2, repeat_trial_modes=trials,
                codex_cli_replies=2 * len(cases), public_question_only_replies=len(text_runs) * len(cases))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    parser.add_argument('--site', type=Path, default=Path('site'))
    args = parser.parse_args()
    try:
        report = verify(args.dataset, args.site)
    except (ValueError, KeyError, OSError) as error:
        parser.exit(1, f'Public evidence check failed: {error}\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
