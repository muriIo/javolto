# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "opencv-python-headless", "pillow", "pillow-heif"]
# ///
"""Turn the Monopoly scans and photos into the images and models the app uses.

    uv run scripts/assets/monopoly.py [board|money|cards|pawns|buildings ...]

Reads assets-source/monopoly, writes assets/monopoly. With no arguments it does everything.
The corner and outline coordinates below belong to these exact photos and scans:
after replacing a source file, measure them again.
The HEIC photos are not in the repository because they record where they were taken, so "cards" and
"pawns" only work on a computer that has them.
"""
import json
import struct
import sys
from pathlib import Path

import cv2
import numpy as np
import pillow_heif
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets-source/monopoly"
OUT = ROOT / "assets/monopoly"


def save(name, image, quality=85):
    """Write WebP. Only pixels are written, so the photos' GPS position is left behind."""
    code = cv2.COLOR_BGRA2RGBA if image.shape[2] == 4 else cv2.COLOR_BGR2RGB
    path = OUT / f"{name}.webp"
    Image.fromarray(cv2.cvtColor(image, code)).save(path, quality=quality, method=6)
    print(f"{path.relative_to(ROOT)}  {image.shape[1]}x{image.shape[0]}  {path.stat().st_size // 1024} KB")


def photo(path):
    pillow_heif.register_heif_opener()
    image = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    return cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)


def flatten(image, corners, size, inset=0):
    """Straighten the four corners (top-left, top-right, bottom-right, bottom-left)."""
    w, h = size
    i = inset
    target = np.float32([[-i, -i], [w + i, -i], [w + i, h + i], [-i, h + i]])
    matrix = cv2.getPerspectiveTransform(np.float32(corners), target)
    return cv2.warpPerspective(image, matrix, size, flags=cv2.INTER_AREA)


def from_above(folder, longest=4600):
    """Render a scan from straight above, which joins up its cut-up texture."""
    v, vt, faces = [], [], []
    for line in next((SRC / folder).glob("*.obj")).read_text().splitlines():
        p = line.split()
        if not p:
            continue
        if p[0] == "v":
            v.append([float(x) for x in p[1:4]])
        elif p[0] == "vt":
            vt.append([float(x) for x in p[1:3]])
        elif p[0] == "f":
            faces.append([[int(n) - 1 for n in c.split("/")[:2]] for c in p[1:4]])
    v, vt = np.array(v), np.array(vt)
    texture = cv2.imread(str(SRC / folder / "tex_u1_v1_diffuse.jpg"))
    th, tw = texture.shape[:2]
    low, high = v.min(0), v.max(0)
    scale = longest / max(high[0] - low[0], high[2] - low[2])
    w, h = (int((high[a] - low[a]) * scale) + 2 for a in (0, 2))
    xy = ((v[:, [0, 2]] - low[[0, 2]]) * scale).astype(np.float32)
    uv = np.stack([vt[:, 0] * tw, (1 - vt[:, 1]) * th], 1).astype(np.float32)
    height = v[:, 1].astype(np.float32)
    top = np.full((h, w), -1e9, np.float32)
    mu, mv = np.full((h, w), -1, np.float32), np.full((h, w), -1, np.float32)
    for face in np.array(faces):
        a, b, c = xy[face[:, 0]]
        area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(area) < 1e-6:
            continue
        x0, y0 = (int(min(a[i], b[i], c[i])) for i in (0, 1))
        x1, y1 = (min(int(max(a[i], b[i], c[i])) + 2, m) for i, m in ((0, w), (1, h)))
        x = np.arange(x0, x1, dtype=np.float32)[None]
        y = np.arange(y0, y1, dtype=np.float32)[:, None]
        l1 = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area
        l2 = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area
        l0 = 1 - l1 - l2
        z = l0 * height[face[0, 0]] + l1 * height[face[1, 0]] + l2 * height[face[2, 0]]
        box = (slice(y0, y1), slice(x0, x1))
        hit = (l0 >= -1e-3) & (l1 >= -1e-3) & (l2 >= -1e-3) & (z > top[box])
        ta, tb, tc = uv[face[:, 1]]
        top[box][hit] = z[hit]
        mu[box][hit] = (l0 * ta[0] + l1 * tb[0] + l2 * tc[0])[hit]
        mv[box][hit] = (l0 * ta[1] + l1 * tb[1] + l2 * tc[1])[hit]
    return cv2.remap(texture, mu - 0.5, mv - 0.5, cv2.INTER_LINEAR, borderValue=(0, 0, 0))


def board():
    # The scan is a quarter turn off: start from its bottom-left so "Ponto de Partida" is bottom-right.
    corners = [[18, 4458], [20, 32], [4454, 38], [4452, 4460]]
    save("board", flatten(from_above("board"), corners, (4096, 4096)), quality=80)


# Notes as they lie in the scan: value -> (left, top, right, bottom) of a box around it.
NOTES = {
    10: (960, 30, 1700, 1350), 5: (2040, 40, 2760, 1370),
    1: (0, 1660, 720, 3020), 500: (980, 1570, 1730, 2930), 100: (2020, 1620, 2750, 2970),
    20: (960, 3150, 1720, 4560), 50: (2020, 3190, 2750, 4550),
}


def fitted_corners(mask):
    """Corners from lines fitted along the middle of each side, ignoring curled corners."""
    contours = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]
    outline = max(contours, key=cv2.contourArea)
    box = cv2.boxPoints(cv2.minAreaRect(outline))
    points, lines = outline[:, 0].astype(float), []
    for i in range(4):
        a, side = box[i], box[(i + 1) % 4] - box[i]
        length = np.linalg.norm(side)
        side = side / length
        along = (points - a) @ side
        away = np.abs((points - a) @ np.array([-side[1], side[0]]))
        near = (along > 0.15 * length) & (along < 0.85 * length) & (away < 0.04 * length + 12)
        lines.append(cv2.fitLine(points[near].astype(np.float32), cv2.DIST_HUBER, 0, 0.01, 0.01).ravel())
    corners = []
    for i in range(4):
        p, q = lines[i - 1], lines[i]
        t = np.linalg.solve([[p[0], -q[0]], [p[1], -q[1]]], [q[2] - p[2], q[3] - p[3]])
        corners.append([p[2] + t[0] * p[0], p[3] + t[0] * p[1]])
    corners = np.array(corners)
    s, d = corners.sum(1), corners[:, 0] - corners[:, 1]
    return corners[s.argmin()], corners[d.argmax()], corners[s.argmax()], corners[d.argmin()]


def closed(mask, size):
    return cv2.morphologyEx(mask.astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((size, size), np.uint8))


def money():
    scan = from_above("money")
    for value, (x0, y0, x1, y1) in NOTES.items():
        crop = scan[y0:y1, x0:x1]
        tl, tr, br, bl = fitted_corners(closed(cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)[..., 2] > 150, 31))
        if value == 20:  # this end was curled up in the scan
            bl, br = bl + (tl - bl) * 0.045, br + (tr - br) * 0.045
        save(f"note-{value}", flatten(crop, [bl, tl, tr, br], (1000, 520), inset=16))


def cards():
    # Each photo has the Cofre card on the left and the Sorte card on the right.
    for side, number in (("jail-free", 2151), ("back", 2152)):
        image = photo(SRC / f"lucky-out-of-prison/IMG_{number}.HEIC")
        middle = image.shape[1] // 2
        for deck, half in (("chest", image[:, :middle]), ("chance", image[:, middle:])):
            hue, saturation, light = cv2.split(cv2.cvtColor(half, cv2.COLOR_BGR2HSV))
            corners = fitted_corners(closed((hue < 45) & (saturation > 70) & (light > 140), 61))
            w, h, r = 1200, 770, 40
            alpha = np.zeros((h, w), np.uint8)
            cv2.rectangle(alpha, (r, 0), (w - r, h), 255, -1)
            cv2.rectangle(alpha, (0, r), (w, h - r), 255, -1)
            for x in (r, w - r - 1):
                for y in (r, h - r - 1):
                    cv2.circle(alpha, (x, y), r, 255, -1, cv2.LINE_AA)
            save(f"card-{side}-{deck}", np.dstack([flatten(half, corners, (w, h), inset=8), alpha]))


# Pawn -> (box in a 1500 px wide copy of the photo, turn in degrees, outline traced by hand
# in a copy of that box whose longest side is 1000 px).
PAWNS = {
    "cat": ((120, 515, 332, 710), 38, "505,90 520,60 548,50 572,62 578,95 572,118 598,145 605,165 650,165 690,180 695,200 675,228 640,245 610,262 580,295 545,300 560,325 560,345 600,385 650,440 700,495 745,535 755,548 800,535 835,500 835,450 850,410 880,388 915,385 935,400 930,430 900,465 900,520 880,570 830,610 760,635 700,685 650,712 640,735 610,752 600,770 560,815 510,850 465,862 430,845 402,805 405,782 440,780 480,785 512,760 512,700 490,665 495,640 450,615 410,580 390,572 340,600 290,635 240,647 205,630 178,600 190,580 230,582 260,585 300,550 340,515 320,510 250,530 190,548 110,540 70,515 50,490 65,475 110,485 200,465 270,440 295,400 305,350 345,295 385,255 405,215 400,170 425,130 470,105 500,100"),
    "dog": ((464, 468, 664, 612), -2, "205,62 235,55 262,75 300,110 340,155 390,200 430,228 500,238 640,235 760,238 790,225 797,185 815,162 840,168 865,205 870,240 895,270 905,330 890,390 880,420 910,455 918,500 918,560 938,580 938,612 920,630 850,632 828,615 830,545 790,510 735,468 720,464 680,485 600,503 520,507 430,498 395,515 350,570 330,620 315,645 240,650 220,635 218,605 205,590 210,575 240,555 250,470 270,420 280,360 275,315 240,293 200,300 180,320 155,345 130,345 100,320 82,285 70,265 100,235 150,200 158,145 205,115 203,85"),
    "hat": ((780, 436, 930, 598), 0, "440,78 520,88 600,118 650,145 700,178 760,225 810,280 845,335 858,400 856,480 845,560 825,650 795,720 740,790 660,860 580,915 500,942 440,948 370,935 290,895 200,825 130,745 85,650 66,560 72,490 90,410 105,330 145,240 210,160 300,102 370,82"),
    "car": ((1044, 430, 1280, 568), 14.5, "50,170 80,135 140,112 165,80 190,58 240,55 300,65 325,75 340,95 400,108 440,128 520,135 590,155 640,178 700,195 760,212 840,212 880,235 900,265 935,295 942,330 935,390 915,440 890,455 870,480 855,515 820,530 790,542 730,538 685,522 668,505 660,492 620,480 540,455 440,425 340,395 250,398 190,397 130,380 92,350 102,305 95,285 70,255 50,210"),
    "sack": ((322, 876, 482, 1042), 0, "500,72 590,90 660,95 730,115 765,165 805,205 835,270 835,305 800,340 795,385 830,430 865,480 890,530 900,600 890,670 865,730 850,800 800,850 740,885 660,918 560,938 470,942 370,930 270,905 190,870 130,820 90,750 66,660 75,570 110,490 170,425 240,375 290,340 300,300 275,235 255,215 290,160 350,130 410,95 450,85"),
    "penguin": ((564, 820, 692, 1016), 0, "300,80 350,65 400,75 430,105 443,160 443,220 470,275 500,355 530,440 560,520 585,585 592,640 580,705 545,712 525,770 485,845 500,870 540,900 543,930 500,938 430,932 350,942 250,938 170,930 100,928 92,908 130,895 145,870 135,825 120,760 112,705 75,700 60,650 68,600 95,535 135,460 165,390 190,320 225,250 245,205 245,150 265,105"),
    "thimble": ((722, 824, 870, 992), 29, "520,80 560,70 610,72 670,90 730,125 785,180 815,240 820,300 800,360 775,440 745,520 715,600 700,660 680,730 665,790 650,840 640,880 605,915 560,905 490,905 420,875 330,815 230,755 160,710 105,650 66,600 75,575 100,540 145,525 155,495 200,420 260,350 310,290 370,220 430,150 480,105"),
    "duck": ((1122, 800, 1296, 960), 0, "560,65 620,85 660,115 692,165 702,215 740,225 800,232 850,226 868,240 855,280 840,300 780,315 710,340 698,368 760,385 820,420 870,470 905,520 930,590 928,670 900,770 850,790 780,815 700,835 600,845 480,850 380,843 300,815 250,780 180,720 110,630 85,560 62,470 60,410 100,420 150,455 200,485 260,495 310,465 370,435 440,400 420,365 385,310 365,250 365,190 385,140 430,95 490,72"),
}


def pawns():
    image = photo(SRC / "paws-house-hotel/IMG_2149.HEIC")
    k = image.shape[1] / 1500
    for name, (box, turn, outline) in PAWNS.items():
        x0, y0, x1, y1 = (int(b * k) for b in box)
        crop = image[y0:y1, x0:x1]
        zoom = 1000 / max(crop.shape[:2])
        crop = cv2.resize(crop, None, fx=zoom, fy=zoom, interpolation=cv2.INTER_CUBIC)
        points = np.array([[int(n) for n in p.split(",")] for p in outline.split()], float)
        for _ in range(3):  # cut the corners repeatedly, which turns the outline into curves
            after = np.roll(points, -1, axis=0)
            points = np.stack([0.75 * points + 0.25 * after, 0.25 * points + 0.75 * after], 1).reshape(-1, 2)
        mask = np.zeros(crop.shape[:2], np.uint8)
        cv2.fillPoly(mask, [points.round().astype(np.int32)], 255)
        # Pull the edge in slightly and soften it.
        soft = cv2.GaussianBlur(mask, (0, 0), 6).astype(np.float32)
        alpha = np.clip((soft - 150) * 5, 0, 255).astype(np.uint8)
        # Chrome has no colour of its own: drop the tints it reflected from the room.
        grey = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        tinted = cv2.merge([cv2.convertScaleAbs(grey, alpha=a, beta=8) for a in (1.08, 1.05, 1.02)])
        size = 1500
        matrix = cv2.getRotationMatrix2D((crop.shape[1] / 2, crop.shape[0] / 2), turn, 1)
        matrix[:, 2] += [size / 2 - crop.shape[1] / 2, size / 2 - crop.shape[0] / 2]
        turned = cv2.warpAffine(tinted, matrix, (size, size), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        alpha = cv2.warpAffine(alpha, matrix, (size, size), flags=cv2.INTER_LINEAR)
        x, y, w, h = cv2.boundingRect((alpha > 8).astype(np.uint8))
        piece = np.dstack([turned, alpha])[y:y + h, x:x + w]
        shrink = 512 / max(w, h)
        save(f"pawn-{name}", cv2.resize(piece, None, fx=shrink, fy=shrink, interpolation=cv2.INTER_AREA))


def building(name, colour, length, depth, height, wall):
    """A box with a pitched roof that overhangs the walls. Outside sizes in metres, base at y=0."""
    end, over, thick = 0.0002, 0.0006, 0.0010
    l, w, ridge = length / 2 - end, depth / 2 - over, height - thick
    slope = (ridge - wall) / w
    eave = wall - slope * over
    walls = [(-w, 0), (w, 0), (w, wall), (0, ridge - thick / 2), (-w, wall)]
    roof = [(-w - over, eave), (0, ridge), (w + over, eave), (w + over, eave + thick), (0, ridge + thick), (-w - over, eave + thick)]
    positions, normals = [], []

    def add(*corners):
        p = np.array(corners, float)
        n = np.cross(p[1] - p[0], p[2] - p[0])
        n /= np.linalg.norm(n)
        for i in range(1, len(p) - 1):
            positions.extend([p[0], p[i], p[i + 1]])
            normals.extend([n] * 3)

    def prism(profile, half, caps):
        for (z0, y0), (z1, y1) in zip(profile, profile[1:] + profile[:1]):
            add((-half, y0, z0), (-half, y1, z1), (half, y1, z1), (half, y0, z0))
        for cap in caps:  # convex pieces, so a simple fan is enough
            add(*[(half, profile[i][1], profile[i][0]) for i in reversed(cap)])
            add(*[(-half, profile[i][1], profile[i][0]) for i in cap])

    prism(walls, l, [[0, 1, 2, 3, 4]])
    prism(roof, l + end, [[0, 1, 4, 5], [1, 2, 3, 4]])
    p, n = np.array(positions, "<f4"), np.array(normals, "<f4")
    linear = [((c / 255 + 0.055) / 1.055) ** 2.4 for c in colour]
    gltf = {
        "asset": {"version": "2.0", "generator": "scripts/assets/monopoly.py"},
        "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": name}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1}, "material": 0}]}],
        "materials": [{"name": "plastic", "pbrMetallicRoughness": {
            "baseColorFactor": [*linear, 1], "metallicFactor": 0, "roughnessFactor": 0.4}}],
        "buffers": [{"byteLength": p.nbytes + n.nbytes}],
        "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": p.nbytes, "target": 34962},
                        {"buffer": 0, "byteOffset": p.nbytes, "byteLength": n.nbytes, "target": 34962}],
        "accessors": [{"bufferView": 0, "componentType": 5126, "count": len(p), "type": "VEC3",
                       "min": p.min(0).tolist(), "max": p.max(0).tolist()},
                      {"bufferView": 1, "componentType": 5126, "count": len(n), "type": "VEC3"}],
    }
    text = json.dumps(gltf).encode()
    text += b" " * (-len(text) % 4)
    data = p.tobytes() + n.tobytes()
    path = OUT / f"{name}.glb"
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(data))
                     + struct.pack("<I4s", len(text), b"JSON") + text
                     + struct.pack("<I4s", len(data), b"BIN\0") + data)
    print(f"{path.relative_to(ROOT)}  {len(p) // 3} triangles  {path.stat().st_size} bytes")


def buildings():
    # Length and height measured with a ruler; depth and wall height judged from the photo.
    building("house", (58, 160, 92), length=0.010, depth=0.008, height=0.008, wall=0.0050)
    building("hotel", (222, 38, 52), length=0.020, depth=0.012, height=0.013, wall=0.0085)


if __name__ == "__main__":
    steps = {f.__name__: f for f in (board, money, cards, pawns, buildings)}
    OUT.mkdir(parents=True, exist_ok=True)
    for step in sys.argv[1:] or steps:
        steps[step]()
