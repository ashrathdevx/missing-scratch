"""Audit frozen geometry and optionally verify a private blind review packet."""
import argparse
from collections import Counter, defaultdict
import csv
from fractions import Fraction
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from .build import generate
from .geometry import checked, clip, edges


def verify_packet(dataset, packet, key):
    data = dataset.read_bytes()
    mapping = json.loads(key.read_text())
    digest = hashlib.sha256(data).hexdigest()
    if mapping['dataset'] != digest:
        raise ValueError('Coordinator key belongs to another dataset')
    cases = {c['id']:c for c in json.loads(data)['cases']}
    counts = Counter()
    pairs = set()
    codes = set()
    with (packet/'review.csv').open(newline='') as handle:
        rows = csv.DictReader(handle)
        expected = ['case_id', 'image', 'question', 'choices A onward',
                    'reviewer answer letter', 'ambiguity notes']
        if rows.fieldnames not in (expected, [*expected, 'ambiguous (yes/no)']):
            raise ValueError('Unexpected reviewer packet response fields')
        for row in rows:
            if None in row or None in row.values():
                raise ValueError('Malformed reviewer packet row')
            code, image, question, choices, answer, notes = (row[field] for field in expected)
            case = cases[mapping['cases'][code]]
            if (code in codes or case['pair'] in pairs or answer or notes or row.get('ambiguous (yes/no)') or
                    image != f'images/{code}.png' or question != case['question'] or
                    choices != ' | '.join(case['options']) or
                    hashlib.sha256((packet/image).read_bytes()).hexdigest() != case['image_sha256']):
                raise ValueError(f'Review input differs or exposes an answer: {code}')
            counts[case['type']] += 1
            pairs.add(case['pair'])
            codes.add(code)
    if len(codes) != 72 or codes != set(mapping['cases']) or key.resolve().is_relative_to(packet.resolve()):
        raise ValueError('Expected 72 opaque cases and a separate coordinator key')
    if {p.relative_to(packet).as_posix() for p in packet.rglob('*') if p.is_file()} != {
            'review.csv', *(f'images/{code}.png' for code in codes)}:
        raise ValueError('Unexpected file in reviewer packet')
    return dict(cases=sum(counts.values()), by_task=dict(counts), responses='blank', coordinator_key='separate')


def held_out_lookup(cases, feature):
    scores = {}
    for task in sorted({row['type'] for row in cases}):
        rows = [row for row in cases if row['type'] == task]
        groups = defaultdict(list)
        for row in rows:
            groups[row['layout_group']].append(row)
        hits = 0
        for name, test in groups.items():
            train = [row for group, members in groups.items() if group != name for row in members]
            for row in test:
                candidates = [member['answer'] for member in train if feature(member) == feature(row)]
                counts = Counter(candidates or [member['answer'] for member in train])
                hits += min(counts, key=lambda answer: (-counts[answer], answer)) == row['answer']
        scores[task] = dict(correct=hits,total=len(rows))
    return scores


def geometry_audit(data):
    cases = data['cases']
    geometry = {}
    with TemporaryDirectory() as directory:
        rebuilt = generate(data['seed'], len({c['pair'] for c in cases}), Path(directory), geometry=geometry)
    for frozen, regenerated in zip(cases, rebuilt, strict=True):
        if any(frozen[key] != regenerated[key] for key in
               ('id','type','answer','options','question','difficulty','layout_group')):
            raise ValueError(f"Regenerated label or prompt differs for {frozen['id']}")
    clearance = []
    verified = Counter()
    sensitive = Counter()
    for case in cases:
        scene, variants = geometry[case['id']]
        visible, blockers, bounce = checked(scene)
        configurations = [scene, *(variant for _, variant in variants)]
        for layout in configurations:
            expected = checked(layout)[1]
            for delta in (Fraction(-1,2),Fraction(1,2)):
                expanded = {name:(x-delta,y-delta,u+delta,v+delta)
                            for name,(x,y,u,v) in layout['blocks'].items()}
                changed = {**layout,'blocks':expanded}
                if checked(changed)[1] != expected:
                    sensitive[case['type']] += 1
                    break
            else:
                continue
            break
        clearance.append(min(bounce-scene['mirror'][0],scene['mirror'][1]-bounce))
        if case['type'] == 'visibility':
            answer = 'Visible' if visible else 'Blocked'
        elif case['type'] == 'repair':
            choices = [label for label, variant in variants if checked(variant)[0]]
            if len(choices) != 1:
                raise ValueError(f"Repair is ambiguous for {case['id']}")
            answer = choices[0]
        else:
            incoming = [[name for name in blockers if intersects(scene['camera'],(bounce,0),scene['blocks'][name])]
                        for intersects in (clip, edges)]
            if len(incoming[0]) != 1 or incoming[0] != incoming[1]:
                raise ValueError(f"First blocker is ambiguous for {case['id']}")
            answer = incoming[0][0]
        if answer != case['answer']:
            raise ValueError(f"Geometry disagrees for {case['id']}")
        verified[case['type']] += 1
    return dict(labels_verified=dict(verified), obstacle_contact_sensitive_at_half_unit=dict(sensitive), minimum_mirror_edge_margin=str(min(clearance, default=Fraction(0))),
                held_out_wording=held_out_lookup(cases,lambda c:c['question']),
                held_out_wording_and_choices=held_out_lookup(cases,lambda c:(c['question'],tuple(c['options']))),
                held_out_camera_side=held_out_lookup(cases,lambda c:c['trace']['camera'][0]<c['trace']['bounce'][0]-20))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    parser.add_argument('--packet', type=Path)
    parser.add_argument('--key', type=Path)
    args = parser.parse_args()
    if bool(args.packet) != bool(args.key):
        parser.error('Supply both packet and key')
    data = args.dataset.read_bytes()
    result = dict(dataset=hashlib.sha256(data).hexdigest(), **geometry_audit(json.loads(data)))
    if args.packet:
        result['blind_packet'] = verify_packet(args.dataset,args.packet,args.key)
    print(json.dumps(result,indent=2))


if __name__ == '__main__':
    main()
