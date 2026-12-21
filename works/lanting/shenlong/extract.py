"""Measure the Commons plate without resampling. Run from this directory."""
import hashlib
import json
from pathlib import Path

import cv2 as cv
import numpy as np
from scipy import ndimage as ndi


def read_plate():
    source = json.loads(Path("source.json").read_text(encoding="utf8"))
    path = Path(source["imageRef"])
    assert hashlib.sha256(path.read_bytes()).hexdigest() == source["imageSha256"]
    plate = cv.imread(str(path))
    assert list(plate.shape[1::-1]) == source["imageSize"]
    return source, plate


def layout(shape):
    def edge(spec):
        if ":" not in spec:
            return int(spec)
        knots = [tuple(map(int, s.split(":"))) for s in spec.split(",")]
        return np.interp(np.arange(shape[0]), *zip(*knots))[:, None]

    x = np.arange(shape[1])
    zones = np.zeros(shape[:2], np.int32)
    glyphs = {}
    lines = []
    for row in Path("lines.txt").read_text(encoding="utf8").splitlines():
        if not row or row.startswith("#"):
            continue
        left, right, text, *ys = row.split()
        cuts = list(map(int, ys))
        assert len(cuts) == len(text) + 1
        i = len(lines) + 1
        column = (edge(left) <= x) & (x < edge(right))
        column = np.broadcast_to(column, zones.shape)
        line = {"id": f"L{i:02}", "sheet": 1 if i <= 13 else 2, "verified": False, "occurrences": []}
        lines.append(line)
        for letter, top, bottom in zip(text, cuts, cuts[1:]):
            k = len(glyphs) + 1
            glyphs[k] = {"id": f"L{i:02}G{len(line['occurrences'])+1:02}", "text": letter}
            line["occurrences"].append(glyphs[k])
            zones[top:bottom][column[top:bottom]] = k
            if i == 4 and len(line["occurrences"]) == 1:
                for ch, y1, y2 in [("崇", 97, 236), ("山", 236, 308)]:
                    k += 1
                    glyphs[k] = {"id": f"L04G{k-35:02}", "text": ch, "mark": "右旁小字，依讀序列入"}
                    line["occurrences"].append(glyphs[k])
                    zones[y1:y2, 3531:3615] = k
    assert len(lines) == 28
    keys = {g["id"]: k for k,g in glyphs.items()}
    # Projections across adjacent column limits and the right-hand interline.
    for x,y,w,h,key in [(3531,97,84,139,"L04G02"),(3531,236,84,72,"L04G03"),
                        (203,1046,40,40,"L28G08"),(590,1192,35,24,"L25G09"),
                        (328,325,151,82,"L26G03"),(327,1340,16,65,"L27G12"),
                        (1531,367,24,22,"L17G03")]:
        zones[y:y+h,x:x+w] = keys[key]
    return zones, glyphs, lines


def measure(plate):
    # Red-channel optical contrast suppresses vermilion stamps. Estimate the
    # paper locally, with a floor to avoid fitting the large cancellation.
    red = plate[:, :, 2].astype(np.float32)
    paper = cv.GaussianBlur(cv.dilate(cv.GaussianBlur(red, (5, 5), 1.2),
                                     cv.getStructuringElement(cv.MORPH_RECT, (55, 55))),
                            (55, 55), 14).clip(161, 191)
    density = (paper - red - 20) / (paper - 20 - 32)
    density *= np.clip(1.1 - (red - plate[:, :, 1] - 20) / 60, 0, 1)
    # Select coherent marks, then retain a soft edge. No hole filling.
    seeds = density > .48
    n, ids, stats, _ = cv.connectedComponentsWithStats(seeds.astype(np.uint8))
    keep = stats[:, 4] >= 4
    keep[0] = False
    core = keep[ids]
    halo = cv.dilate(core.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    alpha = np.rint(255 * np.clip(density, 0, 1)).astype(np.uint8)
    alpha[~halo | (density < .105)] = 0
    return core, alpha


def extract(verbose=False):
    source, plate = read_plate()
    zones, glyphs, lines = layout(plate.shape)
    core, alpha = measure(plate)
    # Assign a detached dot or projecting tip as a whole. Large intersections
    # are left at the annotated boundary until reviewed separately.
    n, ids = cv.connectedComponents(core.astype(np.uint8))
    labels = zones.copy()
    for j, sl in enumerate(ndi.find_objects(ids), 1):
        mask = ids[sl] == j
        values, count = np.unique(zones[sl][mask], return_counts=True)
        if len(count) == 1:
            continue
        major = values[np.argmax(count)]
        if sorted(count)[-2] < max(28, min(118, count.max() * .18)):
            labels[sl][mask] = major
        elif verbose:
            print(sl[1].start, sl[0].start, {glyphs.get(k, {'text':'-'})['text']:int(c)
                                           for k,c in zip(values,count)})
    # Soft boundary pixels go to the nearest selected core, once only.
    _, idx = cv.distanceTransformWithLabels((~core).astype("uint8"), cv.DIST_L2, 5,
                                            labelType=cv.DIST_LABEL_PIXEL)
    owners = np.r_[0, labels[core]][idx]
    owners[alpha == 0] = 0
    # Reject isolated flecks far from any substantial component of this glyph.
    for k, sl in enumerate(ndi.find_objects(owners), 1):
        mask = owners[sl] == k
        _, cc, stats, _ = cv.connectedComponentsWithStats(mask.astype("uint8"))
        strong = mask & (stats[:,4][cc] >= 65)
        far = cv.distanceTransform((~strong).astype("uint8"), cv.DIST_L2, 3) > 16
        owners[sl][mask & far & (stats[:,4][cc] < 30)] = 0
    alpha[owners == 0] = 0
    for k, sl in enumerate(ndi.find_objects(owners), 1):
        assert sl is not None, glyphs[k]
        y, x = sl
        glyphs[k]["box"] = [x.start, y.start, x.stop-x.start, y.stop-y.start]
    for line in lines:
        boxes = [g["box"] for g in line["occurrences"]]
        x = min(b[0] for b in boxes)
        y = min(b[1] for b in boxes)
        line["box"] = [x, y, max(b[0]+b[2] for b in boxes)-x, max(b[1]+b[3] for b in boxes)-y]
    return source, plate, lines, glyphs, owners, alpha


def proof(plate, owners, alpha):
    out = np.full_like(plate, 249)
    out[owners % 2 == 1] = [58, 40, 25]
    out[(owners > 0) & (owners % 2 == 0)] = [154, 80, 0]
    return np.rint(249 + (out.astype(float) - 249) * alpha[:, :, None]/255).astype(np.uint8)


if __name__ == "__main__":
    _, p, lines, glyphs, owners, alpha = extract(True)
    print("entries", len(glyphs), "pixels", np.count_nonzero(owners))
    cv.imwrite("review.png", proof(p, owners, alpha))
