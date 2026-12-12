"""Small jewellery on a built fighter's face, from the shape of her head (Olsi: a labret stud under the lower lip, a
small silver hoop in her right ear, a small stud in her left one).

The labret: down the middle of the face, the profile of the front of the head (its foremost point every 1.5 mm of
height) from the nose down to the chin: the chin is its lowest bump, the lower lip the bump above it, and the stud
goes a little above the hollow between them, where a labret piercing sits. Carried by the face's own bones (the
skin weights of the head's nearest vertex): it moves with the jaw and the lips.
An ear's lobe: at the ears' height the head is widest at the ears; the lowest point of what sticks out there is the
lobe. A hoop goes through it a few millimetres above its edge and hangs round under it (its circle faces forwards);
a stud sits on the side of the lobe. Both carried by the head bone.
usage: python3 jewelry.py <char dir>     (called by buildchar.py for a fighter with jewelry=dict(...) in people.py)"""
import sys

import numpy as np

import meshfmt


def _torus(c, e1, e2, R, r, nu=40, nv=8):
    """A ring round c in the plane (e1, e2): its points, normals, triangles."""
    n = np.cross(e1, e2)
    P, N, T = [], [], []
    for i in range(nu):
        a = 2 * np.pi * i / nu
        d = np.cos(a) * e1 + np.sin(a) * e2
        for j in range(nv):
            b = 2 * np.pi * j / nv
            o = np.cos(b) * d + np.sin(b) * n
            P.append(c + d * R + o * r); N.append(o)
    for i in range(nu):
        for j in range(nv):
            a_, b_ = i * nv + j, ((i + 1) % nu) * nv + j
            c_, d_ = ((i + 1) % nu) * nv + (j + 1) % nv, i * nv + (j + 1) % nv
            T += [[a_, b_, c_], [a_, c_, d_]]
    return np.array(P), np.array(N), np.array(T)


def _dome(c, n, r, h, nu=20, nv=6):
    """A low dome (a stud's head) on c facing n: radius r, height h; its points, normals, triangles."""
    e1 = np.cross(n, [0.0, 1.0, 0.0]); e1 /= np.linalg.norm(e1) + 1e-9
    e2 = np.cross(n, e1)
    P, N, T = [c + n * h], [n.copy()], []
    for j in range(1, nv + 1):
        t = j / nv * np.pi / 2
        for i in range(nu):
            a = 2 * np.pi * i / nu
            d = np.cos(a) * e1 + np.sin(a) * e2
            P.append(c + d * r * np.sin(t) + n * h * np.cos(t))
            g = d * np.sin(t) / r + n * np.cos(t) / h
            N.append(g / np.linalg.norm(g))
    for i in range(nu):
        T.append([0, 1 + i, 1 + (i + 1) % nu])
    for j in range(1, nv):
        o0, o1 = 1 + (j - 1) * nu, 1 + j * nu
        for i in range(nu):
            a_, b_ = o0 + i, o0 + (i + 1) % nu
            c_, d_ = o1 + (i + 1) % nu, o1 + i
            T += [[a_, d_, c_], [a_, c_, b_]]
    return np.array(P), np.array(N), np.array(T)


def _outwards(P, N, T, centre):
    """Triangles wound so that their faces look away from centre (as their normals do)."""
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    flip = (fn * N[T].mean(1)).sum(1) < 0
    T = T.copy(); T[flip] = T[flip][:, [0, 2, 1]]
    return T


def main(char, labret=True, right='hoop', left='stud'):
    meta, parts = meshfmt.load(char)
    names = [p['name'] for p in meta['parts']]
    # (built again: the jewellery of an earlier run replaced)
    keep = [i for i, n in enumerate(names) if n not in ('labret', 'earrings')]
    meta['parts'] = [meta['parts'][i] for i in keep]; parts = [parts[i] for i in keep]
    names = [p['name'] for p in meta['parts']]
    bones = meta['bones']
    bi = {b['name']: i for i, b in enumerate(bones)}
    eye_y = (bones[bi['eye.L']]['head'][1] + bones[bi['eye.R']]['head'][1]) / 2
    H = parts[names.index('head')]
    V, NV = H['position'].astype(np.float64), H['normal'].astype(np.float64)
    add = []
    if labret:
        # (the profile: where the line x = 0 at each height meets the face's triangles, the foremost hit)
        T3 = H['index'].reshape(-1, 3)
        A, B, C = V[T3[:, 0]], V[T3[:, 1]], V[T3[:, 2]]
        cross0 = (np.minimum(np.minimum(A[:, 0], B[:, 0]), C[:, 0]) <= 0) & (np.maximum(np.maximum(A[:, 0], B[:, 0]), C[:, 0]) >= 0)
        A, B, C = A[cross0], B[cross0], C[cross0]

        def front(y):
            d = (B[:, 1] - C[:, 1]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 1] - C[:, 1])
            d = np.where(np.abs(d) < 1e-12, 1e-12, d)
            l1 = ((B[:, 1] - C[:, 1]) * (0 - C[:, 0]) + (C[:, 0] - B[:, 0]) * (y - C[:, 1])) / d
            l2 = ((C[:, 1] - A[:, 1]) * (0 - C[:, 0]) + (A[:, 0] - C[:, 0]) * (y - C[:, 1])) / d
            l3 = 1 - l1 - l2
            ins = (l1 >= 0) & (l2 >= 0) & (l3 >= 0)
            z = l1 * A[:, 2] + l2 * B[:, 2] + l3 * C[:, 2]
            return z[ins].max() if ins.any() else np.nan
        ys = np.arange(eye_y - 0.13, eye_y - 0.035, 0.001)
        prof = np.array([front(y) for y in ys])
        ok = ~np.isnan(prof); ys, prof = ys[ok], prof[ok]
        prof = np.convolve(np.pad(prof, 1, mode='edge'), [0.25, 0.5, 0.25], 'valid')
        win = (ys > eye_y - 0.125) & (ys < eye_y - 0.075)
        ic = np.argmax(np.where(win, prof, -9))                                       # the chin's point
        iz = ic
        while iz + 1 < len(ys) and prof[iz + 1] <= prof[iz] + 1e-5:                    # up to the hollow under the lip
            iz += 1
        il = iz
        while il + 1 < len(ys) and prof[il + 1] >= prof[il] - 1e-5:                    # up to the lower lip's foremost
            il += 1
        y = ys[iz] + 0.3 * (ys[il] - ys[iz])
        k = np.argmin(np.abs(V[:, 0]) * 4 + np.abs(V[:, 1] - y) + np.abs(V[:, 2] - np.interp(y, ys, prof)))
        c0 = np.array([0.0, y, np.interp(y, ys, prof)])
        n = NV[k] / np.linalg.norm(NV[k])
        c = c0 - n * 0.0004
        P_, N_, T_ = _dome(c, n, 0.0017, 0.0013)
        T_ = _outwards(P_, N_, T_, c - n * 0.01)
        si = np.repeat(H['skinIndex'][k][None], len(P_), 0); sw = np.repeat(H['skinWeight'][k][None], len(P_), 0)
        print(f'  labret: chin {(eye_y - ys[ic]) * 100:.1f} cm under the eyes, lower lip {(eye_y - ys[il]) * 100:.1f}, '
              f'the hollow {(eye_y - ys[iz]) * 100:.1f}, the stud {(eye_y - y) * 100:.1f}')
        add.append(('labret', dict(type='metal', color=[0.06, 0.06, 0.07], roughness=0.3), P_, N_, T_, si, sw))
    hb = bi['head']
    rings = []
    for side, kind in (('R', right), ('L', left)):
        if not kind:
            continue
        s = 1 if side == 'L' else -1                                                  # (+x is her left)
        band = (V[:, 1] > eye_y - 0.07) & (V[:, 1] < eye_y + 0.01) & (s * V[:, 0] > 0)
        xm = (s * V[band, 0]).max()
        ear = band & (s * V[:, 0] > xm - 0.012)
        k = np.where(ear)[0][np.argmin(V[ear, 1])]
        lobe = V[k]
        if kind == 'hoop':
            R_, r_ = 0.0047, 0.0006
            pierce = lobe + np.array([-s * 0.0015, 0.0045, 0.0])
            c = pierce - np.array([0.0, R_, 0.0])
            # (its circle faces forwards, turned a little with the side of the head)
            e1 = np.array([1.0, 0, 0.25 * s]); e1 /= np.linalg.norm(e1)
            P_, N_, T_ = _torus(c, e1, np.array([0.0, 1.0, 0.0]), R_, r_)
            T_ = _outwards(P_, N_, T_, c)
            rings.append((P_, N_, T_, [0.62, 0.62, 0.64]))
        else:
            n = np.array([s * 1.0, -0.2, 0.15]); n /= np.linalg.norm(n)
            c = lobe + np.array([0.0, 0.004, 0.0]) + n * 0.0008
            P_, N_, T_ = _dome(c, n, 0.0019, 0.0016)
            T_ = _outwards(P_, N_, T_, c - n * 0.01)
            rings.append((P_, N_, T_, [0.62, 0.62, 0.64]))
        print(f'  {kind} in the {"left" if s > 0 else "right"} ear: lobe {(eye_y - lobe[1]) * 100:.1f} cm under the eyes, '
              f'{abs(lobe[0]) * 100:.1f} cm out')
    if rings:
        Ps, Ns, Ts, o = [], [], [], 0
        for P_, N_, T_, _ in rings:
            Ps.append(P_); Ns.append(N_); Ts.append(T_ + o); o += len(P_)
        P_ = np.concatenate(Ps); N_ = np.concatenate(Ns); T_ = np.concatenate(Ts)
        si = np.zeros((len(P_), 4), np.uint16); si[:, 0] = hb
        sw = np.zeros((len(P_), 4), np.float32); sw[:, 0] = 1
        add.append(('earrings', dict(type='metal', color=rings[0][3], roughness=0.3), P_, N_, T_, si, sw))
    for name, mat, P_, N_, T_, si, sw in add:
        meta['parts'].append(dict(name=name, mat=mat))
        parts.append(dict(position=P_.astype(np.float32), normal=N_.astype(np.float32), uv=np.zeros((len(P_), 2), np.float32),
                          skinIndex=si.astype(np.uint16), skinWeight=sw.astype(np.float32), index=T_.reshape(-1, 1).astype(np.uint32)))
    meshfmt.save(char, meta, parts, quantized=True)
    print(f'{char}: ' + ', '.join(a[0] for a in add))


if __name__ == '__main__':
    main(sys.argv[1])
