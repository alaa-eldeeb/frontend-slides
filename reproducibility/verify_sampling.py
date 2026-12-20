"""verify_sampling.py — the sampling / aliasing numbers of the FFT lecture.

Checks:
  * the four-system grid table (8 kHz/256, 44.1 kHz/1024, 48 kHz/1024, 5120/1024)
  * the aliasing figure's stated sinusoids: 100 Hz and 900 Hz at f_s = 1000 Hz
    must produce identical sample sequences
  * the IFFT lecture's filtering-grid example: 2048 samples at 8 kHz,
    delta-f = 3.90625 Hz, 5 kHz falls in bin 1280
"""
import math

import numpy as np


def main():
    print("=== frequency-grid table ===")
    rows = [("8 kHz speech", 8000, 256, 31.25, 4000.0),
            ("44.1 kHz audio", 44100, 1024, 43.06640625, 22050.0),
            ("48 kHz audio", 48000, 1024, 46.875, 24000.0),
            ("5120 Hz vibration", 5120, 1024, 5.0, 2560.0)]
    for name, fs, N, df_q, band_q in rows:
        df = fs / N
        band = fs / 2
        print(f"{name:18s} f_s={fs:6d} N={N:4d}  delta-f = {df:.6f} Hz  band 0..{band:.0f} Hz")
        assert abs(df - df_q) < 1e-9, (name, df, df_q)
        assert abs(band - band_q) < 1e-9
    print("[OK] all four grid rows match the deck (44.1 kHz row quoted as 43.07 Hz)")

    # --- aliasing figure: 100 Hz and 900 Hz at f_s = 1000 Hz -------------
    print("\n=== aliasing figure: 100 Hz vs 900 Hz at f_s = 1000 Hz ===")
    n = np.arange(13)                     # 12 ms at 1 kHz
    s100 = np.cos(2 * np.pi * 100 * n / 1000)
    s900 = np.cos(2 * np.pi * 900 * n / 1000)
    err = np.max(np.abs(s100 - s900))
    print(f"max |sample difference| = {err:.2e}")
    assert err < 1e-12
    # also the folded frequency: 900 Hz -> |900 - 1000| = 100 Hz
    folded = abs(900 - 1000 * round(900 / 1000))
    assert folded == 100
    print("[OK] the two curves share every sample; 900 Hz folds to 100 Hz")

    # --- IFFT lecture grid example --------------------------------------
    print("\n=== 2048 samples at 8 kHz (IFFT lecture) ===")
    fs, N = 8000, 2048
    df = fs / N
    k = round(5000 / df)
    print(f"delta-f = {fs}/{N} = {df} Hz; 5000 Hz falls in bin round(5000/{df}) = {k}")
    assert abs(df - 3.90625) < 1e-12
    assert k == 1280
    # its bin centre frequency
    print(f"bin {k} centre = {k*df:.5f} Hz (error {abs(k*df-5000):.4f} Hz)")
    print("[OK] filtering-grid example verified")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
