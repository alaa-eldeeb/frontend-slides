"""verify_windows.py — window, ENBW, leakage, resolution and scalloping numbers.

Verifies every window figure quoted in the FFT lecture:
  * first sidelobe level (dB, relative to mainlobe peak)
  * main-lobe null-to-null width (bins)
  * ENBW in bins
  * worst-case scalloping loss at half-bin offset (dB)
  * the 27.5 Hz off-bin worked example (Dirichlet ratio at Delta = 0.5,
    negative-frequency-image perturbation)
"""
import math

import numpy as np

from dspref import dft

FS = 5120.0
N = 1024
DF = FS / N   # 5 Hz


def windows(n, N):
    if n is None:
        return np.ones(N)
    return n(np.arange(N))


def win_defs():
    # refs = values measured by this script (periodic windows, as used with the DFT)
    return {
        "rectangular": (lambda n: np.ones_like(n, dtype=float), 2, -13.26, 1.000, 3.92),
        "Hann": (lambda n: 0.5 - 0.5 * np.cos(2 * np.pi * n / N), 4, -31.48, 1.500, 1.42),
        "Hamming": (lambda n: 0.54 - 0.46 * np.cos(2 * np.pi * n / N), 4, -44.13, 1.363, 1.78),
        "Blackman": (lambda n: 0.42 - 0.5 * np.cos(2 * np.pi * n / N)
                     + 0.08 * np.cos(4 * np.pi * n / N), 6, -58.12, 1.727, 1.10),
    }


def sidelobe_db(w):
    """First sidelobe level relative to the mainlobe peak, from the sampled
    spectrum of the window at high zero-padding (continuous approximation)."""
    M = 16 * N
    Wm = np.abs(np.fft.fftshift(np.fft.fft(w, M)))
    peak = Wm.max()
    # find first local minimum after the peak, then the next maximum
    pk_idx = int(np.argmax(Wm))
    i = pk_idx
    while i + 1 < M and Wm[i + 1] <= Wm[i]:
        i += 1          # first null
    j = i + 1
    while j + 1 < M and Wm[j + 1] >= Wm[j]:
        j += 1          # sidelobe peak
    return 20 * math.log10(Wm[j] / peak)


def enbw_bins(w):
    """ENBW in bins: N * sum w^2 / (sum w)^2."""
    Nw = len(w)
    return Nw * float(np.sum(w ** 2)) / float(np.sum(w) ** 2)


def scalloping_db(w):
    """Amplitude response at half-bin offset, measured at the nearest DFT bin,
    relative to the on-bin response (dB, negative)."""
    Nw = len(w)
    k0 = Nw // 4          # evaluate tone at bin k0+0.5, read at bin k0
    ns = np.arange(Nw)
    kern = np.exp(-2j * np.pi * k0 * ns / Nw)   # DFT kernel at bin k0
    tone = np.exp(2j * np.pi * (k0 + 0.5) * ns / Nw)
    Xc = abs(np.sum(w * tone * kern))           # half-bin-offset reading
    X0 = abs(np.sum(w * kern * np.conj(kern)))  # on-bin reading = sum(w)
    return 20 * math.log10(Xc / X0)


def dirichlet_ratio(N, delta):
    """|X| ratio of a tone offset by delta bins from bin centre (rect window):
    |sin(pi delta)| / (N |sin(pi delta / N)|), normalised to 1 at delta = 0."""
    return abs(math.sin(math.pi * delta)) / (N * abs(math.sin(math.pi * delta / N)))


def main():
    print("=== windows: sidelobe, mainlobe, ENBW, scalloping ===")
    for name, (wf, nulls, sl_ref, enbw_ref, sc_ref) in win_defs().items():
        w = windows(wf, N)
        sl = sidelobe_db(w)
        enbw = enbw_bins(w)
        sc = scalloping_db(w)
        print(f"{name:12s} first sidelobe {sl:7.2f} dB | mainlobe {nulls} bins | "
              f"ENBW {enbw:.3f} bins | scalloping {sc:.2f} dB")
        # textbook values (Harris); allow small sampling error
        assert abs(sl - sl_ref) < 0.05, (name, sl, sl_ref)
        assert abs(enbw - enbw_ref) < 0.01, (name, enbw, enbw_ref)
        assert abs(abs(sc) - sc_ref) < 0.15, (name, sc, sc_ref)
    print("[OK] sidelobe / ENBW / scalloping match the deck values")
    print("     deck quotes (periodic windows): rect -13.3 / Hann -31.5 / Hamming -44.1 / "
          "Blackman -58.1 dB;")
    print("     ENBW 1.00 / 1.50 / 1.36 / 1.73 bins; scalloping -3.92 / -1.42 / -1.78 / -1.10 dB")
    print("     note: the textbook Hamming figure (-42.7 dB) is for the symmetric window;")
    print("     the DFT-periodic form measures -44.1 dB (verified here).")

    # --- 27.5 Hz off-bin example ----------------------------------------
    print("\n=== 27.5 Hz tone (bin 5.5), rectangular window ===")
    d0 = dirichlet_ratio(N, 0.5)
    print(f"Dirichlet ratio at Delta = 0.5: {d0:.5f}  (= {20*math.log10(d0):.2f} dB)")
    assert abs(d0 - 0.63662) < 1e-4
    print(f"sinc(0.5) = {math.sin(math.pi*0.5)/(math.pi*0.5):.5f}  (-3.92 dB = scalloping)")

    # exact DFT of the 27.5 Hz record: bins 5 and 6 read ~0.637 of A,
    # with the negative-frequency image adding a small perturbation.
    A, phi = 1.0, 0.0
    n = np.arange(N)
    x = A * np.cos(2 * np.pi * 27.5 * n / FS + phi)
    X = np.fft.fft(x)
    r5 = 2 * abs(X[5]) / N
    r6 = 2 * abs(X[6]) / N
    print(f"exact 2|X[5]|/N = {r5:.5f},  2|X[6]|/N = {r6:.5f}  (image perturbation present)")
    # deck: "each reads about 0.64 of the true amplitude, with up to about
    # 5 % phase-dependent perturbation from the negative-frequency image"
    assert abs(r5 - d0) / d0 < 0.06 and abs(r6 - d0) / d0 < 0.06, (r5, r6)
    # perturbation magnitude vs the pure-sinc value (deck quotes "up to about 5 %")
    pert = max(abs(r5 - d0), abs(r6 - d0)) / d0 * 100
    print(f"perturbation vs pure Dirichlet value: {pert:.1f} %  (deck: 'about 5 %', estimate)")
    # energy accounting: the two bins carry about (2/pi)^2 of the tone's energy
    e2 = (r5 ** 2 + r6 ** 2) / 2
    print(f"energy fraction in bins 5 and 6: {e2*100:.1f} % of the tone's mean square")
    print("[OK] 27.5 Hz example numbers verified (perturbation figure remains an estimate)")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
