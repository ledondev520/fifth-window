"""Rebuild only non-reconstructive, pooled GRID results during the hackathon.

Uses Python 3.11+, curl, zstd and a registered participant's data access.
Raw records are streamed in memory and never written to the repository.
"""
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from itertools import combinations, product
import argparse
import csv
import io
import json
from pathlib import Path
import subprocess
from threading import Thread

REV = 'af2355877299e99b27e247951415e6fb5a40fc82'
SOURCE = f'https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter/{REV}/'
TEAMS = {'47351': 'Cloud9 Kia', '54198': 'LYON', '47363': 'Team Liquid', '340': 'FlyQuest',
         '47494': 'T1', '47380': 'G2 Esports', '47558': 'Gen.G'}
TARGET = Path(__file__).resolve().parents[1] / 'src' / 'results.mjs'


def fetch(path):
    if '..' in path or not path.startswith(('meta/', 'lol/')):
        raise ValueError('Unexpected data path')
    return subprocess.check_output(['curl', '-fsSL', '--max-time', '55', '--connect-timeout','12','--retry-all-errors','--retry','6','--retry-delay','1', SOURCE + path])


def table(path):
    yield from csv.DictReader(io.StringIO(fetch(path + '.csv').decode('utf-8-sig')))


def game_key(row):
    return row['series_id'], row['game_id'], row['session']


def valid(r):
    return (r['title'] == 'lol' and r['finished'] == r['session_valid'] == 'True'
            and r['winner_team_id'] in {r['team1_id'], r['team2_id']})


def drafts(path):
    compressed = fetch(path)
    with subprocess.Popen(['zstd', '-dcq'], stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        def push():
            with proc.stdin as stream:
                stream.write(compressed)
        worker = Thread(target=push)
        worker.start()
        last = None
        for line in proc.stdout:
            for e in json.loads(line)['events']:
                if e.get('includesFullState') and 'games' in e.get('seriesState', {}):
                    last = e['seriesState']
        worker.join()
        if proc.wait():
            raise ValueError('Invalid feed')
    if not last or not last.get('valid') or not last.get('finished'):
        return []
    return [(g['id'], [(a['drafter']['id'], a['draftable'].get('name'))
                       for a in g.get('draftActions', []) if a['type'] == 'ban'])
            for g in last['games'] if g.get('finished')]


def summary():
    games = {game_key(r): r for r in table('meta/games') if valid(r)}
    rosters = defaultdict(lambda: defaultdict(list))
    for r in table('meta/rosters'):
        if r['title'] == 'lol' and game_key(r) in games and r['participation_status'] == 'active':
            rosters[game_key(r)][r['team_id']].append(r['character_name'])
    pool, same, vs = [defaultdict(Counter) for _ in range(3)]
    team = {name: {key: Counter() for key in ('all', 'early', 'late', 'recent', 'bans')}
            for name in TEAMS.values()}
    count = Counter()
    latest = defaultdict(list)
    included = set()
    patches = Counter()
    years = Counter()
    seen = set()
    # Maintain stable IDs across name changes. Never use a player ID or nickname.
    for key, row in sorted(games.items(), key=lambda p: p[1]['started_at'], reverse=True):
        sid, gid, _ = key
        sides = [row['team1_id'], row['team2_id']]
        left, right = [sorted(rosters[key][t]) for t in sides]
        if (gid in seen or len(left) != 5 or len(right) != 5
                or len(set(left + right)) != 10 or not all(left + right)):
            continue
        seen.add(gid)
        included.add(sid)
        patches[row['patch']] += 1
        years[row['started_at'][:4]] += 1
        for tid, ours, theirs in ((sides[0], left, right), (sides[1], right, left)):
            won = tid == row['winner_team_id']
            pool[won].update(ours)
            same[won].update(combinations(ours, 2))
            vs[won].update((a, b) for a, b in product(ours, theirs) if a < b)
            if tid not in TEAMS:
                continue
            name = TEAMS[tid]
            stage = 'early' if int(row['game_number']) <= 2 else 'late'
            for bucket in ['all', stage] + (['recent'] if count[name, 'all'] < 30 else []):
                team[name][bucket].update(ours)
                count[name, bucket] += 1
            if sid not in latest[tid] and len(latest[tid]) < 6:
                latest[tid].append(sid)
    paths = {r['series_id']: r['file'] for r in table('lol/series')}
    selected = sorted({i for seq in latest.values() for i in seq})
    print('Valid games', len(seen), 'series', len(included), 'draft feeds', len(selected), flush=True)
    with ThreadPoolExecutor(3) as workers:
        for sid, feed in zip(selected, workers.map(drafts, [paths[i] for i in selected])):
            print('Scanned', sid, len(feed), flush=True)
            for gid, bans in feed:
                if gid not in seen or len(bans) != 10 or len({n for _, n in bans if n}) != 10:
                    continue
                for t in TEAMS:
                    if sid in latest[t] and len(own := [n for i, n in bans if t == i]) == 5:
                        team[TEAMS[t]]['bans'].update(own)
                        count[TEAMS[t], 'bans'] += 1
    def pairs(d):
        totals = d[True] + d[False]
        return {'|'.join(k): [n, d[True][k]] for k, n in sorted(totals.items()) if n >= 10}
    totals = pool[True] + pool[False]
    # Low support combinations are suppressed. No match records or individual rosters.
    return dict(revision=REV, games=len(seen), series=len(included), years=dict(years),
                patches=len(patches), latestPatch=next(iter(patches)), feeds=len(selected),
                champions={k: [n, pool[True][k]] for k, n in sorted(totals.items()) if n >= 5},
                together=pairs(same), against=pairs(vs),
                teams={name: {b: dict(n=count[name, b], picks={k: n for k, n in stats.most_common() if n >= 2})
                              for b, stats in buckets.items()} for name, buckets in team.items()})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--participant', action='store_true', required=True,
                        help='I have read the upstream license and have current access.')
    parser.parse_args()
    results = summary()
    for name, data in results['teams'].items():
        print(name, [(b, v['n'], list(v['picks'].items())[:2]) for b, v in data.items()])
        assert data['bans']['n'] >= 5
    TARGET.write_text('// Pooled hackathon statistics only. See DATA.md.\nexport default ' +
                      json.dumps(results, ensure_ascii=True, separators=(',', ':')) + ';\n')
