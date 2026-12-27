"""Draft entry. Keep the same palette, muzzle and contact points for A and C."""
from pathlib import Path
import runpy
base = Path(__file__).resolve().parents[1]
root = next(p for p in base.parents if (p/'scripts/blender/humanoid-frame.py').is_file())
runpy.run_path(str(root/'production/parts/kits/heron/build.py'),init_globals={'base':base})
