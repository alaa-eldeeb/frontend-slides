"""dspref.py — reference DFT/IDFT implementations for verification.

Direct O(N^2) DFT/IDFT (engineering convention: forward unscaled, inverse 1/N)
plus a plain radix-2 FFT used only to cross-check library output. Every
verification script in this folder imports this module so that all numbers in
the two lecture decks are checked against the *definition*, not against a
library.

Convention (shared by both lectures):
    X[k] = sum_n x[n] W_N^{kn},      W_N = exp(-j 2 pi / N)
    x[n] = (1/N) sum_k X[k] W_N^{-kn}
"""
import cmath
import math

PI = math.pi


def dft(x):
    """Direct DFT per the definition. x: list of complex. Returns list."""
    N = len(x)
    W = cmath.exp(-2j * PI / N)
    return [sum(x[n] * W ** ((k * n) % N) for n in range(N)) for k in range(N)]


def idft(X):
    """Direct inverse DFT per the definition (carries 1/N)."""
    N = len(X)
    W = cmath.exp(2j * PI / N)          # W_N^{-1}
    return [(1.0 / N) * sum(X[k] * W ** ((k * n) % N) for k in range(N))
            for n in range(N)]


def fft_radix2(x):
    """Iterative radix-2 DIT FFT (same numbers as dft, for cross-checks)."""
    N = len(x)
    assert N & (N - 1) == 0, "N must be a power of two"
    # bit-reverse copy
    bits = N.bit_length() - 1
    a = [x[int(f"{i:0{bits}b}"[::-1], 2)] for i in range(N)]
    size = 2
    while size <= N:
        half = size // 2
        Wstep = cmath.exp(-2j * PI / size)
        for start in range(0, N, size):
            w = 1 + 0j
            for j in range(half):
                u = a[start + j]
                v = a[start + j + half] * w
                a[start + j] = u + v
                a[start + j + half] = u - v
                w *= Wstep
        size *= 2
    return a


def ifft_radix2(X):
    """IFFT via the conjugate trick: conj(FFT(conj(X)))/N. Returns list."""
    N = len(X)
    Y = fft_radix2([z.conjugate() for z in X])
    return [z.conjugate() / N for z in Y]


def close(a, b, tol=1e-9):
    """Compare two complex sequences element-wise."""
    if len(a) != len(b):
        return False
    return all(abs(u - v) <= tol for u, v in zip(a, b))


def fmt(z, nd=4):
    """Readable complex format."""
    re, im = z.real, z.imag
    re = 0.0 if abs(re) < 5e-13 else re
    im = 0.0 if abs(im) < 5e-13 else im
    if im == 0.0:
        return f"{re:.{nd}f}"
    if re == 0.0:
        return f"{im:.{nd}f}j"
    sign = "+" if im > 0 else "-"
    return f"{re:.{nd}f} {sign} {abs(im):.{nd}f}j"
