"""verify_counts.py — every operation count quoted in the FFT lecture.

Units are distinguished exactly as the revised deck does:
  * butterflies .............. (N/2) log2 N
  * twiddle multiplications .. one per butterfly
      - multiplier-free twiddles: W = 1 and W = -j
      - genuinely complex multiplies: the rest
  * complex additions ......... 2 per butterfly
  * real flops ................ complex mult = 6, complex add = 2
  * direct DFT: N^2 complex mult, N(N-1) complex adds, 6N^2 + 2N(N-1) real flops
  * one radix-2 split: 2(N/2)^2 + N/2 complex mults

Counts are derived from the stage structure, not quoted from literature.
"""
import math


def counts(N):
    stages = int(math.log2(N))
    butterflies = (N // 2) * stages
    # twiddle occurrences per stage s (2^s-point butterflies): N/2^s butterflies
    # per group, one twiddle W_{2^s}^j each, j = 0 .. 2^{s-1}-1, per N/2^s groups.
    w1 = wj = 0
    for s in range(1, stages + 1):
        groups = N // (2 ** s)
        w1 += groups                       # j = 0 -> W = 1
        if s >= 2:
            wj += groups                   # j = 2^{s-2} -> W = -j
    genuine = butterflies - w1 - wj
    cadd = 2 * butterflies
    real_flops = 6 * butterflies + 2 * cadd   # 10 per butterfly
    direct_cmul = N * N
    direct_cadd = N * (N - 1)
    direct_real = 6 * direct_cmul + 2 * direct_cadd
    one_split = 2 * (N // 2) ** 2 + N // 2
    return dict(butterflies=butterflies, w1=w1, wj=wj, genuine=genuine,
                cadd=cadd, real_flops=real_flops,
                direct_cmul=direct_cmul, direct_cadd=direct_cadd,
                direct_real=direct_real, one_split=one_split,
                ratio_cmul=direct_cmul / butterflies,
                ratio_real=direct_real / real_flops)


def show(N):
    c = counts(N)
    print(f"--- N = {N} ---")
    print(f"  butterflies (N/2 log2 N)      : {c['butterflies']}")
    print(f"  twiddle multiplications        : {c['butterflies']}  "
          f"(W=1: {c['w1']}, W=-j: {c['wj']}, genuinely complex: {c['genuine']})")
    print(f"  complex additions              : {c['cadd']}")
    print(f"  real flops (6 mult + 2 add)    : {c['real_flops']}")
    print(f"  direct: complex mult  N^2      : {c['direct_cmul']}")
    print(f"  direct: complex adds  N(N-1)   : {c['direct_cadd']}")
    print(f"  direct: real flops             : {c['direct_real']}")
    print(f"  one split: complex mults N^2/2+N/2 : {c['one_split']}")
    print(f"  ratios  direct/fft: complex {c['ratio_cmul']:.1f}x, real flops {c['ratio_real']:.1f}x")
    return c


def main():
    print("=== FFT operation counts ===")
    c8 = show(8)
    c1024 = show(1024)

    assert c8["butterflies"] == 12 and c8["cadd"] == 24
    assert c8["w1"] == 7 and c8["wj"] == 3 and c8["genuine"] == 2
    print("[OK] N=8: 12 butterflies, 24 adds, exactly 2 genuinely complex multiplies")

    assert c1024["butterflies"] == 5120 and c1024["cadd"] == 10240
    assert c1024["w1"] == 1023 and c1024["wj"] == 511
    assert c1024["genuine"] == 3586          # = 5120 - 1023 - 511
    print("[OK] N=1024: 5120 butterflies, 10240 adds, 3586 genuinely complex multiplies")

    assert c1024["direct_cmul"] == 1048576 and c1024["direct_cadd"] == 1047552
    assert c1024["direct_real"] == 8386560
    print("[OK] direct N=1024: 1 048 576 complex mult, 1 047 552 complex adds, 8 386 560 real flops")

    assert c1024["real_flops"] == 51200
    assert abs(c1024["ratio_cmul"] - 204.8) < 1e-9
    assert abs(c1024["ratio_real"] - 163.8) < 1e-9
    print("[OK] radix-2 real flops 51 200; ratios 204.8 (complex mult) and 163.8 (real flops)")

    assert c8["one_split"] == 36 and c8["direct_cmul"] == 64
    print("[OK] one split at N=8: 2(N/2)^2+N/2 = 36 vs 64 complex mults")

    # trivial-twiddle cross-check for N=8 against the flow-graph story
    assert c8["genuine"] == 2 and c8["w1"] + c8["wj"] == 10
    print("[OK] N=8 flow graph: 10 multiplier-free twiddles, 2 genuine")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
