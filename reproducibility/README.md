# Reproducibility folder — DSP lecture numerical verification

Every worked number in `FFT_Lecture.html` and `IFFT_Lecture.html` (second
revision) is checked by a script in this folder. The scripts use **direct
O(N²) DFT/IDFT implementations** (`dspref.py`) as the reference, so results are
compared against the *definition*, not against a library. `verify_normalisation.py`
additionally cross-checks a plain radix-2 FFT and `numpy.fft` against the direct
transform.

## The defined vibration dataset

`machine_record.py` defines THE machine record used by the FFT lecture
(reconciliation of the conflicting frequency sets):

| f (Hz) | bin | A current (g) | A commissioning (g) | phase (rad) | role |
|--------|-----|---------------|---------------------|-------------|------|
| 25     | 5   | 0.30          | 0.30                | 0.0         | shaft 1x |
| 65     | 13  | 0.09          | 0.012               | 1.1         | sideband 90−25 |
| 90     | 18  | 0.36          | 0.032               | 0.3         | bearing tone BPFO |
| 115    | 23  | 0.09          | 0.012               | −0.6        | sideband 90+25 |
| 250    | 50  | 0.12          | 0.12                | 0.2         | fan |

Record: N = 1024, f_s = 5120 Hz, Δf = 5 Hz, T = 200 ms. All tones on bin
centres. The 27/63/90/126/252 Hz set is not used: it cannot sit on the 5 Hz
grid of this record (bins 5.4/12.6/25.2/50.4). Machine-readable copies:
`machine_record_current.csv`, `machine_record_commissioning.csv`.

## Scripts

| script | verifies |
|--------|----------|
| `machine_record.py` | dataset bins/amplitudes, +21.0 dB growth, RMS values, writes the CSVs |
| `verify_ofdm.py` | the rebuilt N = 4 OFDM example end to end |
| `verify_counts.py` | butterflies / complex mults / adds / real flops at N = 8 and 1024 |
| `verify_sampling.py` | frequency-grid table, 100/900 Hz aliasing figure, 2048@8 kHz example |
| `verify_windows.py` | sidelobe levels, mainlobe widths, ENBW, scalloping, 27.5 Hz example |
| `verify_anchor_examples.py` | all N = 4 and N = 8 worked examples of both decks |
| `verify_convolution.py` | circular/linear convolution, OLA/OLS, cost rows, interpolation |
| `verify_normalisation.py` | three conventions, Parseval, round trip vs direct DFT/IDFT, 4 % overhead |

Run all: `python3 run_all.py` (needs `numpy`; nothing else).

## MATLAB mirrors

`matlab/` contains `.m` translations of the OFDM, machine-record, counts and
convolution verifications for courses that use MATLAB instead of Python.

## Figures

The lecture figures are hand-authored SVGs (in `../build/deck.js`). Their data
arrays are checked against these scripts; the corrected figure data are:
spectrum stems [25, 65, 90, 115, 250] Hz with amplitudes [0.30, 0.09, 0.36,
0.09, 0.12] g; case-spectra baseline [0.012, 0.032, 0.012] g at [65, 90, 115]
Hz. The noise-floor stems sit on the 5 Hz bin grid (illustrative floor only —
the worked record is noise-free).
