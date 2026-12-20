"""verify_ofdm.py — the N = 4 OFDM worked example, rebuilt.

Rebuilt exactly as instructed:
  * X = [1, -1, 1, 1]  ->  x = IFFT(X) = [0.5, -0.5j, 0.5, 0.5j]
  * h = [1, 0.5j], zero-padded to N = 4; H computed directly from the DFT
  * cyclic prefix = LAST TWO samples of x
  * channel output, received spectrum and equalisation computed consistently

All values below are exact in halves and quarters. The script checks every
number quoted in the IFFT lecture (§9) and the exercise 10 answer.
"""
from dspref import dft, idft, close, fmt

X = [1 + 0j, -1 + 0j, 1 + 0j, 1 + 0j]

def main():
    print("=== OFDM N = 4 worked example (rebuilt) ===")
    print("X =", [fmt(z) for z in X])

    # --- transmitter: x = IFFT(X) ---------------------------------------
    x = idft(X)
    print("x = IFFT(X) =", [fmt(z) for z in x])
    assert close(x, [0.5, -0.5j, 0.5, 0.5j], 1e-12), "x mismatch"
    # constant modulus, PAPR = 1 for this symbol
    mags = [abs(z) for z in x]
    assert all(abs(m - 0.5) < 1e-12 for m in mags)
    print("[OK] x = [0.5, -0.5j, 0.5, 0.5j]; |x[n]| = 0.5 for all n (PAPR = 1)")

    # --- cyclic prefix from the LAST TWO samples of x -------------------
    cp = [x[2], x[3]]
    s = cp + x
    print("CP (last two samples) =", [fmt(z) for z in cp])
    print("s =", [fmt(z) for z in s])
    assert close(s, [0.5, 0.5j, 0.5, -0.5j, 0.5, 0.5j], 1e-12), "s mismatch"
    print("[OK] s = [0.5, 0.5j, 0.5, -0.5j, 0.5, 0.5j]")

    # --- channel h = [1, 0.5j] zero-padded to N = 4; H = DFT(h) ---------
    h = [1 + 0j, 0.5j, 0 + 0j, 0 + 0j]
    H = dft(h)
    print("h (zero-padded) =", [fmt(z) for z in h])
    print("H = DFT(h)     =", [fmt(z) for z in H])
    assert close(H, [1 + 0.5j, 1.5, 1 - 0.5j, 0.5], 1e-12), "H mismatch"
    print("[OK] H = [1+0.5j, 1.5, 1-0.5j, 0.5]")

    # --- channel: linear convolution of s with h, then discard CP -------
    # y_lin has length 6+2-1 = 7
    yl = [0j] * (len(s) + 1)
    for n in range(len(s)):
        yl[n] += s[n]              # h[0] = 1
        yl[n + 1] += 0.5j * s[n]   # h[1] = 0.5j
    print("linear channel output =", [fmt(z) for z in yl])
    r = yl[2:6]                    # remove the first 2 (CP) samples
    print("after CP removal  r =", [fmt(z) for z in r])
    assert close(r, [0.25, -0.25j, 0.75, 0.75j], 1e-12), "received block mismatch"
    print("[OK] received block r = [0.25, -0.25j, 0.75, 0.75j]")

    # --- circular convolution check: r = x (x) h over Z_4 ---------------
    circ = [sum(x[m] * h[(n - m) % 4] for m in range(4)) for n in range(4)]
    assert close(circ, r, 1e-12), "circular convolution mismatch"
    print("[OK] r equals the circular convolution x (x) h")

    # --- received spectrum ---------------------------------------------
    Y = dft(r)
    print("Y = DFT(r) =", [fmt(z) for z in Y])
    Yprod = [X[k] * H[k] for k in range(4)]
    assert close(Y, Yprod, 1e-12), "Y != X*H"
    assert close(Y, [1 + 0.5j, -1.5, 1 - 0.5j, 0.5], 1e-12), "Y values mismatch"
    print("[OK] Y = X .* H = [1+0.5j, -1.5, 1-0.5j, 0.5]")

    # --- equalisation ----------------------------------------------------
    Xhat = [Y[k] / H[k] for k in range(4)]
    print("Xhat = Y ./ H =", [fmt(z) for z in Xhat])
    assert close(Xhat, X, 1e-12), "equalisation failed"
    print("[OK] Xhat = [1, -1, 1, 1] = X  (constellation recovered)")

    # --- mean power of x (scaling note of the deck) ----------------------
    p = sum(abs(z) ** 2 for z in x) / 4
    assert abs(p - 0.25) < 1e-12
    print(f"[OK] mean power per sample = sum|x|^2/N = {p:.2f}  (= sum|X|^2/N^2)")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
