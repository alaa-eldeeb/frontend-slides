"""run_all.py — run every verification script in order. Exit code 0 only if all
scripts print ALL CHECKS PASSED."""
import subprocess
import sys

SCRIPTS = [
    "machine_record.py",
    "verify_ofdm.py",
    "verify_counts.py",
    "verify_sampling.py",
    "verify_windows.py",
    "verify_anchor_examples.py",
    "verify_convolution.py",
    "verify_normalisation.py",
]


def main():
    failed = []
    for s in SCRIPTS:
        print(f"\n########## {s} ##########")
        r = subprocess.run([sys.executable, s], capture_output=True, text=True)
        print(r.stdout[-2000:])
        if r.returncode != 0 or "ALL CHECKS PASSED" not in r.stdout:
            failed.append(s)
            print(r.stderr[-2000:])
    print("\n########## SUMMARY ##########")
    if failed:
        print("FAILED:", ", ".join(failed))
        sys.exit(1)
    print(f"ALL {len(SCRIPTS)} SCRIPTS PASSED")


if __name__ == "__main__":
    main()
