"""A towelling headband (a tennis player's sweatband) fitted round a built fighter's head and hair, added to a themed
costume's overlay as its own part (js/charloader.js loadOutfitData: a part the approved fighter does not have is added).

Round the head at the forehead's height (tilted, higher at the back, as it is worn), every few degrees: how far out the
skin is there and how far out his hair reaches (most of its strands: a few stray curls are left poking out, as on a
real head of curly hair), the band laid just over that, smoothed round. In front, where the forehead is bare, it sits
on the skin. A band 4 cm tall and 9 mm thick with rounded edges, two thin stripes (the polo's green and navy), carried
by the head bone like the hair.
usage: python3 headband.py <approved char dir> <costume overlay dir> [green r,g,b] [navy r,g,b]
       (e.g. assets/chars/dani assets/chars/dani/tenis)"""
import json, os, sys

import numpy as np

import meshfmt

TALL = 0.04       # m
THICK = 0.009     # m
TILT = 0.016      # m higher at the back than at the front
ABOVE = 0.042     # m: its middle over the eyes' line, in front
N = 128           # round the head


def _ang(pts, cx, cz):
    return np.arctan2(pts[:, 0] - cx, pts[:, 2] - cz) % (2 * np.pi), np.hypot(pts[:, 0] - cx, pts[:, 2] - cz)


def main(char, overlay, stripes=((0.1, 0.45, 0.25), (0.05, 0.1, 0.3))):
    meta, parts = meshfmt.load(char)
    names = [p['name'] for p in meta['parts']]
    bones = meta['bones']
    bi = {b['name']: i for i, b in enumerate(bones)}
    head = bi['head']
    eye_y = (bones[bi['eye.L']]['head'][1] + bones[bi['eye.R']]['head'][1]) / 2
    Hs = parts[names.index('head')]['position'].astype(np.float64)
    Hr = parts[names.index('hair')]['position'].astype(np.float64)
    y0 = eye_y + ABOVE
    # the head's centre at that height (the skin's ring there)
    ring = Hs[np.abs(Hs[:, 1] - y0) < 0.012]
    cx, cz = (ring[:, 0].max() + ring[:, 0].min()) / 2, (ring[:, 2].max() + ring[:, 2].min()) / 2
    th = np.linspace(0, 2 * np.pi, N, endpoint=False)
    # (0 is straight ahead (+z), going round to his left (+x))
    dirs = np.stack([np.sin(th), np.cos(th)], 1)
    yc = y0 + TILT * (1 - np.cos(th)) / 2           # the band's middle height round the head
    # round the head: the skin's radius at the band's bottom and top edges (it hugs the head: a cone, sloping with the
    # forehead), and whether there is hair under it there
    r_lo, r_hi, hairy = np.zeros(N), np.zeros(N), np.zeros(N)
    T3 = parts[names.index('head')]['index'].reshape(-1, 3)
    A, B, C = Hs[T3[:, 0]], Hs[T3[:, 1]], Hs[T3[:, 2]]

    def radius(i, y):
        """How far out the skin is at angle i and height y: a ray out from the head's axis against its triangles."""
        o = np.array([cx, y, cz]); d = np.array([dirs[i, 0], 0.0, dirs[i, 1]])
        e1, e2 = B - A, C - A
        pv = np.cross(d, e2); det = (e1 * pv).sum(1)
        ok = np.abs(det) > 1e-12
        inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
        tv_ = o - A
        u = (tv_ * pv).sum(1) * inv
        qv = np.cross(tv_, e1)
        v = (qv @ d) * inv
        t = (e2 * qv).sum(1) * inv
        hit = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0)
        return t[hit].max() if hit.any() else 0.0
    ha, hr = _ang(Hr, cx, cz)
    for i in range(N):
        # (the foremost of a few heights near each edge: the band rests on the bumps)
        r_lo[i] = max(radius(i, yc[i] + h) for h in (-TALL / 2, -TALL / 2 + 0.005, -TALL / 2 + 0.01))
        r_hi[i] = max(radius(i, yc[i] + h) for h in (TALL / 2 - 0.01, TALL / 2 - 0.005, TALL / 2))
        # (how thick the hair is there over the skin: where the hairline's first strands lie flat on the forehead the
        # band sits on the skin)
        dh = np.abs((ha - th[i] + np.pi) % (2 * np.pi) - np.pi) < 0.07
        hy = np.abs(Hr[:, 1] - yc[i]) < TALL / 2
        if (dh & hy).sum() > 20:
            thick = np.median(hr[dh & hy]) - radius(i, yc[i])
            hairy[i] = np.clip((thick - 0.002) / 0.004, 0, 1)
    for arr in (r_lo, r_hi):
        miss = arr <= 0
        if miss.all():
            sys.exit('the head was not found round the band')
        arr[miss] = np.interp(np.where(miss)[0], np.where(~miss)[0], arr[~miss], period=N)
    # the hair under it pressed flat: a few millimetres of it between the band and the skin
    gap = 0.0022 + 0.0028 * hairy
    for _ in range(4):
        gap = 0.25 * np.roll(gap, 1) + 0.5 * gap + 0.25 * np.roll(gap, -1)
    for arr in (r_lo, r_hi):
        for _ in range(3):
            arr[:] = np.maximum(0.25 * np.roll(arr, 1) + 0.5 * arr + 0.25 * np.roll(arr, -1), arr - 0.001)
    print(f'  band: skin {r_lo.min() * 100:.1f}-{r_lo.max() * 100:.1f} cm round, hair under it over {hairy.mean() * 100:.0f}% of the way round')

    def inner(k, h):
        """The band's inner face's radius at angle index k (array ok), height h over its middle."""
        t = np.clip((h + TALL / 2) / TALL, 0, 1)
        return r_lo[k] * (1 - t) + r_hi[k] * t + gap[k]
    # its cross-section: inner face, rounded bottom edge, outer face (in steps, for the stripes), rounded top edge
    rr = THICK / 2
    prof = []
    for a in np.linspace(np.pi, 1.5 * np.pi, 4):
        prof.append((rr + rr * np.cos(a), -TALL / 2 + rr + rr * np.sin(a)))
    for a in np.linspace(1.5 * np.pi, 2 * np.pi, 4)[1:]:
        prof.append((THICK - rr + rr * np.cos(a), -TALL / 2 + rr + rr * np.sin(a)))
    edges = sorted({-0.009, -0.0088, -0.0042, -0.004, 0.004, 0.0042, 0.0088, 0.009})
    for h in edges:
        prof.append((THICK, h))
    for a in np.linspace(0, 0.5 * np.pi, 4):
        prof.append((THICK - rr + rr * np.cos(a), TALL / 2 - rr + rr * np.sin(a)))
    for a in np.linspace(0.5 * np.pi, np.pi, 4)[1:]:
        prof.append((rr + rr * np.cos(a), TALL / 2 - rr + rr * np.sin(a)))
    prof = np.array(prof)
    M = len(prof)
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([prof, prof[:1]]), axis=0), axis=1))]
    tv = seg[:M] / seg[-1]
    P, Nn, UV = [], [], []
    for i in range(N + 1):
        k = i % N
        d = np.array([dirs[k, 0], 0, dirs[k, 1]])
        slope = (r_hi[k] - r_lo[k]) / TALL
        for j in range(M):
            off, h = prof[j]
            rad = inner(k, h) + off
            P.append([cx + d[0] * rad, yc[k] + h, cz + d[2] * rad])
            # (normal: the profile's outward direction, leant with the cone, turned round the head)
            pn = prof[(j + 1) % M] - prof[j - 1]
            pn = np.array([pn[0] + slope * pn[1], pn[1]])
            nn = np.array([pn[1], -pn[0]]); nn /= np.linalg.norm(nn) + 1e-9
            Nn.append(d * nn[0] + np.array([0, 1, 0]) * nn[1])
            UV.append([i / N * 6, tv[j]])
    P = np.array(P, np.float32); Nn = np.array(Nn, np.float32); UV = np.array(UV, np.float32)
    # the stripes: vertex colours (white towelling, a green and a navy line round the outer face)
    col = np.ones((len(P), 3), np.float32) * 0.92
    rel = np.tile(prof[:, 1], N + 1)
    outer = np.tile(prof[:, 0] > THICK - 1e-6, N + 1)
    for (lo, hi), c in zip(((0.0041, 0.0089), (-0.0089, -0.0041)), stripes):
        col[outer & (rel > lo - 1e-6) & (rel < hi + 1e-6)] = c
    tris = []
    for i in range(N):
        for j in range(M):
            a, b = i * M + j, i * M + (j + 1) % M
            c_, d_ = (i + 1) * M + (j + 1) % M, (i + 1) * M + j
            tris += [[a, d_, c_], [a, c_, b]]
    tris = np.array(tris, np.uint32)
    # (wound so that each face looks the way its normals do: the cloth material darkens the faces seen from behind)
    fn = np.cross(P[tris[:, 1]] - P[tris[:, 0]], P[tris[:, 2]] - P[tris[:, 0]])
    if ((fn * Nn[tris].mean(1)).sum(1) < 0).mean() > 0.5:
        tris = tris[:, [0, 2, 1]]
    si = np.zeros((len(P), 4), np.uint16); si[:, 0] = head
    sw = np.zeros((len(P), 4), np.float32); sw[:, 0] = 1
    # his hair, pressed under the band: inside its height drawn in under its outer face, just above and below it
    # rising out of it at 45 degrees (the hair the band holds down puffs out over and under it)
    hk = np.round(ha / (2 * np.pi) * N).astype(int) % N
    ycv = y0 + TILT * (1 - np.cos(ha)) / 2
    dh = Hr[:, 1] - ycv
    lim = inner(hk, np.clip(dh, -TALL / 2, TALL / 2)) + THICK - 0.0015 + np.maximum(np.abs(dh) - TALL / 2, 0) * 1.0
    new_r = np.minimum(hr, lim)
    moved = new_r < hr - 1e-5
    Hn = Hr.copy()
    Hn[:, 0] = cx + np.sin(ha) * new_r
    Hn[:, 2] = cz + np.cos(ha) * new_r
    print(f'  hair: {moved.sum()} of {len(Hr)} vertices pressed in, by {((hr - new_r)[moved]).max() * 1000 if moved.any() else 0:.0f} mm at most')
    om, op = meshfmt.load(overlay)
    keep = [i for i, p in enumerate(om['parts']) if p['name'] not in ('headband', 'hair')]
    om['parts'] = [om['parts'][i] for i in keep]; op = [op[i] for i in keep]
    lin = lambda c: [float(v) ** 2.2 for v in c]
    om['parts'].append(dict(name='headband', mat=dict(type='cloth', color=[1.0, 1.0, 1.0], vertexColors=True, roughness=0.97,
                                                       sheen=0.6, sheenColor=lin((0.9, 0.9, 0.9)))))
    op.append(dict(position=P, normal=Nn, uv=UV, skinIndex=si, skinWeight=sw, index=tris.reshape(-1, 1),
                   color=np.array([lin(c) for c in col], np.float32)))
    # (the costume's own copy of his hair: its picture's path one folder further up)
    hp = {k: v for k, v in meta['parts'][names.index('hair')].items() if k == 'name' or k == 'mat'}
    hp['mat'] = {k: ('../' + v if isinstance(v, str) and v.startswith('../') else v) for k, v in hp['mat'].items()}
    ha_ = dict(parts[names.index('hair')]); ha_['position'] = Hn.astype(np.float32)
    om['parts'].append(hp); op.append(ha_)
    meshfmt.save(overlay, om, op, quantized=True)
    print(f'{overlay}: headband ({len(P)} vertices) and his hair under it')


if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) < 2:
        sys.exit(__doc__)
    main(a[0], a[1])
