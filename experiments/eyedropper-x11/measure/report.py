import json, sys
expected, result = (json.load(open(p)) for p in sys.argv[1:3])
colors = result["colors"]
bad = sum(a != b for a, b in zip(expected, colors, strict=True))
print("view:", result["view"])
print(f"exact colors: {len(colors) - bad}/{len(colors)}")
print("timings from start (ms):", result["timings"])
ev, fr = result["events"], result["frames"]
wrong = sum((e[0], e[1]) != (e[2], e[3]) for e in ev) if result["view"]["dpr"] == 1 else "n/a"
print(f"pointer events: {len(ev)}; pointer/pixel mismatches: {wrong}")
if len(fr) > 10:
    gaps = sorted(b - a for a, b in zip(fr, fr[1:]))
    print(f"frames: {len(fr)}; gap ms median {gaps[len(gaps)//2]:.1f}, p95 {gaps[int(len(gaps)*.95)]:.1f}, max {gaps[-1]:.1f}")
# Delay from each pointer event to the frame that draws it (idle time excluded).
import bisect
lat = sorted(fr[k] - e[4] for e in ev if (k := bisect.bisect_left(fr, e[4])) < len(fr))
if lat:
    print(f"event to frame ms: median {lat[len(lat)//2]:.1f}, p95 {lat[int(len(lat)*.95)]:.1f}, max {lat[-1]:.1f}")
    busy = [b - a for a, b in zip(fr, fr[1:]) if any(a < e[4] <= a + 17 for e in ev)]
    print(f"frame gaps over 50 ms while moving: {sum(g > 50 for g in busy)}; first event {ev[0][4]-fr[0]:.0f} ms after first frame")
