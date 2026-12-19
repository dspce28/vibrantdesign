import json, sys
p = sys.argv[1]
d = json.load(open(p))
keys = list(d.keys())
print(len(keys), keys[0], keys[-1])
n0 = sum(1 for k in keys if len(d[k]["hand_landmarks"]) == 0)
n1 = sum(1 for k in keys if len(d[k]["hand_landmarks"]) == 1)
n2 = sum(1 for k in keys if len(d[k]["hand_landmarks"]) >= 2)
print("hands 0/1/2+:", n0, n1, n2)
k = keys[300]
print(json.dumps(d[k])[:900])
