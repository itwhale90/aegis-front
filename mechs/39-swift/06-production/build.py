from pathlib import Path
import runpy
base = Path(__file__).resolve().parents[1]
runpy.run_path(str(base.parents[1] / 'scripts' / 'blender/velka-frame.py'), init_globals={'base':base})
