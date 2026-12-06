"""Summarize one or two blind reviews against a frozen dataset."""
import argparse
from collections import defaultdict
import csv
import hashlib
import json
from pathlib import Path


def read_review(file, cases):
    answers = {}
    with file.open(newline='') as source:
        for row in csv.DictReader(source):
            case_id = row['case_id']
            if case_id not in cases or case_id in answers:
                raise ValueError(f'Unknown or duplicate case: {case_id}')
            note = row.get('ambiguity notes', '').strip()
            raw_flag = row.get('ambiguous (yes/no)', '').strip().lower()
            flag_format = raw_flag if raw_flag in {'yes', 'no'} else ('blank' if not raw_flag else 'nonstandard')
            raw_answer = row['reviewer answer letter'].strip()
            options = cases[case_id]['options']
            letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[:len(options)]
            normalized = raw_answer.upper()
            if len(normalized) == 1 and normalized in letters:
                answer, answer_format = normalized, 'letter'
            else:
                exact = [index for index, option in enumerate(options)
                         if raw_answer.casefold() == option.strip().casefold()]
                if len(exact) == 1:
                    answer, answer_format = letters[exact[0]], 'exact_option_text'
                else:
                    answer, answer_format = normalized, 'invalid'
            answers[case_id] = (answer, note, raw_flag == 'yes', answer_format, flag_format)
    return answers


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reviewers', nargs='+', type=Path,
                        help='One CSV reports individual results; two also report inter-reviewer agreement')
    parser.add_argument('--dataset', type=Path, default=Path('dist/cases.json'))
    parser.add_argument('--require-complete', action='store_true')
    parser.add_argument('--key', type=Path, help='Private coordinator key for opaque review IDs')
    parser.add_argument('--summary-only', action='store_true',
                        help='Omit case identifiers, answer letters and free-text notes from the report')
    args = parser.parse_args()
    if len(args.reviewers) not in (1, 2):
        parser.error('Provide one or two reviewer files')
    data = args.dataset.read_bytes()
    cases = {case['id']: case for case in json.loads(data)['cases']}
    if args.key:
        key = json.loads(args.key.read_text())
        if key['dataset'] != hashlib.sha256(data).hexdigest():
            parser.error('Coordinator key belongs to another dataset')
        cases = {review_id: cases[case_id] for review_id, case_id in key['cases'].items()}
    if len(args.reviewers) == 2 and args.reviewers[0].resolve() == args.reviewers[1].resolve():
        parser.error('Provide distinct reviewer files')
    reviews = [read_review(file, cases) for file in args.reviewers]

    def counts():
        return dict(cases=0, both_answered=0, reviewer_agreement=0, disagreements=0,
                    reviewer_a_matches=0, reviewer_b_matches=0, reviewer_a_answered=0,
                    reviewer_b_answered=0, reviewer_a_missing=0, reviewer_b_missing=0,
                    reviewer_a_invalid=0, reviewer_b_invalid=0, reviewer_a_letter=0,
                    reviewer_b_letter=0, reviewer_a_exact_option_text=0,
                    reviewer_b_exact_option_text=0, reviewer_a_letter_matches=0,
                    reviewer_b_letter_matches=0, reviewer_a_exact_option_text_matches=0,
                    reviewer_b_exact_option_text_matches=0, reviewer_a_ambiguity_yes=0,
                    reviewer_b_ambiguity_yes=0, reviewer_a_ambiguity_no=0,
                    reviewer_b_ambiguity_no=0, reviewer_a_ambiguity_blank=0,
                    reviewer_b_ambiguity_blank=0, reviewer_a_ambiguity_nonstandard=0,
                    reviewer_b_ambiguity_nonstandard=0, ambiguous=0, issues=0)

    report = counts()
    by_task = defaultdict(counts)
    issues = []
    for case_id, case in cases.items():
        task = by_task[case['type']]
        a, note_a, ambiguous_a, format_a, flag_a = reviews[0].get(
            case_id, ('', '', False, 'missing', 'blank'))
        b, note_b, ambiguous_b, format_b, flag_b = reviews[1].get(
            case_id, ('', '', False, 'missing', 'blank')) if len(reviews) == 2 else (
                '', '', False, 'missing', 'blank')
        letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[:len(case['options'])]
        expected = letters[case['options'].index(case['answer'])]
        valid_a = len(a) == 1 and a in letters
        valid_b = len(b) == 1 and b in letters
        for scores in (report, task):
            scores['cases'] += 1
            scores['reviewer_a_answered'] += valid_a
            scores['reviewer_b_answered'] += valid_b if len(reviews) == 2 else 0
            scores['reviewer_a_missing'] += not a
            scores['reviewer_b_missing'] += not b if len(reviews) == 2 else 0
            scores['reviewer_a_invalid'] += bool(a) and not valid_a
            scores['reviewer_b_invalid'] += bool(b) and not valid_b if len(reviews) == 2 else 0
            scores['reviewer_a_matches'] += a == expected
            scores['reviewer_b_matches'] += b == expected if len(reviews) == 2 else 0
            scores['reviewer_a_letter'] += format_a == 'letter'
            scores['reviewer_b_letter'] += format_b == 'letter' if len(reviews) == 2 else 0
            scores['reviewer_a_exact_option_text'] += format_a == 'exact_option_text'
            scores['reviewer_b_exact_option_text'] += format_b == 'exact_option_text' if len(reviews) == 2 else 0
            scores['reviewer_a_letter_matches'] += format_a == 'letter' and a == expected
            scores['reviewer_b_letter_matches'] += format_b == 'letter' and b == expected if len(reviews) == 2 else 0
            scores['reviewer_a_exact_option_text_matches'] += format_a == 'exact_option_text' and a == expected
            scores['reviewer_b_exact_option_text_matches'] += (
                format_b == 'exact_option_text' and b == expected) if len(reviews) == 2 else 0
            scores['reviewer_a_ambiguity_yes'] += flag_a == 'yes'
            scores['reviewer_b_ambiguity_yes'] += flag_b == 'yes' if len(reviews) == 2 else 0
            scores['reviewer_a_ambiguity_no'] += flag_a == 'no'
            scores['reviewer_b_ambiguity_no'] += flag_b == 'no' if len(reviews) == 2 else 0
            scores['reviewer_a_ambiguity_blank'] += flag_a == 'blank'
            scores['reviewer_b_ambiguity_blank'] += flag_b == 'blank' if len(reviews) == 2 else 0
            scores['reviewer_a_ambiguity_nonstandard'] += flag_a == 'nonstandard'
            scores['reviewer_b_ambiguity_nonstandard'] += flag_b == 'nonstandard' if len(reviews) == 2 else 0
            scores['both_answered'] += valid_a and valid_b if len(reviews) == 2 else 0
            scores['reviewer_agreement'] += valid_a and valid_b and a == b if len(reviews) == 2 else 0
            scores['disagreements'] += valid_a and valid_b and a != b if len(reviews) == 2 else 0
            scores['ambiguous'] += bool(ambiguous_a or ambiguous_b)
        if a != expected or (len(reviews) == 2 and b != expected) or ambiguous_a or ambiguous_b or note_a or note_b:
            task['issues'] += 1
            issues.append(dict(case=case_id, benchmark_case=case['id'], first=a,
                               second=b if len(reviews) == 2 else None, reference=expected,
                               ambiguous=[ambiguous_a] + ([ambiguous_b] if len(reviews) == 2 else []),
                               notes=[note_a] + ([note_b] if len(reviews) == 2 else [])))
    report['issues'] = issues
    for scores in (report, *by_task.values()):
        total = scores['cases']
        scores['agreement_over_all_cases'] = scores['reviewer_agreement'] / total if total else None
        answered = scores['both_answered']
        scores['agreement_rate'] = scores['reviewer_agreement'] / answered if answered else None
        for reviewer in ('a', 'b'):
            prefix = f'reviewer_{reviewer}'
            if reviewer == 'b' and len(reviews) == 1:
                scores[f'{prefix}_accuracy_over_all_cases'] = None
                scores[f'{prefix}_accuracy'] = None
                continue
            scores[f'{prefix}_accuracy_over_all_cases'] = scores[f'{prefix}_matches'] / total if total else None
            valid = scores[f'{prefix}_answered']
            scores[f'{prefix}_accuracy'] = scores[f'{prefix}_matches'] / valid if valid else None
    report['reviewers'] = len(reviews)
    if args.summary_only:
        report['issue_count'] = len(report.pop('issues'))
    report['by_task'] = dict(by_task)
    report['dataset'] = hashlib.sha256(data).hexdigest()
    print(json.dumps(report, indent=2))
    if args.require_complete and any(len(review) != len(cases) for review in reviews):
        parser.exit(2, 'Every supplied reviewer must answer every sampled case.\n')


if __name__ == '__main__':
    main()
