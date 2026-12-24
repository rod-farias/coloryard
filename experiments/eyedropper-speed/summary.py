# SPDX-License-Identifier: GPL-3.0-or-later
#
# Shows the times of a log of run.sh, in milliseconds: summary.py LOG
import json, os, statistics, sys

# mark that ends the step -> (what happened, whose time it is)
STEPS = {
    'window': ('Window of the magnifier ready', 'Coloryard'),
    'permission': ('Portal reached, permission looked up', 'desktop'),
    'question': ('Permission asked, only the first time', 'person'),
    'hidden': ('Main window hidden (80 ms on purpose)', 'Coloryard'),
    'screenshot': ('SCREENSHOT taken by the desktop', 'desktop'),
    'message': ('Image handed to the page', 'Coloryard'),
    'decoded': ('Image read', 'Coloryard'),
    'drawn': ('Image drawn', 'Coloryard'),
    'shown': ('Screenshot deleted, window shown', 'Coloryard'),
    'fullscreen': ('Window at full screen', 'desktop'),
    'pointer': ('WAIT FOR THE POINTER (up to 250 ms)', 'Coloryard'),
    'lens': ('Magnifier visible', 'Coloryard'),
}
runs = []
for line in open(sys.argv[1], errors='replace'):
    if 'SPEED {' in line:
        run = json.loads(line[line.index('SPEED {') + 6:])
        marks = run['marks']
        run['steps'] = {name: time - before for (_, before), (name, time) in zip(marks, marks[1:])}
        run['total'] = marks[-1][1] - marks[0][1]
        runs.append(run)
if not runs:
    sys.exit('No opening was measured.')
last = runs[-1]
print(f"\n{os.environ.get('XDG_CURRENT_DESKTOP', '?')}, image of {last['width']}x{last['height']}, scale {last['dpr']:g}, {last['bytes'] / 1e6:.1f} MB\n")
print(f"{'Milliseconds of each opening':<40}{'':<11}" + ''.join(f'{i:>6}' for i in range(1, len(runs) + 1)) + '  median')
usual = [run for run in runs if not run['asked']] or runs


def row(title, whose, value):
    print(f'{title:<40}{whose:<11}' + ''.join(f'{value(run):>6}' for run in runs) + f'{statistics.median(map(value, usual)):>8.0f}')


for name, (title, whose) in STEPS.items():
    row(title, whose, lambda run: run['steps'].get(name, 0))
for whose in ('desktop', 'Coloryard'):
    row('All of ' + whose, '', lambda run: sum(ms for name, ms in run['steps'].items() if STEPS[name][1] == whose))
row('TOTAL', '', lambda run: run['total'])
for title, test in (('Asked for permission', 'asked'), ('The pointer was told', 'seen')):
    print(f'{title:<51}' + ''.join(f"{'yes' if run[test] else 'no':>6}" for run in runs))
print('\nThe median leaves out the openings that asked for permission.')
