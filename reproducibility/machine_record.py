"""machine_record.py — THE defined vibration dataset of the FFT lecture.

Reconciliation of the conflicting vibration frequency sets
(27/63/90/126/252 Hz vs 25/65/90/115/250 Hz): the lecture now uses ONE
explicitly defined record, given by the component table below. Every amplitude,
bin assignment, RMS value and dB figure quoted in the lectures is computed here.

Record: N = 1024 samples, f_s = 5120 Hz, T = 200 ms, delta-f = 5 Hz exactly.
All five tones lie ON bin centres, so the rectangular-window spectrum recovers
each amplitude exactly (2|X[k]|/N for interior bins).

Rejected set: 27/63/90/126/252 Hz does not sit on the 5 Hz grid of the stated
record (bins 5.4 / 12.6 / 18 / 25.2 / 50.4) and cannot be reconciled with it;
it is not used anywhere in the revised material.

Two states of the same record are used:
  * 'current'        — the 340-hour record (fault present)
  * 'commissioning'  — the baseline (90 Hz line at 0.032 g, sidebands at 0.012 g)
"""
import csv
import math

from dspref import dft, fmt

FS = 5120.0
N = 1024
DF = FS / N          # 5.0 Hz
T = N / FS           # 0.2 s

# (freq Hz, bin, amplitude g [current], amplitude g [commissioning], phase rad, role)
COMPONENTS = [
    (25.0,  5,  0.30, 0.30,  0.0,  "shaft 1x (running speed)"),
    (65.0,  13, 0.09, 0.012, 1.1,  "lower sideband 90-25"),
    (90.0,  18, 0.36, 0.032, 0.3,  "bearing tone BPFO"),
    (115.0, 23, 0.09, 0.012, -0.6, "upper sideband 90+25"),
    (250.0, 50, 0.12, 0.12,  0.2,  "fan"),
]


def record(state="current"):
    """Sample the defined record. state: 'current' or 'commissioning'."""
    idx_amp = 2 if state == "current" else 3
    x = [0.0] * N
    for (f, k, A, A0, phi, _role) in COMPONENTS:
        A_use = (A, A0)[state == "commissioning"]
        w = 2.0 * math.pi * f / FS
        for n in range(N):
            x[n] += A_use * math.cos(w * n + phi)
    return x


def amplitude_at_bin(x, k):
    """One-sided amplitude reading at interior bin k: 2|X[k]|/N."""
    X = dft([complex(v) for v in x])
    return 2.0 * abs(X[k]) / N


def rms(x):
    return math.sqrt(sum(v * v for v in x) / len(x))


def main():
    print("=== machine record: defined dataset ===")
    print(f"f_s = {FS:.0f} Hz, N = {N}, T = {T*1e3:.0f} ms, delta-f = {DF:.1f} Hz")
    print("freq   bin  A_current  A_commission  role")
    for (f, k, A, A0, phi, role) in COMPONENTS:
        print(f"{f:5.0f}  {k:3d}   {A:6.3f} g   {A0:7.3f} g    {role}")

    # --- bin assignment is exact: f = k * delta-f -------------------------
    for (f, k, *_rest) in COMPONENTS:
        assert abs(f - k * DF) < 1e-12, f"{f} Hz is not on bin {k}"
    print("\n[OK] every tone lies exactly on its bin")

    # --- amplitude recovery from the DFT (current state) ------------------
    x = record("current")
    print("\nrecovered amplitudes 2|X[k]|/N (current):")
    ok = True
    for (f, k, A, *_rest) in COMPONENTS:
        Arec = amplitude_at_bin(x, k)
        match = abs(Arec - A) < 1e-9
        ok &= match
        print(f"  bin {k:3d} ({f:5.0f} Hz): defined {A:.3f} g, recovered {Arec:.9f} g  "
              f"{'OK' if match else 'MISMATCH'}")
    assert ok
    print("[OK] every amplitude is recovered exactly (noise-free record)")

    # --- baseline vs current: the +21 dB claim ---------------------------
    xb = record("commissioning")
    A90_now = amplitude_at_bin(x, 18)
    A90_base = amplitude_at_bin(xb, 18)
    grow = 20.0 * math.log10(A90_now / A90_base)
    print(f"\n90 Hz line: {A90_base:.3f} g (commissioning) -> {A90_now:.3f} g (340 h)")
    print(f"growth = 20 log10({A90_now:.3f}/{A90_base:.3f}) = {grow:.1f} dB")
    assert abs(A90_now - 0.36) < 1e-9 and abs(A90_base - 0.032) < 1e-9
    assert abs(grow - 21.02) < 0.01
    print(f"[OK] growth {grow:.2f} dB = +21.0 dB quoted in the deck")

    # --- RMS values (for the instructor guide) ---------------------------
    print(f"\nRMS(current)      = {rms(x):.4f} g")
    print(f"RMS(commissioning)= {rms(xb):.4f} g")
    print(f"RMS ratio         = {20*math.log10(rms(x)/rms(xb)):.2f} dB")

    # --- write the dataset files ----------------------------------------
    with open("machine_record_current.csv", "w", newline="") as fh:
        wcsv = csv.writer(fh)
        wcsv.writerow(["n", "t_s", "x_g"])
        for n, v in enumerate(x):
            wcsv.writerow([n, f"{n/FS:.9f}", f"{v:.12f}"])
    with open("machine_record_commissioning.csv", "w", newline="") as fh:
        wcsv = csv.writer(fh)
        wcsv.writerow(["n", "t_s", "x_g"])
        for n, v in enumerate(xb):
            wcsv.writerow([n, f"{n/FS:.9f}", f"{v:.12f}"])
    print("\n[OK] wrote machine_record_current.csv, machine_record_commissioning.csv")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
