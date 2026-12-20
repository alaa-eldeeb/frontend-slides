"""verify_normalisation.py — conventions, scale factors, round-trip error.

Verifies:
  * tone amplitude readings under the three conventions (N = 1024, A = 1):
      engineering 512 | unitary 16 | forward-scaled 0.5   (60.2 / 30.1 dB between)
  * Parseval identity in the engineering convention
  * round trip ifft(fft(x)) == x to machine precision, vs the DIRECT DFT/IDFT
    (Part 4 requirement: FFT results compared against direct implementations)
  * real-flop overhead of scaling: 2N = 2048 vs 51 200 -> 4 %
"""
import math

import numpy as np

from dspref import dft, idft, fft_radix2, ifft_radix2, close


def main():
    print("=== normalisation: one tone, three conventions (N = 1024, A = 1) ===")
    N = 1024
    k0 = 100
    n = np.arange(N)
    x = np.cos(2 * np.pi * k0 * n / N)          # exactly on bin k0
    X = np.fft.fft(x)
    eng = 2 * abs(X[k0]) / N
    unit = 2 * abs(X[k0]) / math.sqrt(N) / math.sqrt(N) * math.sqrt(N) / math.sqrt(N)
    # cleaner: conventions differ by scale factors on the forward transform
    a_eng = abs(X[k0])                 # forward unscaled: N/2
    a_uni = abs(X[k0]) / math.sqrt(N)  # 1/sqrt(N) forward: sqrt(N)/2
    a_fwd = abs(X[k0]) / N             # 1/N forward: 1/2
    print(f"engineering   |X[k0]|      = {a_eng:.1f}   (A = 2|X|/N = {2*a_eng/N:.1f})")
    print(f"unitary       |X[k0]|      = {a_uni:.1f}")
    print(f"forward-scaled|X[k0]|      = {a_fwd:.3f}")
    assert abs(a_eng - 512) < 1e-9 and abs(a_uni - 16) < 1e-9 and abs(a_fwd - 0.5) < 1e-9
    d1 = 20 * math.log10(a_eng / a_uni)
    d2 = 20 * math.log10(a_uni / a_fwd)
    print(f"differences: {d1:.1f} dB and {d2:.1f} dB")
    assert abs(d1 - 30.103) < 0.01 and abs(d2 - 30.103) < 0.01
    print("[OK] 512 / 16 / 0.5; 30.1 dB per step (60.2 dB end to end)")

    # --- Parseval (engineering) ------------------------------------------
    print("\n=== Parseval ===")
    xr = [complex(v) for v in x]
    Xd = dft(xr)
    et = sum(abs(v) ** 2 for v in xr)
    ef = sum(abs(v) ** 2 for v in Xd) / N
    print(f"sum|x|^2 = {et:.6f} = (1/N)sum|X|^2 = {ef:.6f}")
    assert abs(et - N / 2) < 1e-9 and abs(ef - N / 2) < 1e-9
    print("[OK] engineering-convention Parseval")

    # --- round trip: library FFT vs DIRECT DFT/IDFT ----------------------
    print("\n=== round trip and direct-vs-FFT comparison ===")
    rng = np.random.default_rng(1234)
    for Nt in (8, 16, 1024):
        z = rng.normal(size=Nt) + 1j * rng.normal(size=Nt)
        zl = [complex(v) for v in z]
        Xa = dft(zl)                # direct
        Xb = fft_radix2(zl)         # plain radix-2
        Xc = list(np.fft.fft(z))    # library
        assert close(Xa, Xb, 1e-8), f"direct vs fft mismatch at N={Nt}"
        assert close(Xa, [complex(v) for v in Xc], 1e-8), f"direct vs numpy at N={Nt}"
        zr = idft(Xa)               # direct inverse of the direct transform
        assert close(zr, zl, 1e-9), f"direct round trip failed at N={Nt}"
        zr2 = ifft_radix2(Xb)       # conj-trick inverse
        assert close(zr2, zl, 1e-8), f"fft round trip failed at N={Nt}"
        err = max(abs(u - v) for u, v in zip(zr, zl))
        print(f"  N={Nt:4d}: direct==fft==numpy OK; round-trip max error {err:.2e}")
    print("[OK] FFT results identical to direct DFT/IDFT within 1e-8; "
          "round-trip error of order machine epsilon")
    print("     (the deck quotes the round-trip error as 'order machine epsilon'; "
          "a per-platform figure is measured here, not assumed)")

    # --- scaling overhead -------------------------------------------------
    print("\n=== scaling overhead (real multiplications) ===")
    N = 1024
    scaling = 2 * N
    butterflies_real = 5 * N * int(math.log2(N))
    pct = 100 * scaling / butterflies_real
    print(f"2N = {scaling} vs 5N log2 N = {butterflies_real}  ->  {pct:.1f} %")
    assert scaling == 2048 and butterflies_real == 51200 and abs(pct - 4.0) < 1e-9
    print("[OK] the 1/N pass costs 4 % of the transform in real multiplications")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
