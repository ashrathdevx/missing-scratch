"""Summarize two independent blind reviews against a frozen dataset."""
import argparse
from collections import defaultdict
import csv
import hashlib
import json
from pathlib import Path


def read_review(file, ids):
    answers={}
    with file.open(newline='') as source:
        for row in csv.DictReader(source):
            case_id=row['case_id']
            if case_id not in ids or case_id in answers:
                raise ValueError(f'Unknown or duplicate case: {case_id}')
            note = row.get('ambiguity notes', '').strip()
            flag = row.get('ambiguous (yes/no)', '').strip().lower()
            if flag not in {'', 'yes', 'no'}:
                raise ValueError(f'Expected yes or no for ambiguity in {case_id}')
            answers[case_id] = (row['reviewer answer letter'].strip().upper(), note,
                                flag == 'yes' or (not flag and bool(note)))
    return answers


def main():
    p=argparse.ArgumentParser()
    p.add_argument('reviewers',nargs=2,type=Path)
    p.add_argument('--dataset',type=Path,default=Path('dist/cases.json'))
    p.add_argument('--require-complete', action='store_true')
    p.add_argument('--key',type=Path,help='Private coordinator key for opaque review IDs')
    p.add_argument('--summary-only', action='store_true',
                   help='Omit case identifiers, answer letters and free-text notes from the report')
    args=p.parse_args()
    data=args.dataset.read_bytes()
    cases={case['id']:case for case in json.loads(data)['cases']}
    if args.key:
        key=json.loads(args.key.read_text())
        if key['dataset'] != hashlib.sha256(data).hexdigest():
            p.error('Coordinator key belongs to another dataset')
        cases={review_id:cases[case_id] for review_id,case_id in key['cases'].items()}
    if args.reviewers[0].resolve() == args.reviewers[1].resolve():
        p.error('Provide distinct reviewer files')
    left,right=[read_review(file,cases) for file in args.reviewers]
    def counts():
        return dict(cases=0, both_answered=0, reviewer_agreement=0, disagreements=0,
                    reviewer_a_matches=0, reviewer_b_matches=0, reviewer_a_answered=0,
                    reviewer_b_answered=0, reviewer_a_missing=0, reviewer_b_missing=0,
                    reviewer_a_invalid=0, reviewer_b_invalid=0, ambiguous=0, issues=0)

    report = counts()
    by_task = defaultdict(counts)
    issues = []
    for case_id, case in cases.items():
        task = by_task[case['type']]
        a, note_a, ambiguous_a = left.get(case_id, ('', '', False))
        b, note_b, ambiguous_b = right.get(case_id, ('', '', False))
        letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[:len(case['options'])]
        expected = letters[case['options'].index(case['answer'])]
        valid_a = len(a) == 1 and a in letters
        valid_b = len(b) == 1 and b in letters
        for scores in (report, task):
            scores['cases'] += 1
            scores['reviewer_a_answered'] += valid_a
            scores['reviewer_b_answered'] += valid_b
            scores['reviewer_a_missing'] += not a
            scores['reviewer_b_missing'] += not b
            scores['reviewer_a_invalid'] += bool(a) and not valid_a
            scores['reviewer_b_invalid'] += bool(b) and not valid_b
            scores['both_answered'] += valid_a and valid_b
            scores['reviewer_agreement'] += valid_a and valid_b and a == b
            scores['disagreements'] += valid_a and valid_b and a != b
            scores['reviewer_a_matches'] += a == expected
            scores['reviewer_b_matches'] += b == expected
            scores['ambiguous'] += bool(ambiguous_a or ambiguous_b)
        if a != expected or b != expected or ambiguous_a or ambiguous_b or note_a or note_b:
            task['issues'] += 1
            issues.append(dict(case=case_id, benchmark_case=case['id'], first=a, second=b,
                               reference=expected, ambiguous=[ambiguous_a, ambiguous_b], notes=[note_a, note_b]))
    report['issues'] = issues
    n=report['both_answered']
    for scores in (report, *by_task.values()):
        total = scores['cases']
        scores['agreement_over_all_cases'] = scores['reviewer_agreement'] / total if total else None
        answered = scores['both_answered']
        scores['agreement_rate'] = scores['reviewer_agreement'] / answered if answered else None
        for reviewer in ('a', 'b'):
            prefix = f'reviewer_{reviewer}'
            scores[f'{prefix}_accuracy_over_all_cases'] = scores[f'{prefix}_matches'] / total if total else None
            valid = scores[f'{prefix}_answered']
            scores[f'{prefix}_accuracy'] = scores[f'{prefix}_matches'] / valid if valid else None
    if args.summary_only:
        report['issue_count'] = len(report.pop('issues'))
    report['by_task'] = dict(by_task)
    report['dataset']=hashlib.sha256(data).hexdigest()
    print(json.dumps(report,indent=2))
    if args.require_complete and n != len(cases):
        p.exit(2, 'Both reviewers must answer every sampled case.\n')


if __name__=='__main__':
    main()
