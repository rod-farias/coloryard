"""Record the screen in memory while the overlay opens and print what changes.

Nothing is written to disk. Keep the screen otherwise still while it runs.
"""
import os, subprocess, sys
import numpy as np

W, H, FPS, SECONDS = 480, 270, 60, 7
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
result = os.path.join(root, "measure/out/flicker.json")
os.makedirs(os.path.dirname(result), exist_ok=True)
rec = subprocess.Popen(
    ["ffmpeg", "-loglevel", "error", "-f", "x11grab", "-draw_mouse", "0", "-framerate", str(FPS),
     "-i", os.environ["DISPLAY"], "-t", str(SECONDS), "-vf", f"scale={W}:{H}:flags=area",
     "-f", "rawvideo", "-pix_fmt", "gray", "-"], stdout=subprocess.PIPE)
app = subprocess.Popen(["timeout", "20", "tinyjs", "dev"], cwd=root, stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, env={**os.environ, "COLORYARD_AUTOTEST": result})
raw = rec.communicate()[0]
app.wait()
frames = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(int)
first, previous = frames[0], None
print("frame  ms | area unlike the initial screen (full-size px)")
for n, frame in enumerate(frames):
    changed = np.abs(frame - first) > 12
    ys, xs = np.nonzero(changed)
    box = tuple(int(v) * 4 for v in (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)) if len(xs) else None
    state = (box, round(changed.mean() * 100))
    if state != previous and (previous is None or abs(state[1] - previous[1]) > 1):
        print(f"{n:5} {n * 1000 // FPS:5} | {state[1]:3}% box {box} mean gray {frame.mean():.0f}, flat {np.bincount(frame.ravel()).max() * 100 // frame.size}%")
        previous = state

