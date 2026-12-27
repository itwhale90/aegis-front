"""Draft entry. Share the rifle sockets with C. A supplies its own stock, nozzles and finish."""
from pathlib import Path
import runpy
base = Path(__file__).resolve().parents[1]
root = next(p for p in base.parents if (p/'scripts/blender/humanoid-frame.py').is_file())
runpy.run_path(str(root/'production/parts/kits/heron/build.py'),init_globals={'base':base})
