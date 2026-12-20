#!/usr/bin/env python3
"""Writes HISTORY.md: every commit of the project, newest first, grouped by day (merge commits left out).
Run from the repo root on a full clone (git fetch --unshallow), then commit HISTORY.md. The What's new page shows it under the version list."""
import subprocess, re, collections
out = subprocess.run(['git', 'log', '--no-merges', '--format=%ad\t%s', '--date=short'], capture_output=True, text=True, check=True).stdout
days = collections.OrderedDict()
for line in out.splitlines():
    d, s = line.split('\t', 1)
    s = re.sub(r'\s*\(#\d+\)\s*$', '', s).strip()
    if s and s != 'Create test': days.setdefault(d, []).append(s)
lines = ['# Every change, by day', '', 'Made by tools/make-history.py from the project log. Newest first.', '']
for d, ss in days.items():
    lines += ['### ' + d] + ['- ' + s for s in ss] + ['']
open('HISTORY.md', 'w').write('\n'.join(lines))
print(sum(len(v) for v in days.values()), 'changes on', len(days), 'days')
