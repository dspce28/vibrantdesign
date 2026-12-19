"""Where the dataset and everything made from it live.

Set GESTURE_WORK to choose the folder; the default is tools/gesture-model/work (not committed).
  dl/      the two downloaded zip files
  lm/      IPN_HandS_landmarks_MPHands.zip, unpacked
  ann/     IPN_HandS_annotations.zip, unpacked
  bin/     the landmarks as float32 arrays plus manifest.json (convert.py)
  ml/      prepared recordings (prep.py, prep2.py) and trained models (train2.py)
  series/  recordings with a gesture repeated four times, for the checks (make_series.py)
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.abspath(os.environ.get("GESTURE_WORK") or os.path.join(HERE, "..", "work"))
BIN = os.path.join(WORK, "bin")
ML = os.path.join(WORK, "ml")
SERIES = os.path.join(WORK, "series")
