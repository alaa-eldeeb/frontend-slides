"""verify_convolution.py — circular/linear convolution, OLA/OLS, cost rows.

Verifies:
  * x=[1,2,3,4] (*) h=[1,-1]: circular N=4 -> [-3,1,1,1]; linear -> [1,1,1,1,-4]
  * circular N = 5 equals linear
  * product route: H = [0,1+j,2,1-j], Y = [0,-4,-4,-4], y = [-3,1,1,1]
  * overlap-add / overlap-save worked example, x = [1..7], h = [1,1]
  * transform-length rule: 1536 + 512 - 1 = 2047 -> N = 2048
  * cost table rows (real multiplications):
        direct L*M ; FFT-based 2.5 N log2 N + 4N + 2N
  * interpolation: X = [0,2,0,2] -> X' -> cos(pi m/4)
"""
import cmath
import math

from dspref import dft, idft, close, fmt


def circ(x, h, N):
    return [sum(x[m] * h[(n - m) % N] for m in range(N)) for n in range(N)]


def lin(x, h):
    L, M = len(x), len(h)
    y = [0j] * (L + M - 1)
    for n in range(L):
        for m in range(M):
            y[n + m] += x[n] * h[m]
    return y


def main():
    x = [1 + 0j, 2 + 0j, 3 + 0j, 4 + 0j]
    h = [1 + 0j, -1 + 0j]

    print("=== circular vs linear: x=[1,2,3,4], h=[1,-1] ===")
    y4 = circ(x, h + [0j, 0j], 4)
    yl = lin(x, h)
    print("circular N=4:", [fmt(z) for z in y4])
    print("linear     :", [fmt(z) for z in yl])
    assert close(y4, [-3, 1, 1, 1], 1e-12)
    assert close(yl, [1, 1, 1, 1, -4], 1e-12)
    y5 = circ(x + [0j], h + [0j] * 3, 5)
    assert close(y5, yl, 1e-12)
    print("[OK] circular [-3,1,1,1] vs linear [1,1,1,1,-4]; N=5 agrees with linear")

    # product route
    H = dft(h + [0j, 0j])
    Y = [X * Hh for X, Hh in zip(dft(x), H)]
    y = idft(Y)
    print("H =", [fmt(z) for z in H], " Y =", [fmt(z) for z in Y])
    assert close(H, [0, 1 + 1j, 2, 1 - 1j], 1e-12)
    assert close(Y, [0, -4, -4, -4], 1e-12)
    assert close(y, [-3, 1, 1, 1], 1e-12)
    print("[OK] product route matches the direct circular sum")

    # --- overlap-add / overlap-save -------------------------------------
    print("\n=== OLA / OLS: x = [1..7], h = [1,1] ===")
    x7 = [complex(i) for i in range(1, 8)]
    h2 = [1 + 0j, 1 + 0j]
    ref = lin(x7, h2)
    print("linear reference:", [fmt(z) for z in ref])
    assert close(ref, [1, 3, 5, 7, 9, 11, 13, 7], 1e-12)

    # overlap-add: blocks of L=4 zero-padded to N=5
    ola = [0j] * 9
    for b, start in enumerate([0, 4]):
        blk = x7[start:start + 4] + [0j] * (5 - len(x7[start:start + 4]))
        ob = circ(blk, h2 + [0j] * 3, 5)
        print(f"  block {b}: {[fmt(z) for z in ob]}")
        for i, v in enumerate(ob):
            ola[start + i] += v
    assert close(ola[:8], ref, 1e-12)
    print("OLA result:", [fmt(z) for z in ola])

    # overlap-save: blocks of N=4, 1-sample overlap, discard first output each
    blocks = [[0j, 1, 2, 3], [3, 4, 5, 6], [6, 7, 0j, 0j]]
    saved = []
    for bi, blk in enumerate(blocks):
        ob = circ([complex(v) for v in blk], h2 + [0j, 0j], 4)
        keep = ob[1:] if bi < 2 else ob[1:3]     # last block has 2 valid outputs
        print(f"  block {bi}: {[fmt(z) for z in ob]} -> keep {[fmt(z) for z in keep]}")
        saved += list(keep)
    assert close(saved, ref, 1e-12)
    print("[OK] overlap-add and overlap-save both reproduce [1,3,5,7,9,11,13,7]")

    # --- transform length ------------------------------------------------
    print("\n=== transform length ===")
    L, M = 1536, 512
    need = L + M - 1
    Nfft = 2048
    print(f"L + M - 1 = {need} -> N = {Nfft}")
    assert need == 2047 and Nfft == 2048
    # small-block row: L=32, M=512
    print("[OK] 1536+512-1 = 2047 -> 2048-point transform")

    # --- cost rows (real multiplications) --------------------------------
    print("\n=== cost rows (real multiplications) ===")
    def fft_cost(N):
        # per block: forward FFT 2.5 N log2 N, product 4N, inverse+scaling 2.5 N log2 N + 2N
        lg = math.log2(N)
        return int(2.5 * N * lg), int(4 * N), int(2.5 * N * lg + 2 * N)
    direct = 1536 * 512
    a, b, c = fft_cost(2048)
    total = a + b + c
    print(f"L=1536 M=512: direct {direct} | N=2048: FFT {a} + product {b} + IFFT {c} = {total} | "
          f"ratio {direct/total:.1f}x")
    assert direct == 786432 and total == 124928
    assert abs(direct / total - 6.296) < 0.01
    print("[OK] L=1536 row: 786 432 vs 124 928 = 6.3x")
    direct2 = 32 * 512
    a2, b2, c2 = fft_cost(1024)          # L+M-1 = 543 -> N = 1024
    total2 = a2 + b2 + c2
    print(f"L=32   M=512: direct {direct2} | N=1024: {total2} | direct wins {total2/direct2:.1f}x")
    assert direct2 == 16384 and total2 == 57344
    cross = total / 512
    print(f"crossover at N=2048 cost: L*512 = {total} -> L ~ {cross:.0f} samples")
    print("[OK] small blocks favour direct convolution; frequency route wins for L >~ 250")
    print("     (the first-generation deck's '16 384 vs 512 = 32x' row was wrong: N = 512")
    print("     cannot hold 543 samples; superseded numbers documented in the correction log)")

    # --- interpolation ----------------------------------------------------
    print("\n=== zero-padded spectrum: X = [0,2,0,2] -> 8-point ===")
    X = [0j, 2 + 0j, 0j, 2 + 0j]
    Xp = [X[0], X[1], X[2], 0j, 0j, 0j, 0j, X[3]]   # split about Nyquist: X[3] -> bin 7
    # scale by 1/N with the ORIGINAL length N = 4 (as the deck states)
    Norig = 4
    M = 8
    xp = [(1.0 / Norig) * sum(Xp[k] * cmath.exp(2j * math.pi * k * m / M)
                              for k in range(M)) for m in range(M)]
    ref = [math.cos(math.pi * m / 4) for m in range(8)]
    print("x' =", [fmt(z) for z in xp])
    for m in range(8):
        assert abs(xp[m].real - ref[m]) < 1e-9 and abs(xp[m].imag) < 1e-9
    # even samples reproduce x = [1,0,-1,0]
    assert abs(xp[0].real - 1) < 1e-9 and abs(xp[2].real - 0) < 1e-9
    assert abs(xp[4].real + 1) < 1e-9 and abs(xp[6].real - 0) < 1e-9
    print("[OK] x'[m] = cos(pi m/4); even samples reproduce [1,0,-1,0]")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
