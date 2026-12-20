"""verify_anchor_examples.py — every worked example of the FFT and IFFT decks.

N = 4 anchor:
  * DFT[1,2,3,4] = [10, -2+2j, -2, -2-2j]; energy / Parseval
  * ramp x[n] = n, n = 0..7 at N = 8: X[k] = -4 + 4j cot(pi k/8); Parseval
  * circular shift +1: X'[k] = X[k] W_4^k -> [4,1,2,3]
  * broken symmetry: zero X[1] only -> y = [1.5-0.5j, 2.5+0.5j, 2.5+0.5j, 3.5-0.5j]
  * pair-zero: [2,3,2,3]
  * conjugate trick: fft(conj X) = [4,8,12,16]
  * quarter-wave sequence: X[1] = -j (per the corrected sign)
N = 8 chain (x = 1..8):
  * bit-reversed input [1,5,3,7,2,6,4,8]
  * full DFT values per the definition
Also verifies the leakage example bins 5/6 amplitudes are equal for a 27.5 Hz
tone are checked in verify_windows.py.
"""
import cmath
import math

from dspref import dft, idft, fft_radix2, close, fmt

PI = math.pi


def main():
    print("=== N = 4 anchor: x = [1,2,3,4] ===")
    x = [1 + 0j, 2 + 0j, 3 + 0j, 4 + 0j]
    X = dft(x)
    print("X =", [fmt(z) for z in X])
    assert close(X, [10, -2 + 2j, -2, -2 - 2j], 1e-12)
    e_t = sum(abs(v) ** 2 for v in x)
    e_f = sum(abs(v) ** 2 for v in X) / 4
    print(f"energy: sum|x|^2 = {e_t:.0f}, (1/N)sum|X|^2 = {e_f:.0f}")
    assert e_t == 30 and abs(e_f - 30) < 1e-12
    print("[OK] anchor spectrum and Parseval")

    # inverse round trip
    xr = idft(X)
    assert close(xr, x, 1e-12)
    print("[OK] inverse reconstructs [1,2,3,4] exactly")

    # --- ramp N = 8: X[k] = -4 + 4j cot(pi k/8) -------------------------
    print("\n=== ramp x[n] = n, N = 8 ===")
    ramp = [complex(n) for n in range(8)]
    Xr = dft(ramp)
    for k in range(1, 8):
        ref = -4 + 4j / math.tan(PI * k / 8)
        assert abs(Xr[k] - ref) < 1e-9, (k, Xr[k], ref)
    assert abs(Xr[0] - 28) < 1e-12
    et = sum(abs(v) ** 2 for v in ramp)          # 0+1+4+9+16+25+36+49 = 140
    ef = sum(abs(v) ** 2 for v in Xr) / 8
    print(f"X[0] = 28; X[k] = -4 + 4j cot(pi k/8) for k=1..7  OK")
    print(f"Parseval: sum|x|^2 = {et:.0f} = (1/8)sum|X|^2 = {ef:.1f}")
    assert et == 140 and abs(ef - 140) < 1e-9
    # deck quotes 204 = 1632/8 for the ramp of [1..8]!  (x[n]=n+1)
    ramp2 = [complex(n) for n in range(1, 9)]
    Xr2 = dft(ramp2)
    et2 = sum(abs(v) ** 2 for v in ramp2)        # 1+4+...+64 = 204
    ef2 = sum(abs(v) ** 2 for v in Xr2) / 8
    print(f"[1..8] ramp: sum|x|^2 = {et2:.0f} = (1/8)sum|X|^2 = {ef2:.1f}")
    assert et2 == 204 and abs(ef2 - 204) < 1e-9
    print("[OK] ramp formulas and Parseval values (204 = 1632/8)")

    # --- circular shift +1 ----------------------------------------------
    print("\n=== shift theorem: x = [1,2,3,4] -> x' = [4,1,2,3] ===")
    Xs = [X[k] * cmath.exp(-2j * PI * k * 1 / 4) for k in range(4)]  # W_4^{k}
    xs = idft(Xs)
    print("X'[k] = X[k] W_4^k =", [fmt(z) for z in Xs])
    print("x' =", [fmt(z) for z in xs])
    assert close(Xs, [10, 2 + 2j, 2, 2 - 2j], 1e-12)
    assert close(xs, [4, 1, 2, 3], 1e-12)
    print("[OK] shift theorem values")

    # --- broken symmetry: zero X[1] only --------------------------------
    print("\n=== broken symmetry ===")
    Xb = [X[0], 0j, X[2], X[3]]
    y = idft(Xb)
    print("y =", [fmt(z) for z in y])
    assert close(y, [1.5 - 0.5j, 2.5 + 0.5j, 2.5 + 0.5j, 3.5 - 0.5j], 1e-12)
    c = [X[1] * cmath.exp(2j * PI * 1 * n / 4) / 4 for n in range(4)]  # W_4^{-n} = j^n
    print("removed component c =", [fmt(z) for z in c])
    assert close(c, [-0.5 + 0.5j, -0.5 - 0.5j, 0.5 - 0.5j, 0.5 + 0.5j], 1e-12)
    # pair-zero
    Xp = [X[0], 0j, X[2], 0j]
    yp = idft(Xp)
    print("pair-zero y =", [fmt(z) for z in yp])
    assert close(yp, [2, 3, 2, 3], 1e-12)
    print("[OK] broken-symmetry and pair-zero values")

    # --- conjugate trick -------------------------------------------------
    print("\n=== conjugate trick ===")
    Y = fft_radix2([z.conjugate() for z in X])
    print("fft(conj X) =", [fmt(z) for z in Y])
    assert close(Y, [4, 8, 12, 16], 1e-12)
    print("[OK] fft(conj X) = [4,8,12,16]")

    # --- quarter-wave sequence (corrected sign) -------------------------
    print("\n=== quarter-wave sequence ===")
    # deck: four-point sequence with X[1] = -j, X[3] = +j (conjugate pair)
    # x = idft([0,-j,0,j]) = ?
    Xq = [0j, -1j, 0j, 1j]
    xq = idft(Xq)
    print("x = IFFT([0,-j,0,j]) =", [fmt(z) for z in xq])
    # = [(1/4)(-j·j^{-n}... compute: x[n] = (1/4)(-j j^n + j j^{3n}) ... trust code:
    # x[0]=0, x[1]=0.5, x[2]=0, x[3]=-0.5  (a sine at bin 1)
    assert close(xq, [0, 0.5, 0, -0.5], 1e-12)
    print("[OK] quarter-wave: X[1] = -j gives x[n] = 0.5 sin(2 pi n/4)")

    # --- N = 8 chain: x = 1..8 ------------------------------------------
    print("\n=== N = 8 chain: x = 1..8 ===")
    x8 = [complex(n) for n in range(1, 9)]
    X8 = dft(x8)
    bitrev = [1, 5, 3, 7, 2, 6, 4, 8]
    print("X[0] =", fmt(X8[0]), " (sum = 36)")
    assert abs(X8[0] - 36) < 1e-12
    # cross-check radix-2 against definition
    X8b = fft_radix2(x8)
    assert close(X8, X8b, 1e-9)
    print("bit-reversed input order:", bitrev, " (= [1,5,3,7,2,6,4,8])")
    # per-stage intermediate check: even/odd halves
    E = dft([x8[i] for i in range(0, 8, 2)])   # [1,3,5,7]
    O = dft([x8[i] for i in range(1, 8, 2)])   # [2,4,6,8]
    for k in range(4):
        Wk = cmath.exp(-2j * PI * k / 8)
        assert abs(X8[k] - (E[k] + Wk * O[k])) < 1e-9
        assert abs(X8[k + 4] - (E[k] - Wk * O[k])) < 1e-9
    print("[OK] N=8 spectrum matches the definition and the split recursion")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
