

# FFT_Lecture (38 pages)


## p1
TANTA UNIVERSITY
FACULTY OF ENGINEERING
ELECTRONICS AND COMMUNICATIONS ENGINEERING
DIGITAL SIGNAL PROCESSING
FFT: Fast Fourier Transform
Why the discrete Fourier transform costs N², which symmetry makes it cost N log N, and how to read the spectrum it
produces. The transform is derived, not quoted; every example is a record an engineer could have measured.
Digital Signal Processing · Tanta University, Faculty of Engineering 1 / 38
Prerequisites: complex numbers, Euler's identity, sampling and the DFT definition.
All signals in this lecture are simulated and labelled as such; the sources are listed on the reference slide
and in the notes.
C O N T E N T S
1. Why an engineer needs the spectrum 3–6
2. Sampling, Euler, phasors, orthogonality 7–10
3. The DFT, defined and interpreted 11–12
4. Reading a spectrum, and its traps 13–17
5. The cost of the direct sum 18–19
6. The even/odd split 20–21
7. The butterfly 22
8. The N = 8 decimation-in-time graph 23
9. Decimation in frequency 24–26
10. Bit reversal and index maps 27
11. The 4-point transform by hand 28
12. The 8-point transform by hand 29
13. Verified against the definition 30
14. One larger record 31
15. Loops, code, and a case study 32–34
16. Fixed point and precision 35
17. Assessment 36–37
18. Synthesis and references 38


## p2
FFT · ORIENTATION
What This Lecture Covers, and in What Order
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 2 / 38
THE ARGUMENT IN FIVE MOVES
1 a record an engineer cannot read in the time domain (3–6)
2 the mathematics that turns it into frequencies (7–11)
3 how to read the result, and where it misleads (12–17)
4 the cost of the direct transform (18–19)
5 the symmetry, the derivation, the graph (20–31)
WHAT YOU WILL BE ABLE TO DO
state the DFT and say what each bin means in Hz and in g
derive the radix-2 decomposition without notes
draw the N = 8 flow graph and count its multiplies
explain why N log N is exact, not approximate
read a spectrum without being misled by it
THE THREE RECORDS USED THROUGHOUT
record rate what it teaches
machine vibration 5 120 Hz tones on bins, harmonics, a fault
voiced sound 8 000 Hz harmonics shaped by formants
[1 … 8] — the algorithm by hand, exactly
One convention, stated once: exponent −j2πkn/N forward, +j2πkn/N and 1/N inverse. Everything
else in the lecture is checked against that line.
WHAT IS ASSUMED
Complex arithmetic, Euler's identity, the sampling theorem and the DFT definition. The DFT itself
is rebuilt from the kernel in slides 9–11, so a student who has seen it once will be comfortable,
and one who has not will not be lost.
IN PRACTICE Every quantitative claim in this lecture is re-derived by a script before the deck is built.
That is why the numbers can be trusted in an examination.


## p3
FFT · ENGINEERING MOTIVATION
A Machine That Will Not Tell You What Is Wrong With It
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 3 / 38
Figure 1. Simulated vibration record, 1 024 samples at 5 120 Hz (200 ms), accelerometer in g. Six
components and broadband noise; nothing in this trace announces which tone belongs to which
mechanical fault.
WHAT THE TIME DOMAIN DOES TELL YOU
That the machine is running, roughly how fast, and that something in the waveform repeats about five
times in 200 ms — a period near 40 ms, which is 25 Hz. It does not tell you whether the 50 Hz content
is twice that, nor whether there is a 90 Hz tone hiding inside the 25 Hz peak.
IN PRACTICE A vibration analyst reads this plot for one second and goes straight to the spectrum. The
reason is not fashion: the faults are at known frequencies, and only the spectrum can put a
number on each one.
THE RECORD, DEFINED
f (Hz) bin k A (g) role if it grows
25 5 1.00 1× running unbalance
50 10 0.60 2× misalignment
75 15 0.25 3× looseness
65 13 0.09 sideband fault
90 18 0.35 BPFO bearing
115 23 0.09 sideband fault
Table 1. The simulated record. f_s = 5 120 Hz, N = 1 024, so one bin is exactly 5 Hz and every tone sits on a
bin — which is why the spectrum will be clean and the amplitudes will come back exactly.
The bearing tone is amplitude-modulated at shaft rate, which is why a fault produces sidebands at 90 ±
25 Hz rather than one line. Noise σ = 0.12 g.


## p4
FFT · ENGINEERING MOTIVATION
The Same 1 024 Numbers, Read as Six Tones
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 4 / 38
Figure 2. One-sided amplitude spectrum of the record of Figure 1: A_k = 2|X[k]|/N for interior bins, |X[0]|/N at DC.
Every tone sits on its bin, so there is no leakage and each amplitude comes back to two decimals.
WHAT CHANGED, AND WHAT DID NOT
No information was added: the spectrum is the same 1 024 numbers in another basis, and it is invertible.
What changed is that the six faults are now six separate numbers, each with a name, a threshold and a
maintenance action.
IN PRACTICE This is the whole argument for the rest of the lecture: the transform is a change of basis, and the
practical power is that engineering decisions are per-band, not per-sample.
READING THE AXIS
quantity value for this record
sampling rate f_s 5 120 samples/s
record length N 1 024 samples = 200 ms
bin spacing Δf = f_s/N 5.0 Hz
Nyquist f_s/2 2 560 Hz
independent bins 513 (0 … 2 560 Hz)
bin k of a tone f k = f/Δf = f × 0.2
One line is worth memorising: to know the bin, divide the frequency by 5 Hz — or multiply by the
record length in seconds, 0.2 s. Δf·T = 1 is the same fact read the other way.
AND THE SENTENCE TO CARRY AWAY
Resolution is 1/T, where T is how long you listened. No algorithm, no padding and no bigger
computer changes it.


## p5
FFT · ENGINEERING MOTIVATION
A Voiced Sound: Harmonics Under a Formant Envelope
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 5 / 38
Figure 3. The first 32 ms of a simulated voiced sound at 8 000 Hz. The waveform repeats every 8 ms: 125 Hz
is the pitch, and the shape inside one period is what makes the vowel.
Figure 4. Its spectrum: a comb of harmonics spaced 125 Hz apart, with the envelope peaking near 250 Hz and
1 000 Hz — the two formants of this vowel.
TWO DIFFERENT QUESTIONS, ONE TRANSFORM
question where the answer lives
what pitch is this? the harmonic spacing, 125 Hz
which vowel is it? the envelope over the harmonics
is it voiced? harmonics: a comb, not a smear
is it noisy? the floor between the teeth of the comb
Pitch is a spacing in the spectrum, not a peak: the harmonics are 125 Hz apart even though no
component is at 125 Hz in the envelope's peak. A student who looks only for the largest peak will
report the formant and call it the pitch.
THE SAME FIGURE, IN TWO INDUSTRIES
Replace 'harmonics' by 'gear mesh harmonics' and the plot is a gearbox diagnosis; replace
'formants' by 'resonances' and it is a structure. The transform does not know the industry.
IN PRACTICE Speech codecs transmit exactly this decomposition: a pitch, an envelope and a voicing
flag, plus a correction. That is the spectrum, compressed.


## p6
FFT · THE PROBLEM
Two Hundred Milliseconds, One Million Multiplies
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 6 / 38
The transform of the previous two slides is defined as a sum of N terms for each of N outputs. Written out, that is a million complex products
per frame — and a machine that has to decide within the frame it just acquired cannot pay for them.
 direct DFT radix-2 FFT what it means here
complex multiplies, N = 1 024 1 048 576 5 120 205× fewer
time on a 100 MHz core 41.9 ms 0.205 ms 21 % vs 0.1 % of the frame
frames per second affordable 23.9 4 883 real time, with room
Table 1. Both columns assume one complex multiply = one operation and 5 real operations per butterfly at 125 MHz-equivalent throughput; the direct column
is 4 real multiplies per complex product. Slide 19 states every assumption and shows what changes under other counting conventions.
THE THREE THINGS THAT FOLLOW FROM THIS TABLE
1 the transform must cost O(N log N), or sampling rates are wasted
2 the saving must be structural, not a faster multiplier
3 the structure must come from the transform itself — and it does
IN PRACTICE Every real-time instrument you have used — a spectrum analyser, an ultrasound scanner, a hearing aid, a 5G handset — exists because
of the two right-hand columns of that table.


## p7
FFT · FOUNDATION
Sampling: From a Curve to N Numbers
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 7 / 38
Figure 1. 700 Hz sampled at 1000 Hz. Both curves pass through exactly the same dots, so no arithmetic on those
dots can separate them. The sampled record is the only thing the DFT ever sees.
THE SAME RULE IN FOUR REAL SYSTEMS
system N Δf band
8 kHz · speech 256 31.25 Hz 0 … 4 kHz
44.1 kHz · audio 1024 43.07 Hz 0 … 22.05 kHz
48 kHz · audio 1024 46.88 Hz 0 … 24 kHz
1 MHz · radar 4096 244.1 Hz 0 … 500 kHz
THE ONLY TWO EQUATIONS IN THIS SLIDE
Sampling fixes two scales and nothing else: the interval between samples, 1/f_s, and the
spacing between bins, Δf = f_s/N. Every frequency the DFT reports is an integer multiple of
Δf, and nothing between those multiples is representable — that is exactly what Figure 1
shows.
WHAT ALIASING ACTUALLY DOES
A tone above f_s/2 is not lost, it is renamed. Its apparent frequency is the distance to the
nearest multiple of f_s, so 700 Hz becomes |700 − 1000| = 300 Hz. Once that has happened
the information is gone: no window, no zero-padding and no longer transform recovers the
original 700 Hz.
IN PRACTICE This is why every acquisition chain starts with an analog anti-alias filter, and why
the filter is specified before the converter: f_s sets the band you may look at, and
the filter guarantees that nothing outside it arrives.


## p8
FFT · FOUNDATION
One Complex Exponential, Drawn Three Ways
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 8 / 38
(1)
The transform is built from one object, exp(jθ): a unit vector at angle θ. Euler's identity says that this
single number carries both a cosine and a sine, so one complex multiplication is a rotation, and a
sum of such terms is a sum of rotations.
Figure 1. The N = 8 values of exp(j2πk/8): eight rotations, equally spaced. Every twiddle factor in the rest of
the lecture is one of these eight numbers.
(2)
THREE WAYS TO SEE THE SAME THING
picture what it says
a cosine a projection of a rotating vector onto the real axis
a phasor a vector of length A at angle ωn + φ
a complex number A·exp(j(ωn+φ)), which adds like a vector
Eq. (2) is the most important consequence and the origin of the negative frequencies: a real cosine
is *two* complex exponentials, one rotating each way, each with half the amplitude.
WHY THE TRANSFORM USES THE COMPLEX FORM
Because rotations add: testing a record against exp(jωn) is one multiplication per sample with a sign
that means something. Testing it against cos and sin separately needs two sums and hides the
symmetry that the FFT will exploit.
IN PRACTICE Positive and negative frequency are not a mathematical artefact: they are the two rotations
in Eq. (2), and in a rotating machine they are real — a two-channel vibration pickup can tell
clockwise from anticlockwise whirl.


## p9
FFT · FOUNDATION
Orthogonality: Why Every Other Frequency Rejects the Record
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 9 / 38
(3)
Sum N unit vectors equally spaced round the circle and they close: the sum is zero. Sum N copies
of the same vector and the sum is N times it. Nothing else in the development needs a new idea.
THE PROOF, IN TWO LINES
(4)
If k ≠ ℓ then r ≠ 1 but r raised to N is 1, so the numerator vanishes. If k = ℓ then r = 1 and the sum is N
terms of 1.
THE THREE CONSEQUENCES USED LATER
the transform matrix has orthogonal rows, so it is invertible
the inverse is the conjugate transpose divided by N
energy is preserved: Parseval, the free check on any implementation
IN PRACTICE Orthogonality is what “measuring one frequency” means. A bank of N correlators, each deaf
to the other N−1 frequencies, is a spectrum analyser.
WHY IT MATTERS TO AN ENGINEER
Two tones 5 Hz apart in a 200 ms record are orthogonal: their inner product is exactly zero, so the
power of one never appears in the other's bin. That is the mathematical statement of “selectivity” —
and it is exact, not approximate.
AND WHERE IT STOPS BEING EXACT
The orthogonality holds only for the N frequencies of the grid. A tone between bins is not orthogonal
to anything, so it appears in every bin — leakage. The next slides show that this is not a defect of
the algorithm but a property of finite records.
The same statement, in the language of the next lecture: because the rows are orthogonal, the
matrix F/N is a projection, and the inverse matrix is Fᴴ/N, which rebuilds the record exactly.


## p10
FFT · FOUNDATION
Roots of Unity: Four Properties of One Number
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 10 / 38
Figure 1. The eight values of W₈. Every FFT in this course is built out of these eight
numbers and their relatives at other N.
IN PRACTICE Only a quarter of the table is ever stored: the other three quarters
are the same numbers negated, conjugated or swapped. For N =
1024 that is 257 complex words instead of 1024.
THE FOUR PROPERTIES
property in words what it buys
periodic the twiddle at k + N is the twiddle at k the table repeats every N
half-period the twiddle at k + N/2 is its negative the subtract in every butterfly
conjugate the twiddle at N − k is its conjugate the inverse transform, for free
unit modulus every twiddle has modulus exactly 1 no gain, only phase
(1)
Eq. (1). The same four statements in symbols — the form in which they are used in the derivation of the next section.
The half-period property is the important one: it says a butterfly does not need two different twiddles, it needs one and a
sign. That is why the second half of the flow graph costs nothing extra, and why the recursion closes on itself after N/2
steps.
AND THE ONE THAT SAVES HARDWARE
Quarter-wave symmetry: the twiddle at N/4 − k is j times the conjugate of the twiddle at k, so one quadrant plus a swap of
real and imaginary parts regenerates the whole circle. Every ROM-based twiddle table you will meet uses exactly this.


## p11
FFT · THE DISCRETE FOURIER TRANSFORM
Definition, Matrix Form, and Kernel Geometry
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 11 / 38
(1)
One equation, three named symbols: the record x[n], the transform length N, and the kernel W,
a point on the unit circle. The kernel is the whole subject: every property, every algorithm and
every hardware trick in this lecture is a statement about W.
Figure 1. The N = 8 kernel values. The even powers land exactly on the N = 4 points — the first hint that
a long transform contains shorter ones.
MATRIX FORM, N = 4
1 1 1 1
1 −j −1 j
1 −1 1 −1
1 j −1 −j
F₄ · row k is the k-th basis sequence
The transform is a matrix product X = F_N x. Each
row is one basis sequence, so each output is one
row–column product — which is exactly the correlation
of slide 9, written as algebra.
WHAT THE MATRIX BUYS
The rows are orthogonal: every pair of different rows
sums to zero. That single fact gives the inverse (the
IFFT lecture), Parseval (slide 90) and the symmetry
the fast algorithm exploits (slide 10).
IN PRACTICE N² entries, of which only N distinct values ever
appear: the matrix is built from powers of one number.
Storing the matrix is never the right way to compute
the transform, but writing it once makes the structure
obvious.


## p12
FFT · FREQUENCY-DOMAIN INTERPRETATION
Bins, Units, and Where the Negative Frequencies Went
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 12 / 38
For a real record of N samples taken at f_s, the N bins are the frequencies k·f_s/N for k = 0 … N−1. The first half runs up to Nyquist; the second half is the same physical band traversed backwards, which
is why a real spectrum is read one-sided.
k f_k  [Hz] read as one-sided?
0 0 DC — the mean of the record yes, factor 1
1 125 first positive bin factor 2
2 250 second positive bin factor 2
3 375 third positive bin factor 2
4 500 Nyquist — f_s/2 yes, factor 1
5 625 = −375 mirror of k = 3 no, a copy
6 750 = −250 mirror of k = 2 no, a copy
7 875 = −125 mirror of k = 1 no, a copy
Table 1. N = 8 bins at f_s = 1000 Hz, so Δf = 125 Hz. The right-hand column is the rule that will be used for every amplitude on
every later slide.
TWO SENTENCES THAT PREVENT MOST ERRORS
1 · The bin index is a frequency, not a position in a list. Bin k holds the amplitude of the
sinusoid that completes exactly k whole cycles across the record.
2 · Bins above N/2 are not new measurements. For a real record X[N−k] is the
conjugate of X[k], so the useful output is k = 0 … N/2, that is N/2 + 1 numbers.
A 48 kHz audio frame of 1024 samples therefore has 513 usable bins spaced 46.9 Hz
apart, and the highest one sits at 24 kHz.
IN PRACTICE Quote a frequency and its bin spacing together, or neither: a peak read off a
plot without Δf cannot be distinguished from a peak one bin away.


## p13
FFT · FREQUENCY-DOMAIN INTERPRETATION
A Real Record Has a Conjugate-Symmetric Spectrum
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 13 / 38
Figure 1. A 16-sample record with a DC term and one tone. The magnitudes are symmetric about N/2 and the phases
are equal and opposite: X[N−k] = X*[k].
(1)
Count the numbers: N/2 + 1 complex coefficients carry N/2 + 1 magnitudes and as many phases, but the
imaginary parts of the DC and Nyquist coefficients are exactly zero — so N/2 + 1 complex numbers contain
exactly N real ones, no more and no less.
WHAT THE SYMMETRY BUYS
Only N/2 + 1 of the N coefficients carry information. For N = 1024 that is 513 numbers, not
1024, and a real-input FFT returns exactly those 513 and stops. The saving is not cosmetic: it
is half the multiplies and half the memory of the transform.
THREE CONSEQUENCES
1 Plot one-sided, 0 … f_s/2, and say so in the axis label.
2 Never average mirror bins as if they were independent.
3 If the mirror is not symmetric, the record is not real — a scaling error or a complex artifact
has crept in.
One-line test: if X[N−k] ≠ X*[k] for some k, the record is not real and the half-spectrum shortcut
is invalid.
IN PRACTICE This redundancy is the hook the real-valued FFT hangs on: pack two real records
into one complex array, transform once, and unpack the two spectra afterwards, as
on slide 12.


## p14
FFT · FREQUENCY-DOMAIN INTERPRETATION
Reading a Peak: Amplitude, Power, and the Factor of Two
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 14 / 38
The DFT returns complex coefficients whose size depends on N. Turning a peak into a physical amplitude takes one division and one factor that depends on where the peak sits — the rule the old deck
never wrote down, and the reason five of its worked amplitudes are wrong.
INTERIOR BINS
(1)
DC AND NYQUIST
(2)
POWER, THE SAME FOUR COEFFICIENTS
(3)
THE RULE IN WORDS
An interior bin is half of a conjugate pair, so the pair
carries the energy of one real tone: factor 2. DC and
Nyquist have no partner, so their factor is 1.
bin |X[k]|/N A_k  amplitude P_k  power what it is
k = 0 2.5000 2.5000 6.2500 the mean of the record, factor 1
k = 1 0.7071 1.4142 1.0000 interior, factors 2 and ½
k = 2 0.5000 1.0000 0.2500 interior, factors 2 and ½
k = N/2 0.7071 0.7071 0.5000 Nyquist, factor 1
Table 1. Four coefficients read four ways. Both errors of the old deck are visible: applying factor 2 at DC turns 6.25 into 12.5, and equating amplitude with power gives 1.4142² = 2.00 where the answer is 1.00.


## p15
FFT · FREQUENCY-DOMAIN INTERPRETATION
A Tone That Does Not Fit the Grid Leaks
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 15 / 38
Figure 1. 40·Δf and 40.5·Δf, same length, same window, 256 samples. Only the first is a basis function; the second is
not one of the N things the DFT can represent, so it is expressed as a weighted sum of all of them.
IN PRACTICE Leakage is not an error to be removed, it is a property of looking at a finite piece of a signal. The
engineering answer is a window, chosen before the FFT and stated with the plot.
WHY IT HAPPENS, IN ONE LINE
The DFT correlates the record with N sinusoids that each contain a whole number of cycles.
A tone with a fractional number of cycles is not orthogonal to any of them, so every 
correlation
is non-zero: the peak becomes proportional to the overlap and the rest is the skirt on the
right.
(1)
Δ is the distance from the tone to the nearest bin, in bins. At Δ = 0 the peak is A·N/2; at Δ =
0.5 it has fallen to 0.637 of that, the scalloping loss.
SCALLOPING LOSS, FOUR CASES
Δ  [bins] |sinc Δ| loss
0.00 1.0000 0.0 dB
0.25 0.9003 −0.9 dB
0.50 0.6366 −3.9 dB
0.75 0.3001 −10.5 dB


## p16
FFT · FREQUENCY-DOMAIN INTERPRETATION
Windowing: Main-Lobe Width Against Sidelobe Level
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 16 / 38
Figure 1. Multiplying the record by a taper before the transform. The taper is smooth, so its own spectrum has low
sidelobes; but it is narrower than the rectangle, so the main lobe broadens. Nothing here is free.
IN PRACTICE Hann is the default for spectral analysis, rectangular is correct when the record is exactly periodic (a
synchronous capture), and Blackman is used when a −60 dB floor matters more than three bins of
separation.
THE FOUR WINDOWS YOU SHOULD KNOW
window widest sidelobe main lobe
rectangular −13.3 dB 2 Δf
Hann −31.5 dB 4 Δf
Hamming −42.7 dB 4 Δf
Blackman −58.1 dB 6 Δf
Read the table as a trade: every row below the first buys roughly 18 dB of sidelobe
suppression by accepting a main lobe twice as wide. A wider main lobe means two nearby
tones are harder to separate, so the window is chosen for the measurement, not for the
picture.
AND THE PRICE YOU PAY FOR IT
A window multiplies every sample, so it also removes energy and widens every peak in the
spectrum. Correct the amplitude by the window's coherent gain (0.5 for Hann) and report
which window was used, or the measurement cannot be reproduced.


## p17
FFT · FREQUENCY-DOMAIN INTERPRETATION
Zero-Padding Interpolates; It Does Not Resolve
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 17 / 38
Figure 1. An 8-sample record transformed at N = 8 (rings) and at N = 32 with zeros appended (dots). Every new point
lies on the same continuous curve; no new structure appears between the original bins.
(1)
The eight numbers did not change. What changed is the grid on which the same continuous function is being
read, and that grid is a choice you make after the data is taken — which is why zero-padding cannot create
information.
WHAT IT IS GOOD FOR
Peak location. If a tone sits between two bins, the true peak is found by interpolating the
same curve more finely — zero-padding to 4N places the maximum within a quarter of a bin
and recovers the scalloping loss of slide 15. The two-tone resolution of slide 12 is not
recovered.
THE DISTINCTION, IN ONE TABLE
 zero-pad listen longer
bins per Hz more same
true Δf unchanged smaller
peak position sharper sharper
two close tones still merged separated
IN PRACTICE In hardware zero-padding is free only in the sense that it needs no data: it needs a
transform four times longer, so it costs 4N log₂(4N) instead of N log₂N — the
cheapest way to buy interpolation, not resolution.


## p18
FFT · THE COMPUTATIONAL PROBLEM
The Direct DFT: N² Multiplies and What That Assumes
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 18 / 38
Figure 1. Arithmetic for one N-point transform, both axes logarithmic. At N = 1024 the direct sum needs 204.8
times the multiplies of the radix-2 algorithm; the gap grows with N.
N direct N² radix-2 (N/2)log₂N
64 4 096 192
1 024 1 048 576 5 120
65 536 4.29 × 10⁹ 524 288
WHERE THE N² COMES FROM
Each of the N outputs is a sum of N products, and each product is one complex multiplication.
Reading the matrix form of slide 11 row by row gives the count directly: N rows, N columns, N²
multiply-accumulates — plus N(N−1) complex additions.
WHAT THE COUNT ASSUMES
One complex multiplication counts as one operation, and trivial multiplies by ±1 and ±j are not
removed. Both conventions favour the direct sum, so the comparison is conservative: counting real
multiplies and skipping trivial twiddles widens the gap. State the convention whenever a ratio is
quoted.
AND WHAT IT MEANS IN TIME
At 48 kHz, N = 1024, the direct sum costs 1.05 M complex multiplies per 21.3 ms frame; at four real
multiplies each on a 100 MHz core that is 42 ms — two frames, so not real time. The same
transform by FFT is 205 µs, about 1 % of a frame.
IN PRACTICE Cooley and Tukey's 1965 paper states the result as 'less than 2N log₂N operations without
requiring more data storage than is required for the given array' — the second half of that
sentence is the part engineers forget.


## p19
FFT · THE COMPUTATIONAL PROBLEM
Counting Operations: Three Conventions, One Comparison
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 19 / 38
An operation count is meaningless without its convention. Three respected sources count the radix-2 transform three different ways, and all three are right. State which one you mean, or the comparison is
not a measurement — it is an argument.
convention radix-2 multiplies adds what is included
OSB / MIT 6.341 (N/2)log₂N = 5 120 N log₂N = 10 240 every butterfly multiply, including ±1 and ±j
MIT 2.161 (Rowell) (N/2)(log₂N − 1) = 4 608 — the 2-point transforms are add/subtract only
trivial twiddles removed (N/2)(log₂N − 3) + 2 = 3 586 — multiplication by ±1, ±j counted as a swap
direct DFT N² = 1 048 576 N(N−1) = 1 047 552 complex multiply = 1 operation
Table 1. The same transform, N = 1 024, under three conventions. The ratios to the direct sum are 204.8, 227.6 and 292.4 — a factor of 1.43 between the two extremes of the “same” number.
AND THE COUNT IS NOT A STOPWATCH
Arithmetic is only one term. The transform also reads a twiddle table — 40 kB of traffic for N = 1 024 —
misses cache, and on a modern core may be limited by memory rather than by multiplies. A measured
speed-up of 50× where theory says 205× is a statement about the processor, not about the algorithm.
SO WHAT DO WE TEACH?
The scaling law, N² against N log₂N, because it is the engineering fact: at N = 65 536 the ratio is 8 192
and no constant factor rescues the direct sum.
IN PRACTICE Whenever a paper quotes a speed-up, ask two questions: what counts as an operation,
and on what machine. Both are in this table's caption.


## p20
FFT · COOLEY–TUKEY RADIX-2
Decimation in Time: Split the Record in Two
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 20 / 38
The sum over N samples is split into the even-indexed samples and the odd-indexed ones. Each half is a
transform of length N/2, and the only thing that ties them together is one twiddle factor per output.
(1)
Eq. (1). G[k] is the N/2-point DFT of the even samples, H[k] the N/2-point DFT of the odd ones. Note the notation: G and
H, not E and O — the old deck's E/O collides with the electric-field symbol used in the same course.
WHY THIS IS PROGRESS
Two transforms of half the length cost half of N², that is N²/2 multiplies, plus N twiddles. Do it once and you
have already halved the work; do it recursively and the cost collapses.
WHAT CHANGED AND WHAT DID NOT
 before after
transform length N N/2, twice
multiplies N² N²/2 + N
extra storage none 2N complex words
structure one matrix two matrices + N twiddles
For N = 8 the split is exact and checkable by hand: G = [4, −2] and H = [6, −2] for the anchor
sequence, and Eq. (1) with exponents 0 and 1 (twiddles 1 and −j) reproduces [10, −2+2j, −2,
−2−2j].
IN PRACTICE This is the only mathematical idea in the whole algorithm. Everything else — bit
reversal, butterflies, in-place loops — is bookkeeping invented to apply Eq. (1)
without copying arrays.


## p21
FFT · COOLEY–TUKEY RADIX-2
Half a Period Closes the Recursion
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 21 / 38
G and H are transforms of length N/2, so they repeat after N/2: G[k+N/2] = G[k]. The twiddle does
not repeat, it flips sign. Subtract the two facts and the second half of the spectrum falls out for free.
(1)
(2)
Eqs. (1)–(2). One butterfly: two outputs, one twiddle, one add and one subtract. Everything the algorithm does,
it does with this.
THE RECURSION, WRITTEN ONCE
(3)
The recursion halts when N = 2, where the transform is one addition and one subtraction with twiddle
1 and no multiply at all. That stopping rule is what makes the flow graph of slide 23 finite.
COUNT THE STAGES FOR N = 8
level problem size how many
0 N = 8 1
1 N = 4 2
2 N = 2 4
3 N = 1 8
Three halvings, so three stages, each with N/2 butterflies. The number of stages is log₂N and the
number of butterflies per stage is N/2; multiply and you have (N/2)log₂N — the formula used on slide
19, now derived.
IN PRACTICE The stopping rule is also a hardware decision: stopping at N = 4 (radix-4) or N = 8 halves
or thirds the number of memory passes, which is why real FFT cores rarely go all the way
to N = 2.


## p22
FFT · COOLEY–TUKEY RADIX-2
The Butterfly: Geometry, Arithmetic, and Cost
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 22 / 38
Figure 1. The k = 1 butterfly of the running example drawn as geometry: a
and Wb are two sides, the outputs are the diagonals of the
parallelogram. The twiddle only decides how far the second side is
rotated.
THE TWO EQUATIONS
(6)
WHAT IT COSTS
operation count
complex multiply 1
complex add / subtract 2
twiddle = 1 or −j 0 multiplies
reads / writes 2 / 2, in place
The in-place property is what makes the algorithm's
memory cost N complex words, whatever N is: a butterfly
reads two words and writes the same two.
AND WHY THE GEOMETRY MATTERS
a + Wb and a − Wb are the two diagonals of the
parallelogram on a and Wb. Multiplying by W rotates b; it
never changes its length. So a butterfly is a rotation
followed by a sum — not two arbitrary linear combinations.
THE THREE STAGE TYPES OF A RADIX-2 FFT
stage twiddles
first all 1 — no multiply
second 1 and −j — swap and sign
later (1−j)/√2 and its relatives
This is why an FFT is not evenly expensive: the first stage is pure
addition, the second is a swap, and only the later stages multiply.
Counting all butterflies as equal overstates the cost by about 30 %
at N = 1024.
IN PRACTICE The running example's butterfly at k = 1 is the first
one that multiplies: W₈¹ = (1−j)/√2. Everything before
it is addition only.


## p23
FFT · COOLEY–TUKEY RADIX-2
The Complete N = 8 Decimation-in-Time Graph
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 23 / 38
THE ONLY OPERATION IN THE ALGORITHM
Eq. (6): y₀ = a + Wb, y₁ = a − Wb
WHY N = 8 NEEDS ONLY THREE STAGES
Split by parity once: two 4-point transforms plus four twiddle multiplies. Split again: four 2-point transforms, each one add and one
subtract. Split once more and nothing is left to split. Three stages, four butterflies each.
n (bit-reversed) X[k]
0 X[0]
4 X[1]
2 X[2]
6 X[3]
1 X[4]
5 X[5]
3 X[6]
7 X[7]
stage 1 · 2-point transforms · no multiplies stage 2 · 4-point · twiddles 1, −j stage 3 · 8-point · 1, −j, (1−j)/√2, (−1−j)/√2
W₈²
W₈²
W₈¹
W₈²
W₈³
Figure 1. Twelve butterflies, three stages, one array of eight complex words. Input in bit-reversed order, output in natural order; the twiddle multiplies the lower
input before it is added and subtracted.
IN PRACTICE Twelve butterflies, but only two genuine
twiddle multiplies: k = 1 and k = 3.


## p24
FFT · DECIMATION IN FREQUENCY
Decimation in Frequency: Split the Sum in Half
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 24 / 38
Instead of splitting the record by parity, split the sum's range in half. The first N/2 terms and the last N/2
terms share a twiddle, and the outputs separate into even and odd indices.
(1)
(2)
Eqs. (1)–(2). The even outputs are the N/2-point transform of the sum; the odd outputs are the N/2-point transform of
the twiddled difference.
HOW IT DIFFERS FROM DIT
 DIT DIF
what is split the input the output
twiddle multiplies after the sum before the sum
input order bit-reversed natural
output order natural bit-reversed
The two algorithms are the same computation read in opposite directions. DIF is the one to
use when data arrives in order and the spectrum can be permuted afterwards — which is the
usual situation in a receiver.
IN PRACTICE The twiddle sits before the butterfly in DIF and after it in DIT. That is the whole
difference, and it is the difference that decides where the bit-reversal has to go.


## p25
FFT · DECIMATION IN FREQUENCY
The N = 8 DIF Graph: Natural In, Bit-Reversed Out
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 25 / 38
n output (bit-reversed)
0 0
1 4
2 2
3 6
4 1
5 5
6 3
7 7
stage 1 · span N/2 · twiddles W^0 … W^3 stage 2 · span N/4 · twiddles 1, −j stage 3 · span N/8 · no multiplies
W₈¹
W₈²
W₈³
W₈²
W₈²
Figure 1. The N = 8 decimation-in-frequency graph. Input in natural order, output in bit-reversed order, twiddles applied before the add and subtract. Compare slide 23: same twelve
butterflies, mirrored.
IN PRACTICE Streaming systems prefer this direction:
samples arrive in order, and only the
spectrum needs permuting once per
block.


## p26
FFT · DECIMATION IN FREQUENCY
DIT or DIF: The Same Cost, Different Plumbing
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 26 / 38
Both algorithms need (N/2)log₂N complex multiplies and N log₂N complex additions, so the arithmetic cannot choose between them. The choice is made by where the data comes from and where the
permutation can be hidden.
question decimation in time decimation in frequency who cares
twiddle applied after the add/subtract before the add/subtract pipeline depth
input order bit-reversed natural the ADC
output order natural bit-reversed the memory map
in-place possible yes yes both are equal
best for block transforms streaming receivers the application, not the maths
In this course the DIT graph is used for the worked examples because its output is in natural order and can be compared line
by line with the direct sum.
IN PRACTICE Every FFT library exposes both and a wrapper: fft() is usually a DIT
variant with internal permutation, ifft() the conjugate trick of the
IFFT lecture. Neither is faster; the difference is memory traffic.


## p27
FFT · INDEXING AND STRUCTURE
Bit Reversal: The Order the Recursion Produces
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 27 / 38
Splitting by parity, then by parity again, sorts the samples by their binary indices read from the wrong end. For N = 8 the three-bit index is simply
reversed, and that is the input order of the flow graph on slide 23.
n (binary) after one split after three (bit-reversed)
0
1
2
3
4
5
6
7
0
2
4
6
1
3
5
7
0
4
2
6
1
5
3
7
Figure 1. The recursive split, drawn as a permutation of the eight input indices. Reading the last column top to bottom gives 0, 4, 2, 6, 1, 5, 3, 7 — exactly the
input order of the DIT graph.
THE RULE
Write the index in k bits, reverse the bit order, read it
back as a number: 001 → 100 = 4, and 011 → 110 =
6. That single line is the whole permutation.
WHY IT MATTERS IN HARDWARE
The permutation is not arithmetic, it is addressing. On
a processor it is done once per block with a table or a
bit-reverse instruction; in an FPGA it is a wire shuffle,
free if the memory is addressed correctly and
expensive if not.
IN PRACTICE DIT needs the permutation at the input and gives natural output; DIF is the mirror image. Streaming systems pick whichever end they can afford to permute — usually the output, because the input is already
arriving in order.


## p28
FFT · WORKED EXAMPLES
A Complete 4-Point FFT, Every Intermediate Value
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 28 / 38
x = [1, 2, 3, 4], N = 4. Bit-reversed input order is [1, 3, 2, 4]; two stages of butterflies then produce the spectrum. Every number below is an integer, which is why this example belongs on a whiteboard
before any software.
input, bit-reversed
 after stage 1
 after stage 2 = X[k]
1
3
2
4
4
−2
6
−2
10
−2+2j
−2
−2−2j
Figure 1. The four butterflies. Stage 1: pairs 4 apart in the new order, no twiddles — (1+3, 1−3) and (2+4, 2−4). Stage 2: twiddles W₄ raised to 0 and 1 — that is, 1 and −j.
STAGE 2, WRITTEN OUT
 CHECK AGAINST THE DEFINITION
The direct sum gives the same four numbers, which is the only
acceptable proof that the butterflies were wired correctly.
IN PRACTICE Two stages, four butterflies, four multiplies — of which only
one, W₄¹ = −j, is not a swap. At N = 4 the algorithm is
barely worth having; at N = 1 024 the same structure is
worth 205×.


## p29
FFT · WORKED EXAMPLES
The 8-Point FFT of x = 1 … 8, Stage by Stage
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 29 / 38
The record is x = [1, 2, 3, 4, 5, 6, 7, 8]. Written into the bit-reversed input order of slide 27 it becomes [1, 5, 3, 7, 2, 6, 4, 8]; the three stages then produce the spectrum in four arrays, each of which can be
checked by hand.
input (bit-reversed)
 after stage 1
 after stage 2
 after stage 3 = X[k]
1
5
3
7
2
6
4
8
6
−4
10
−4
8
−4
12
−4
16
−4+4j
−4
−4−4j
20
−4+4j
−4
−4−4j
36
−4+9.657j
−4+4j
−4+1.657j
−4
−4−1.657j
−4−4j
−4−9.657j
Figure 1. The three stages of the radix-2 DIT algorithm on the running example. Stage 1 is addition only; stage 2 uses 1 and −j; stage 3 is the first stage with a genuine twiddle multiply, W₈¹ = (1−j)/√2.
THE ONE MULTIPLY, WRITTEN OUT
 IN PRACTICE Check the last column against the direct sum on slide 30 before
believing any of it. The algorithm is only correct if the numbers
agree.


## p30
FFT · WORKED EXAMPLES
Checking a Spectrum Three Ways
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 30 / 38
1 · AGAINST THE DEFINING SUM
k x[n]·W₈^(kn) summed over n X[k]
0 1+2+3+…+8 36
1 1+2e^(−jπ/4)+3(−j)+… −4+9.657j
2 1+2(−j)−3+4j+5−… −4+4j
4 1−2+3−4+5−6+7−8 −4
2 · PARSEVAL
(6)
3 · CONJUGATE SYMMETRY
(7)
Two of the three checks cost nothing and catch almost every implementation error: the sum of the record is
X[0], and the energy is the same in both domains.
THE MAGNITUDE AND PHASE SPECTRUM
k |X[k]| arg X[k], rad A_k one-sided
0 36.000 0 4.500
1 10.452 1.964 2.613
2 5.657 2.356 1.414
3 4.330 2.749 1.082
4 4.000 3.142 0.500
5 4.330 −2.749 mirror
6 5.657 −2.356 mirror
7 10.452 −1.964 mirror
The magnitudes are all we usually plot; the phases are where the information that survives a shift
lives. Bin 0 has phase 0 because the record has a positive mean.
IN PRACTICE Note that the one-sided amplitudes are not the magnitudes divided by N — that is the
error the next slide's table exists to prevent.


## p31
FFT · WORKED EXAMPLES
The Same Algorithm on a 1 024-Point Machine Record
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 31 / 38
Figure 2. The 1 024-point spectrum of Figure 1, computed by the radix-2 algorithm in 5 120 complex multiplies
and 10 240 additions. Six peaks, six bins, 5 Hz apart.
WHAT THE ALGORITHM DID, AND WHAT IT DID NOT DO
It computed exactly the 1 024 coefficients of the definition — no approximation, no windowing, no
averaging. Every difference between this plot and a laboratory spectrum comes from the measurement
(leakage, noise, the analyser's window), not from the algorithm.
IN PRACTICE This is the sentence students should be able to defend in an examination: the FFT is an exact
algorithm with a smaller operation count, not an approximation of the DFT.
THE ARITHMETIC, AT THIS SIZE
quantity value
stages log₂ 1 024 = 10
butterflies per stage 512
butterflies in total 5 120
complex multiplies 5 120
complex additions 10 240
direct-DFT multiplies 1 048 576
ratio 204.8
Ten stages of 512 butterflies is the whole algorithm. On a 1.25 GHz-equivalent core with five real
operations per butterfly, the transform takes 205 µs: 0.1 % of the 200 ms record.
AND THE BIN THAT MATTERS
Bin 18 is 90 Hz. Its amplitude, 0.36 g, is the fault. Everything else on the plot is context — which
is exactly how a maintenance decision is made.


## p32
FFT · IMPLEMENTATION
The Recursion Becomes Three Nested Loops
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 32 / 38
The recursion never needs to be written as recursion. Because the permutation is known in advance,
the stages can be run in place, one after another, with three loops whose bounds are all powers of two.
THE LOOPS, AND WHAT EACH ONE MEANS
loop range what it walks over
stage log₂N one pass over the whole array
block N / 2^(stage+1) independent sub-transforms
butterfly 2^stage pairs inside one block
For N = 1024 that is 10 passes over 1024 complex words: 10 240 butterflies, no allocation after the first,
and a memory access pattern that gets worse as the stage grows — which is why cache behaviour, not
arithmetic, decides the speed of a real FFT library.
IN PRACTICE The same three loops are what a student writes in the lab. Write them once with the anchors of
slide 29 as the test case, and the algorithm stops being a mystery: it is the recursion of Eq. (1),
applied in a fixed order.
IN-PLACE MEANS WHAT IT SAYS
A butterfly reads two words and writes the same two words. No stage ever needs more memory
than the array itself: the algorithm is N complex words of storage, whatever N is. Compare that
with the recursive description, which suggests a new array at every level.
THE THREE WAYS TO PAY FOR IT
1 recursive: clearest, allocates, slowest
2 iterative in place: three loops, the version in textbooks
3 recursive with a small base case: what libraries actually use
All three compute the same numbers; they differ in memory traffic and in how much of the 
twiddle
table they touch per pass. The count of multiplies is identical.


## p33
FFT · IMPLEMENTATION
MATLAB, Python, and the Conventions They Hide
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 33 / 38
THE SAME TRANSFORM, THREE WAYS TO CALL IT
call what it returns length rule
fft(x) N-point DFT, no 1/N length(x)
fft(x, n) n-point DFT pads / truncates
ifft(X) inverse, with 1/N length(X)
fftshift(X) zero frequency centred display only
Three lines of MATLAB, three lines of NumPy, and one trap: only the inverse carries the 1/N. Multiply
the forward transform by 1/N in code and your amplitudes are wrong by N — invisibly, on a logarithmic
plot.
AND THE LENGTH RULE THAT MATTERS
fft(x, n) with n shorter than the record truncates the *record*, not the spectrum: you silently analyse a
different signal. With n longer it appends zeros, which changes the bin grid and not the resolution.
IN PRACTICE Read the documentation once for the normalisation and once for the length rule. Those two
lines cause more silent numerical errors in undergraduate projects than any other pair in the
toolbox.
THE REFERENCE IMPLEMENTATION, IN TWELVE LINES
MIT's 2.161 handout prints a complete radix-2 DIT routine, fftx(f, k), in MATLAB: a bit-reversal pass,
then three nested loops over blocks, twiddles and butterflies. Reading it beside the flow graph on slide
23 is the fastest way to see that the algorithm is exactly the picture.
loop what it walks over
outer (L) the log₂N stages, doubling the block each time
middle (K) the twiddle index inside the block
inner (P) the butterfly pairs, stride 2L
The twiddle is computed, not stored: exp(−iπ(K−1)/L) inside the loop. For a desktop that is fine; in
fixed point it is the first thing to replace with a table and a quarter-wave symmetry.
WHAT THE LIBRARIES ADD
MATLAB and NumPy dispatch to FFTW or pocketfft: mixed-radix, split-radix, real-input packing, SIMD.
Same transform, fewer operations, identical output to rounding.


## p34
FFT · ENGINEERING CASE STUDY
Bearing Fault Detection: Two Spectra, One Decision
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 34 / 38
Figure 3. Simulated spectra of the same machine at commissioning (grey) and after 340 hours (navy). The bearing
tone at 90 Hz has grown from 0.032 g to 0.362 g, 21 dB, with its sidebands at 65 and 115 Hz.
WHAT THE ENGINEER ACTUALLY DOES
1 acquire 1 024 samples at 5 120 Hz — 200 ms, once an hour
2 window (Hann), transform, one-sided amplitude in g
3 compare each fault bin against its commissioning baseline
4 alarm on a trend, not on a single frame
IN PRACTICE The decision is a difference between two spectra, which is why the baseline matters more than
the absolute amplitude: 0.36 g means nothing without the 0.03 g that the same machine produced
when it was new.
WHY THIS IS AN FFT PROBLEM AND NOT A FILTER PROBLEM
A band-pass filter at 90 Hz would also detect the fault, but it would need a filter per fault
frequency, and the machine has five. One transform answers all five at once, and answers the
sixth question — 'has anything new appeared?' — that no filter was designed for.
THE NUMBERS THAT GO IN THE REPORT
quantity value
baseline amplitude, 90 Hz 0.032 g
current amplitude, 90 Hz 0.362 g
change +21 dB
sideband spacing 25 Hz = shaft rate
frame 200 ms, 1 024 samples
transform cost 205 µs, 0.1 % of the frame
Every one of those numbers is computable from the two spectra, which is why the report is
auditable: a colleague can recompute it from the raw records.


## p35
FFT · IMPLEMENTATION
Fixed Point, Floating Point, and the Bits That Are Missing
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 35 / 38
Figure 4. Round-trip error, IFFT(FFT(x)) − x, for three arithmetic models. Double precision is flat at 1e-15;
single precision at 1e-7; a 16-bit block-floating model at 1e-3 — the same transform, three different
machines.
IN PRACTICE Choose the arithmetic from the dynamic range you must resolve, not from fashion: 16 bits
gives 96 dB, which is enough for a vibration sensor and not enough for a radar's clutter
cancellation.
WHY THE ERROR GROWS WITH N
Every stage adds rounded products. With log₂N stages the accumulated error grows like √(log₂N) in
a well-scaled implementation, and like log₂N if rounding errors add coherently. The transform also
amplifies by N in the forward direction, which is why fixed-point implementations scale by ½ per
stage or carry guard bits.
THE THREE IMPLEMENTATIONS IN PRACTICE
model error where it is used
double, 64-bit 1e-15 analysis, design, MATLAB
single, 32-bit 1e-7 embedded DSP, audio, radar front ends
16-bit block float 1e-3 low-cost sensors, FPGA soft cores
THE TWO RULES THAT PREVENT MOST DAMAGE
1 reserve log₂N guard bits, or scale by ½ per stage — decide which, and say so
2 test the round trip on a record with known values: it costs nothing
In double precision the round trip on this record is exact to 1e-15, which is why every number in this
lecture can be quoted to four decimals.


## p36
FFT · ASSESSMENT
Conceptual and Prediction Questions
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 36 / 38
1 A record contains a tone at 27.5 Hz and you transform 1 024 samples at 5 120 Hz. Which bins carry it, and why is the answer not “one”?
2 Why does a real record have a symmetric spectrum, and what breaks if you zero only the positive-frequency half of one bin?
3 You double N and keep the sampling rate. Which quantities change: Δf, the number of bins, the resolution, the transform cost?
4 Why can the FFT reuse calculations that the direct sum cannot?
5 A colleague's FFT is “10 % faster than yours” for the same N. Give three reasons this might be true without either of you being wrong.
IN PRACTICE Answers, with the reasoning expected at examination standard, are in the instructor notes and in the exercise pack that accompanies this lecture.


## p37
FFT · ASSESSMENT
Numerical Exercises, With the Method Stated
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 37 / 38
# exercise what a full answer contains
1 Compute the 4-point DFT of x = [2, 0, −2, 0] by hand, then by the two-stage FFT. the four coefficients, the bit-reversed order, both butterflies
2 For x = [1 … 8] at 8 kHz, give Δf, the bin of each tone, and the one-sided amplitude of bin 1. 1 kHz, bins 1–7, 2·10.452/8 = 2.613
3 How many complex multiplies does radix-2 save at N = 4 096? State your counting convention. 16 777 216 vs 24 576, ratio 682.7, convention named
4 A 1 000-sample record is zero-padded to 8 192. What is the new bin spacing, and what is the resolution? 7.8125 Hz grid; resolution unchanged at 1/T
5 Your 16-bit FFT shows a spurious line at −80 dB. Is it leakage or arithmetic? How would you tell? run the impulse test and the round trip; arithmetic does not move with N
Table 1. Exercises 1–3 are drill; 4 and 5 test whether the student can separate the measurement from the algorithm. Full solutions, with every intermediate value, are in the exercise pack.
IN PRACTICE Exercise 1 has an elegant answer — X = [0, 4, 0, −4] — and students who trust their arithmetic will find it in under three minutes. Those who do not will not.


## p38
FFT · SYNTHESIS
The Lecture in Seven Equations
Digital Signal Processing · Tanta University, Faculty of Engineering FFT · 38 / 38
If these seven lines can be written from memory, the lecture has done its job. The first three define the transform and its axis; the fourth is the one-sided rule that turns coefficients into engineering units; the
fifth is the check; the sixth and seventh are the algorithm.
the transform
the butterfly pair
the axis and the resolution
the one-sided amplitude
Parseval: the free check
why the FFT exists
the way back — next lecture
WHAT TO DERIVE, NOT MEMORISE
The even/odd split and the half-period step. Two lines, and everything else follows.
IN PRACTICE The next lecture takes the pair apart in the other direction: given X[k], rebuild x[n], then use
that to filter, compress and transmit.


# IFFT_Lecture (30 pages)


## p1
TANTA UNIVERSITY
FACULTY OF ENGINEERING
ELECTRONICS AND COMMUNICATIONS ENGINEERING
DIGITAL SIGNAL PROCESSING
IFFT: Inverse Fast Fourier Transform
How a record is rebuilt from its spectrum, why the inverse costs one sign and one division, and how that single operation
filters, convolves, compresses and transmits. The companion lecture to the FFT.
Digital Signal Processing · Tanta University, Faculty of Engineering 1 / 30
Prerequisites: the DFT and the radix-2 FFT (companion lecture), complex arithmetic, linear convolution.
All signals are simulated and labelled; sources are on the reference slide.
C O N T E N T S
1. The way back: the DSP chain 3–4
2. The inverse derived from orthogonality 5
3. A construction, not a measurement 6
4. Matrix form: conjugate transpose over N 7
5. Where the 1/N goes 8
6. One sign and one division 9–10
7. Reconstruction by hand 11–12
8. The exact round trip 13
9. What each bin carries 14–15
10. A notch, and the ringing it buys 16
11. A complete filtering chain 17
12. Circular and linear convolution 18–20
13. What fast convolution costs 21–22
14. Systems that run on the inverse 23–25
15. Precision, scaling, error metrics 26
16. Assessment 27–28
17. Synthesis and references 29–30


## p2
IFFT · ORIENTATION
What This Lecture Covers
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 2 / 30
THE ARGUMENT IN FIVE MOVES
1 why engineers need the way back (3–4)
2 the inverse derived, not memorised (5–10)
3 reconstruction you can check by hand (11–12)
4 what each bin carries, and how to change it (13–17)
5 convolution, filtering and the systems that use it (18–26)
WHAT YOU WILL BE ABLE TO DO
derive the IDFT from orthogonality, in three lines
state where the 1/N goes, and prove the conjugate identity
rebuild a record from its spectrum by hand
predict what a change to one bin does to the waveform
choose between circular and linear convolution, and pay for it
THE ONE IDEA TO HOLD ON TO
The inverse is the same sum with the rotation reversed. Every property of the forward transform
— orthogonality, symmetry, the fast algorithm — therefore has an inverse twin, and none of them
has to be reproved.
THE THREE THINGS THAT GO WRONG
failure what you see
the 1/N applied twice everything N times too small
one of a pair zeroed a complex output from a real record
circular treated as linear a click once per block
IN PRACTICE All three are silent on a plot and audible in a product. They are the reason this lecture
spends time on conventions before it spends time on applications.


## p3
IFFT · ENGINEERING MOTIVATION
Nothing in a DSP Chain Is Analysis Alone
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 3 / 30
Every frequency-domain operation is a round trip: transform the record, change the coefficients, transform back. The forward transform is the one we teach; the inverse is the one that produces the signal
the customer hears, sees or transmits.
acquire
ADC, f_s
window
taper
FFT
analysis
modify
filter, mask, quantise
IFFT
synthesis
overlap
blocks
output
DAC or file
Figure 1. The round trip. The two boxes in the middle are the pair of lectures: analysis on the way in, synthesis on the way out, and the modification in between is the product.
WHAT THE INVERSE IS ASKED TO DO
1 remove what should not be there — noise, a fault tone, an interferer
2 keep what should be there, without changing its shape
3 do it fast enough to run in the same frame it arrived in
WHY NOT FILTER IN THE TIME DOMAIN?
For a long filter the frequency-domain route is cheaper (slide 21), it is exactly specified by the mask
rather than by coefficients, and it can change its mind per frame. Those three properties are why
equalisers, codecs and modems work in the spectrum.
IN PRACTICE A hard mask is not a good filter: it rings (slide 16). The engineering skill is not the
transform, it is choosing what to do to the coefficients.
THE SAME CHAIN, WITH THIS LECTURE'S NUMBERS
A record of 1 024 samples at 5 120 Hz is a block of 200 ms, and there are 31.25 of them per second. The forward transform costs 5 120 complex multiplies, the inverse the same plus 3N for the conjugation and
the divide, and the block is returned 12 ms later on a 10 M·s⁻¹ machine — which is why the round trip fits inside the frame that produced it.
IN PRACTICE Every number in that sentence comes from the two lectures' own examples, and each one bounds a design decision: block length sets latency, N sets the frequency grid, and the filter length sets how much
of each block the convolution consumes.


## p4
IFFT · ENGINEERING MOTIVATION
Analysis and Synthesis Are Not the Same Operation
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 4 / 30
 forward (analysis) inverse (synthesis)
question what frequencies are present? what record has this spectrum?
exponent −j2πkn/N +j2πkn/N
scale 1 1/N
output of a real input conjugate-symmetric real if symmetry holds
cost (N/2)log₂N the same, plus 2N + N operations
what it means a measurement a construction
Table 1. The pair. The last row is the one that changes how students think: the forward transform measures, the inverse builds, and building is what a product does.
WHY “MEASUREMENT” AND “CONSTRUCTION” HELP
A measurement can be repeated and checked against a reference; a construction must be specified
exactly. The inverse therefore needs its conventions pinned down before it is used, which is the subject
of the next four slides.
IN PRACTICE In an audio product the inverse is where the customer meets your mathematics: a phase
error of 1e-3 rad is inaudible, a wrong 1/N is a silent device.


## p5
IFFT · THE INVERSE DERIVED
From Orthogonality to the Inverse, in Three Lines
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 5 / 30
Claim: the record can be recovered from its coefficients by the same kind of sum, with the rotation reversed and one division by N. The proof is orthogonality and nothing else.
(1)
(2)
(3)
Eqs. (1)–(3). Exchange the order of summation; the inner sum is N when m = n and zero otherwise, by the orthogonality proved in the companion
lecture. The 1/N is not a convention chosen by the author — it is what the algebra produces.
THE ONE FACT USED
A finite geometric series with ratio exp(+j2π(n−m)/N). It
equals N when the ratio is 1 — that is, when n ≡ m — and
the series sums to zero otherwise. Nothing else enters the
proof.
δ is the Kronecker delta: 1 at n = m, 0 elsewhere. It is what
turns a sum over every sample into a single surviving term.
READ THE THREE LINES AS A SENTENCE
Test the record against every basis function, sum the tests with the opposite rotation, and the contributions of all the other samples cancel exactly. The only term that survives is the one you asked for —
multiplied by N, hence the division.
IN PRACTICE This is why the inverse exists at all: the basis is orthogonal, so the transform is a change of coordinates, and every change of coordinates can be undone.
AND WHAT WOULD BREAK IT
A basis that is not orthogonal. Sample a record at uneven instants and the columns of F are no longer orthogonal, the inner sums no longer cancel, and no exact inverse of this form exists — the reconstruction
becomes a least-squares problem. Orthogonality is not a detail of the proof; it is the whole reason the pair is computable.


## p6
IFFT · THE INVERSE DERIVED
The Inverse Sum Is a Construction, Not a Measurement
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 6 / 30
Figure 1. Each coefficient contributes a vector of length |X[k]|/N rotated by +2πkn/N. The inverse adds N of them
and lands on x[n]. (a) coefficients that reinforce; (b) coefficients that cancel.
WHAT CHANGES WHEN THE SIGN FLIPS
The geometry is identical; only the direction of rotation changes. The forward transform rotates by
−2πkn/N and asks “how much of this frequency?”; the inverse rotates by +2πkn/N and asks “what value
does this combination of frequencies give at sample n?”
IN PRACTICE Both are the same accumulator hardware. That is why a single FFT core, with a sign bit and a
final multiply, implements both directions.
THE CONSTRUCTION, TERM BY TERM
k contribution at n = 1 what it does
0 X[0]/N a constant, the mean
1 X[1], rotated +45° one eighth of a turn
2 X[2], rotated +90° a quarter turn
… … faster rotation
N−1 X[N−1], rotated 315° seven eighths, the long way
Every sample is built from the same list of coefficients with a different set of rotations. That is 
why
the inverse is a matrix multiply, and why it costs the same as the forward transform.
AND THE ONE-LINE CHECK
At n = 0 every rotation is 1, so x[0] = (1/N)ΣX[k]. The first sample is the mean of the spectrum —
an identity worth remembering for debugging.


## p7
IFFT · THE INVERSE DERIVED
The Inverse Is the Conjugate Transpose Over N
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 7 / 30
(1)
Every column of the DFT matrix is a vector of N points on the unit circle. The sum above is the inner
product of two such columns: N when they are the same column, zero when they are different. That is
orthogonality, and it is the whole reason the inverse is the conjugate transpose divided by N.
THE PROOF IS A GEOMETRIC SUM
For k not a multiple of N the terms are N equally spaced points on a circle, so they sum to zero by
symmetry — the same closed polygon as on slide 6. For k a multiple of N every term is 1 and the sum is
N. There is nothing else to the proof.
IN PRACTICE In code this is a one-line assertion: np.allclose(F @ F.conj().T, N*np.eye(N)). Show the class the
assertion rather than the derivation — they will write it once and never again.
(2)
Eq. (2). Each diagonal entry of F·Fᴴ is an inner product of a column with itself, N; each off-diagonal entry is a column
with a different column, zero. The inverse is therefore the conjugate transpose over N, and nothing else.
WHAT FOLLOWS FROM EQ. (1)
statement why
the matrix is invertible its columns are orthogonal
inverse = (1/N)·conjugate transpose divide each inner product by N
the inverse uses +j conjugation flips the sign
the inverse costs the same it is the same matrix, transposed
the transform is a rotation orthogonal columns, scaled by √N
This is why no separate IFFT algorithm exists. The inverse is the forward transform with
conjugated twiddles and one division by N, so every property proved for the DFT has an
inverse twin that costs nothing extra to state.


## p8
IFFT · THE INVERSE DERIVED
Where the 1/N Goes: Three Conventions, One Algebra
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 8 / 30
convention forward inverse what it changes for the user
engineering — this course, MATLAB, NumPy no scale 1/N the amplitude of a tone is 2|X[k]|/N
unitary — Parseval exact in both directions 1/√N 1/√N both domains measured in the same units
physics — some texts 1/N no scale X[k] is already an average, x[n] is not
Table 1. The same transform written three ways. Only the engineering convention is used in this course, and every number in both lectures is stated in it.
WHY THE SCALE HAS TO EXIST AT ALL
The forward transform of a unit sinusoid puts N/2 into one bin, and N into DC for a record of value one.
The inverse must divide that gain out, or the record comes back N times too large. The scale is the
reciprocal of the gain, not bookkeeping.
AND WHAT PARSEVAL SAYS ABOUT IT
The energy identity Σ|x[n]|² = (1/N)Σ|X[k]|² holds in the engineering convention, and it is the reason the
1/N sits on the inverse: the transform preserves energy, so it may not also add a scale.
IN PRACTICE Put the 1/N in exactly one place and write the Parseval identity as a unit test. Then a scale
error becomes impossible rather than merely unlikely.
THE FOUR SYMPTOMS OF A SCALE ERROR
1 every amplitude is N times too small — the double 1/N
2 the inverse is N times too large — the 1/N was skipped
3 Parseval fails by exactly N — the same error, caught free
4 a link budget is off by 20 log₁₀N dB — and nobody knows why
For N = 1 024 the fourth symptom is 60.2 dB in amplitude, 30.1 dB in power. Errors of that size do not
hide in a test report.
The cure is one line of code: ifft(fft(x)) must return x to 1e-15 in double precision. It catches every scaling
and indexing error in this lecture.


## p9
IFFT · FFT AND IFFT TOGETHER
One Sign and One Division: the Inverse in One Line
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 9 / 30
(1)
Compare Eq. (1) with the forward definition of slide 5: the exponent has lost its minus sign and the sum
is divided by N. Nothing else changes — not the structure, not the twiddles' magnitudes, not the cost.
WHY THE 1/N IS THERE
The forward transform scales every coefficient by N: a unit sinusoid produces a peak of N/2 in the
spectrum. Inverting therefore has to divide that gain back out. Equivalently, the forward matrix has
orthogonal columns of length √N, and the inverse of such a matrix is its conjugate transpose divided by
N.
AND WHY IT IS THE SAME MACHINE
Reversing the sign of every exponent is the same as conjugating every twiddle, which in the flow graph
means one conjugated table. The inverse FFT is therefore the forward FFT with a different table and a
final scaling — not a second algorithm.
THE THREE DIFFERENCES, TABULATED
 forward inverse
exponent sign −j2πkn/N +j2πkn/N
scale 1 1/N
cost (N/2)log₂N the same
twiddle table the stored table the same, conjugated
symmetry used conjugate pairs untouched
Everything Day 1 proved about the forward transform has an inverse twin with the conjugated
table: Parseval, the convolution theorem, the symmetry of real records. None of them has to
be reproved.
IN PRACTICE In software the 1/N is applied once, at the end, in double precision if the forward
transform was integer — which is the cheapest place to put it and the easiest place
to forget it.
WHAT THE CONJUGATION COSTS
Two sign changes per sample and one divide per sample: 3N operations against 5 120 multiplies for the
transform at N = 1024, so under 45 % overhead and never a second algorithm.


## p10
IFFT · FFT AND IFFT TOGETHER
Computing the IFFT With a Forward FFT
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 10 / 30
No second transform is built. Conjugating the input, running the forward transform, conjugating the output
and dividing by N gives the inverse exactly, so one core, one twiddle table and one control path serve both
directions.
(1)
Eq. (1). The bar is complex conjugation. The identity holds for every N and is the reason an FFT core is sold as a
transform core, not as a forward transform.
THE SAME MACHINE, THREE SWITCHES
switch position for the inverse
twiddle table conjugated: W_N^(−k) instead of W_N^(k)
input conjugation on (before the first stage)
output scaling 1/N at the end, or 1/N per stage
bit-reversal unchanged
WHY THE CONJUGATION TRICK WORKS
Conjugating the input negates every phase, which is exactly the sign change the inverse
needs. Running the forward transform then produces the conjugated answer, and conjugating
the output again returns the original phase with the sign reversed twice — that is, unchanged.
AND THE COST
Two conjugations and a division by N: 2N sign changes and N multiplies, against (N/2)log₂N
multiplies for the transform itself. At N = 1024 that is 2 048 extra operations on top of 5 120 —
the inverse costs about 40 % more than the forward transform, not twice as much.
IN PRACTICE Two hardware consequences follow. First, a transmitter that only needs an IFFT can
use the same silicon as a receiver. Second, the scaling is a single multiply per output,
so it is usually folded into the last stage's twiddles and disappears.


## p11
IFFT · WORKED RECONSTRUCTION
The 4-Point Inverse, Term by Term
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 11 / 30
The same four numbers that closed Day 1 are inverted here. Every term is an integer or a half-integer multiple of j, so the result can be checked by hand — which is the point: the inverse is not a numerical
trick, it is a sum.
(1)
n the four terms, in order of k their sum divided by 4
0 10,  −2+2j,  −2,  −2−2j 4 1
1 10,  −2−2j,  2,  −2+2j 8 2
2 10,  2−2j,  −2,  2+2j 12 3
3 10,  2+2j,  2,  2−2j 16 4
Table 1. The inverse, computed exactly. The four terms of each row sum to a real number because the imaginary parts cancel in conjugate pairs — the symmetry of slide 13,
doing its work.
IN PRACTICE In fixed point this table is the unit test: four rows, exact integers, no tolerance needed. Any implementation that fails it has a sign or an index error, not a
rounding problem.
WHAT TO CHECK
1 · every row's sum is real
2 · the sums step by 4, because x steps by
1
3 · the first row is just the sum of X
If a row comes out complex, a twiddle has
the wrong sign. If the sums are right but in
the wrong order, the bit-reversal is missing.


## p12
IFFT · WORKED RECONSTRUCTION
Inverting the Eight Coefficients of x = 1 … 8
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 12 / 30
The spectrum of the companion lecture is inverted here with Eq. (8). Because the record was real, the coefficients come in conjugate pairs and the imaginary parts cancel in pairs — which is exactly the
symmetry of slide 15 doing its work.
(10)
n the pair contributions, written as 2·Re{ } sum x[n]
0 36 + 2(−4+9.657j) + 2(−4+4j) + 2(−4+1.657j) + (−4) = 8 8 1
1 36 + 2·Re{…}  = 16 16 2
2 36 + 2·Re{…}  = 24 24 3
3 36 + 2·Re{…}  = 32 32 4
Table 1. The inverse, four rows. Each row is real because the conjugate pairs add to twice their real part; the sums step by 8 because the record steps by 1, so dividing by 8
returns 1, 2, 3, 4 …
IN PRACTICE In fixed point this table is the unit test: exact integers, no tolerance, four rows. An implementation that fails it has a sign or an index error — not a rounding
problem.
THE FULL RESULT
x = [1, 2, 3, 4, 5, 6, 7, 8], recovered
exactly. The last four rows repeat the
same pattern and are in the appendix
notes.
Round-trip error in double precision: about
1e-16 relative, independent of N.


## p13
IFFT · WORKED RECONSTRUCTION
A 1 024-Point Record Rebuilt From Its 1 024 Coefficients
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 13 / 30
Figure 1. The machine record of the companion lecture (grey) and its reconstruction (dashed). Lower panel: the
difference on a logarithmic axis, flat at 1e-16 — the double-precision floor, not a modelling error.
WHAT THE FIGURE PROVES
The pair is exact. Whatever an analyst does to a spectrum, the way back is faithful: the only errors in a
frequency-domain process are the errors deliberately introduced by the modification, plus the arithmetic.
IN PRACTICE Put this figure in the lab report before any filtering result. It separates “the transform is wrong” from
“my mask is wrong”, and students otherwise spend a week on the wrong one.
THE NUMBERS
quantity value
record 1 024 samples, 5 120 Hz
coefficients 1 024 complex
independent for real x 513
forward cost 5 120 multiplies
inverse cost the same + 3N
round-trip error 1.4e-15
The inverse costs the transform plus two conjugations and N multiplies: about 40 % more
than the forward direction, never twice as much.
AND WHY 513 MATTERS
Half the coefficients are a conjugate copy. A real-input transform can pack two records into
one complex array and halve the cost — an engineering saving, not a mathematical one.


## p14
IFFT · WHAT EACH BIN CARRIES
A Magnitude Change and a Phase Change Are Not Equivalent
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 14 / 30
Figure 1. (a) the 25 Hz component's magnitude doubled: the record changes by 0.707 g RMS. (b) the same
component rotated by 90°: the record changes by 0.999 g RMS — as much as deleting it — while the
magnitude spectrum is bit-for-bit unchanged.
THE LESSON THAT COSTS STUDENTS MARKS
The magnitude spectrum is what everyone plots and it is not the signal. Two records with identical magnitude
spectra can sound, or shake, completely differently.
IN PRACTICE Any processing that discards phase — a magnitude-only mask, a zero-phase filter applied
blockwise, a “phase-blind” classifier — has changed the waveform even when it preserved the plot.
THE ARITHMETIC OF THE TWO CHANGES
change to the pair RMS change peak change
magnitude × 2 0.707 g 1.00 g
phase + 90° 0.999 g 1.41 g
both partners zeroed 0.256 g 0.362 g
Both changes double the coefficient in some sense; their effects differ by a factor 1.41. A 90°
rotation of a component moves it out of phase with everything it used to reinforce, which is
why it disturbs the waveform more than scaling does.
WHY THE MAGNITUDE PLOT SURVIVES
Because a rotation does not change |X[k]|. That is a property, not an accident: phase lives
entirely in the argument of a complex number.
IN PRACTICE If a phase change is invisible on your display and audible in your product, your
display is not showing the signal.


## p15
IFFT · WHAT EACH BIN CARRIES
Break Conjugate Symmetry and a Real Record Turns Complex
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 15 / 30
Figure 1. Bin 18 (90 Hz) removed on the positive side only. The output is no longer real: it carries a quadrature
component of 0.181 g — exactly half the amplitude of the 0.362 g tone that was removed — and |y[n]|
wobbles accordingly.
WHY IT HAPPENS
For a real record X[N−k] = conj(X[k]). Zero X[18] and leave X[1006] and the pair no longer conjugates, so
the inverse is complex — mathematically a real part plus a quadrature component that no sensor
measured.
IN PRACTICE In a real system the quadrature part is either discarded (halving the corrected amplitude) or kept
and interpreted as an analytic signal. Both choices are defensible; not noticing is not.
THE RULES FOR EDITING A REAL SPECTRUM
1 change both partners, symmetrically: k and N−k
2 change DC (k = 0) and Nyquist (k = N/2) alone — they have no partner
3 check the output is real to 1e-12 after every modification
4 if you deliberately want a complex output, say so once and keep it
WHAT A COMPLEX OUTPUT MEANS PHYSICALLY
Real and imaginary parts are two quadrature channels. A complex baseband signal is the normal
object in communications; in vibration analysis a complex output almost always means the mask
was applied to one side only.
AND THE SIZE OF THE MISTAKE
The spurious quadrature component is exactly |X[18]|/N = 0.181 g, half the amplitude of the tone
you set out to remove. Half-applied masks do not fail quietly.


## p16
IFFT · WHAT EACH BIN CARRIES
One Bin Removed: the Cost Is Ringing, Not Accuracy
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 16 / 30
Figure 1. A single-bin notch at 90 Hz. Top: the input and the component the notch removed — a 0.36 g tone.
Bottom: the output. The tone is gone and the record is otherwise intact, but a hard mask in one bin is a
rectangular filter in the other domain, and it rings.
GIBBS, IN ONE SENTENCE
Setting coefficients to zero is a rectangle in frequency, and the inverse of a rectangle is a sinc — a long
oscillation in time. The sharper the mask, the longer the ringing; the transform is behaving exactly as
specified.
IN PRACTICE The engineering fix is a smooth mask (a raised-cosine taper over a few bins) or a time-domain
notch filter — not a bigger FFT. Ringing is bought with bandwidth, never with arithmetic.
WHAT THE NOTCH DID AND DID NOT DO
quantity value
removed amplitude 0.362 g at 90 Hz
residual RMS of the record 0.256 g
other bins changed none
output real yes, to 1e-15
artefact ringing around each burst
The notch is exact in the frequency domain and approximate in the time domain. That trade is
the whole of frequency-domain filter design, and it is the same trade as windowing in the
companion lecture — seen from the other end.
WHY THE SIDEBANDS MATTER
Removing only the 90 Hz carrier leaves the 65 and 115 Hz sidebands, so the fault's envelope
survives. A maintenance engineer who notches one bin and declares the machine healthy has
removed the symptom, not the cause.


## p17
IFFT · FREQUENCY-DOMAIN PROCESSING
A Complete Filtering Chain, Measured at Four Points
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 17 / 30
Figure 1. (a) input record; (b) its spectrum with the three fault bins marked; (c) the same spectrum after zeroing bins 13, 18 and 23; (d)
the inverse transform of the modified spectrum, overlaid on the input. Everything computed, nothing sketched.
IN PRACTICE The mask is three bins wide and the output is clean — but the ringing of slide 16 is still present at each burst. A wider,
tapered mask would trade fault rejection for a smoother waveform; the choice is an engineering decision, not a
mathematical one.
THE FOUR NUMBERS THAT DESCRIBE THE RESULT
quantity value
max |y − x| 0.541 g
RMS difference 0.271 g
input RMS 0.89 g
relative change 30 %
fault bins left 0 of 3
A 30 % change in RMS sounds large for “removing a fault”, and it is: the
fault family carried nearly a third of the record's energy, which is why the
machine was audible before the repair.
HOW TO REPORT IT
Always report the mask with the result: centre frequencies, widths, and
taper. A spectrum alone does not tell a colleague what was removed.


## p18
IFFT · CONVOLUTION
Multiplying Spectra Convolves on the Circle
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 18 / 30
Figure 1. x = [1, 2, 3, 4] and h = [1, −1]. The DFT product gives the length-4 circular result, in which the tail of the
linear result has wrapped onto n = 0 and changed its sign and value.
(1)
IN PRACTICE The cyclic prefix of OFDM exists precisely to turn the linear channel convolution into the circular one
the FFT can invert — slide 23 is this slide, used deliberately.
THE WRAP IS NOT A BUG
Circular convolution is what the DFT is built to do, and it is exactly what a filter needs in two
situations: a periodic signal (one OFDM symbol) and a block of data extended by a cyclic
prefix. Outside those two, the wrap is a defect and must be removed by padding.
THE THREE LENGTHS TO KEEP APART
length belongs to meaning
N the transform length of the DFT
L + M − 1 the convolution length of the linear result
≥ L + M − 1 the padding the length that leaves no wrap
Slide 17 makes the third row a procedure and prices it against the direct sum.


## p19
IFFT · CONVOLUTION
Circular and Linear: the Same Sum, One Wrap Apart
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 19 / 30
Figure 1. x = [1, 2, 3, 4] filtered by h = [1, −1]. Linear convolution has five outputs; the 4-point circular
product has four, and the missing one has wrapped onto the first sample. At N = 5 they agree
exactly.
WRITE THE WRAP OUT
The term x[3]h[1] is the output that should have been the fifth one, −4. It reappears at index 0,
because index 4 does not exist in a 4-point transform.
IN PRACTICE In audio this is heard as a click once per block; in images it is a wrap of the right edge
onto the left. The cure is one line of code and one number: L + M − 1.
THE TWO DEFINITIONS
(4)
(5)
One word — mod N — is the whole difference. The circular sum treats both records as periodic with
period N, which is exactly what the DFT assumes.
THE THEOREM AND ITS CONVERSE
(6)
Frequency-domain multiplication buys a convolution, but only the circular one. To get the linear
convolution you actually want, make the period long enough that the wrap lands on zeros — slide 20.
THE NUMBERS FOR THIS EXAMPLE
quantity value
linear output [1, 1, 1, 1, −4] (5 samples)
circular, N = 4 [−3, 1, 1, 1]
circular, N = 5 [1, 1, 1, 1, −4] — identical


## p20
IFFT · CONVOLUTION
Zero-Pad to L + M − 1 and the Wrap Disappears
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 20 / 30
THE PROCEDURE
1 pad x to length N ≥ L + M − 1 with zeros
2 pad h to the same length N
3 compute X = FFT(x) and H = FFT(h), both of length N
4 multiply point by point: Y[k] = X[k]·H[k]
5 invert and keep the first L + M − 1 samples
If N is smaller, the samples that would have fallen beyond index N−1 are added to the front of the
result. That is the entire difference between a filter that works and a filter that clicks.
WHAT IT COSTS FOR L = M = 1024
method complex mults ratio
direct convolution 1 048 576 1
two FFTs + one IFFT 16 384 64×
with N = 2048 padding 36 864 28×
overlap-save, block 1024 36 864 28×
The crossover is small: below a few dozen taps the direct sum wins, above a few hundred the
FFT wins and the gap widens with every doubling. That crossover is why convolution in DSP
libraries has two implementations and a switch.
IN PRACTICE A 1024-tap FIR at 48 kHz must finish inside a 21.3 ms frame. Direct: 1.05 M
complex multiplies. FFT: 16 k. On the same 100 MHz core that is 42 ms against
0.65 ms — one is impossible in real time, the other is comfortable.


## p21
IFFT · CONVOLUTION
What Fast Convolution Costs, and When It Wins
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 21 / 30
A 512-tap FIR filter at 48 kHz, applied in blocks of 1 536 samples. The transform length must be at least L + M − 1 = 2 047, so it is 2 048. Two forward transforms, one pointwise product, one inverse.
per block direct convolution FFT route ratio
complex multiplies 1 536 × 512 = 786 432 3 × 1 024 × 11 = 33 792 23.3×
blocks per second 31.25 31.25 —
multiplies per second 24.6 × 10⁶ 1.06 × 10⁶ 23.3×
latency added 0 one block, 32 ms —
Table 1. Three transforms, not one: two forward and one inverse. Counting two understates the cost by 50 % — a standard error in student answers. Both columns assume one complex multiply = one operation and N = 2 048 =
2¹¹.
WHEN THE FFT ROUTE LOSES
For short filters — M below about 32 taps at these block sizes — the transform overhead exceeds the
arithmetic it saves, and direct convolution wins. The crossover depends on the block length, the filter
length and the machine; quote all three or quote nothing.
IN PRACTICE The 23× is arithmetic only. Cache behaviour, the cost of building the twiddle table and the
block latency all move the real crossover — which is why libraries choose direct, FFT or
overlap-save internally, per size.


## p22
IFFT · CONVOLUTION
Overlap-Save: Convolution on a Stream
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 22 / 30
The fast convolution of slide 21 works on one block. A stream has no blocks, so the input is cut into pieces of L samples, each piece is extended
with the previous M−1 samples, and the corrupted head of each output block is discarded.
block 0
L samples
keep
last L
block 1
L samples
keep
last L
block 2
L samples
keep
last L
each block is preceded by the last M−1 samples of the previous one; the first M−1 outputs of each block are discarded
THE FOUR NUMBERS THAT DEFINE AN OVERLAP-SAVE FILTER
quantity value where it comes from
filter length M 1 024 taps the specification
skip = M − 1 1 023 samples the tail that would wrap
FFT length N 2 048 next power of two ≥ L + M − 1
latency 42.7 ms at 48 kHz one block of N samples
IN PRACTICE The latency is the price of the FFT's efficiency, and it is the first thing a product manager asks about. Halving it costs a shorter block, which
raises the transform's share of the work — the same trade, one level up.
WHY DISCARD THE HEAD
The circular product is the linear product plus the wrap
of the tail. The wrapped part lands in the first M−1
outputs, so discarding them removes the wrap exactly
— no extra arithmetic.
Overlap-add is the mirror method: keep all outputs and
add the tails. Same cost, different bookkeeping, and
the two are equivalent in every respect that matters.


## p23
IFFT · APPLICATIONS
The OFDM Transmitter Is an Inverse FFT
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 23 / 30
One OFDM symbol carries N complex numbers, one per subcarrier, at spacing Δf. Turning those N numbers into a time waveform is exactly the inverse transform: the subcarrier at index k is the k-th basis
function, and the IFFT sums them.
bits
the payload
constellation
QAM mapping
N symbols
one per subcarrier
IFFT
N-point
add CP
copy the tail
DAC
to the channel
Figure 1. The transmitter chain. The IFFT is not an optimisation here: it is the modulator, and its output is the waveform that leaves the antenna.
THE FOUR NUMBERS OF AN OFDM SYSTEM
quantity relation example (LTE-like)
subcarrier spacing Δf 15 kHz
symbol length 1/Δf 66.7 µs
sample rate N·Δf N = 2048 → 30.72 MHz
prefix length > delay spread 4.7 µs ≈ 7 %
IN PRACTICE The whole numerology follows from one number. Choose Δf and you have chosen the
symbol length, the sample rate for a given N, and — with the channel's delay spread — the
cyclic prefix. That is why Δf is the first parameter in every OFDM standard.


## p24
IFFT · APPLICATIONS
The Prefix Turns the Channel Into a Circular Convolution
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 24 / 30
WHAT THE CHANNEL DOES WITHOUT A PREFIX
The received symbol is the linear convolution of the transmitted symbol with the channel impulse
response. At the block boundary that convolution pulls in the previous symbol — inter-symbol
interference — and inside the block it is not circular, so the FFT cannot invert it subcarrier by
subcarrier.
WHAT THE PREFIX DOES
Copying the last L samples to the front makes the transmitted block periodic over the window the
receiver uses. A linear convolution of a periodic input over one period is a circular convolution, so the
received block is exactly the circular product the DFT inverts — and the previous symbol's tail lands
inside the discarded prefix, not on the data.
IN PRACTICE The design rule is one inequality: prefix length > channel delay spread. Everything else about
the prefix is cost — 7 per cent of the symbol in LTE, and the reason long-delay-spread channels
need a longer prefix and therefore a lower data rate.
THE CHAIN, IN FOUR LINES
1 add a prefix of length L > delay spread
2 the channel performs a circular convolution
3 the receiver's FFT gives Y[k] = H[k]·X[k]
4 equalise with one complex divide per subcarrier
(1)
That single divide is the payoff of the whole construction. No matrix inverse, no deconvolution, no
adaptive equaliser with hundreds of taps — one complex division per subcarrier, per symbol.
It is also the vulnerability: where H[k] is small — a deep fade on one subcarrier — the divide
amplifies noise, which is why practical receivers regularise the division by adding a small
constant to the denominator.


## p25
IFFT · APPLICATIONS
Four More Chains, and Where the Inverse Sits in Each
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 25 / 30
domain what the IFFT produces why the inverse is there the binding constraint
audio mastering the filtered waveform, block by block the equaliser is specified as a curve latency, block size
image processing the filtered image, 2-D convolution becomes a product wrap-around at the borders
medical / radar an image from k-space or range profiles the measurement *is* frequency data reconstruction time
instrumentation a cleaned record for time-domain analysis harmonic removal, trend, averaging record length
communications the transmitted symbol the channel is diagonal in frequency peak-to-average ratio
Table 1. In every row the inverse is not an afterthought: it produces the object the system exists to deliver. The last column is what fails first when the design is pushed.
IN PRACTICE Notice the pattern: wherever the specification is naturally a frequency response, the inverse transform is the implementation. Wherever the specification is a time-domain behaviour, a direct filter is usually
better.


## p26
IFFT · PRACTICAL CONSIDERATIONS
Scaling, Quantisation, and How to Measure a Reconstruction
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 26 / 30
Figure 1. Round-trip error for one transform in three arithmetic models, against length. Double precision is flat
at 1e-15; single at 1e-7; 16-bit block floating at 1e-3.
SCALING RULES THAT SURVIVE CONTACT
1 scale in one place: the inverse, once
2 in fixed point, scale by ½ per stage or reserve log₂N bits
3 quantise the spectrum, not the waveform, if you must choose
IN PRACTICE Quantising a spectrum to a 16-bit fraction perturbs the reconstructed record by 5e-6 relative
— six orders of magnitude below the signal, which is why spectral compression works at all.
THREE NUMBERS THAT DESCRIBE A RECONSTRUCTION
metric formula what it catches
max error max|y − x| a click, a wrap, a spike
RMS error √mean(y − x)² overall fidelity
SNR 20log₁₀(ǁxǁ/ǁy − xǁ) usability in a link
Report all three or none: a maximum error hides a systematic bias, an RMS hides a single spike,
and an SNR hides both from anyone who does not know the bandwidth.
AND THE REAL-VERSUS-COMPLEX QUESTION
A real record needs N/2 + 1 coefficients; a complex one needs all N. If your inverse produces a
complex output from real data, either you broke the symmetry (slide 15) or you are deliberately
building an analytic signal — decide which before shipping.
IN PRACTICE The cheapest regression test in signal processing: transform a known record, invert it, and
assert the round trip. It catches scaling, indexing and symmetry errors at once.


## p27
IFFT · ASSESSMENT
Reconstruction Problems
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 27 / 30
1 Given X = [10, −2+2j, −2, −2−2j], reconstruct x[n] by hand for n = 0 and n = 1. State the 1/N explicitly.
2 The same spectrum is inverted with the forward FFT only. Write the three lines of code and say why each conjugation is there.
3 You zero bin 5 of a real 1 024-point record and the output is complex. Explain, and give the two ways to fix it — one if you meant it, one if you did not.
4 x has 1 536 samples, h has 512. Choose a transform length for fast convolution, justify it, and count the transforms you must perform.
5 A colleague reports “the IFFT is slow”. Give three different measurements that could produce that impression, with three different fixes.
IN PRACTICE Full solutions, with every intermediate complex number, are in the instructor notes and in the exercise pack that accompanies this lecture.


## p28
IFFT · ASSESSMENT
A Frequency-Domain Filtering Exercise, With Its Trap
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 28 / 30
A 2 048-sample record at 8 kHz contains a 500 Hz machine tone of amplitude 0.8, a 1 250 Hz tone of amplitude 0.3, and broadband noise. You are asked to remove the 500 Hz tone and prove you have
done it.
# step expected answer the trap
1 Δf and the bin of each tone 3.90625 Hz; 128 and 320 500/3.90625 = 128 exactly — the tone is on a bin
2 the mask zero bins 128 and 1 920 forgetting the conjugate partner → complex output
3 the amplitude before and after 0.8 → 0.000 a one-sided amplitude read from |X|/N instead of 2|X|/N
4 the output in the time domain the 1 250 Hz tone survives intact ringing at the mask edge looks like a new tone
5 the proof spectrum at 500 Hz < 0.01; SNR of the 1 250 Hz tone unchanged quoting a change in RMS without a spectrum
Table 1. The exercise, with the five places students lose marks. Every number is computable from the definitions; none requires a simulation.
IN PRACTICE Mark the trap column, not just the answer. A student who notices the conjugate partner has understood the lecture; one who does not has memorised it.


## p29
IFFT · SYNTHESIS
The Lecture in Six Equations and One Checklist
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 29 / 30
the inverse, derived in §5
the matrix statement of the same fact
one core, two directions
why a real record stays real
what a spectral product does
the length that makes it linear
THE CHECKLIST BEFORE YOU SHIP
1 round trip exact: ifft(fft(x)) = x
2 the 1/N in exactly one place
3 output real to 1e-12 when the input was real
AND THE SENTENCE TO REMEMBER
The inverse does not check what you asked for; it builds exactly what the coefficients describe —
including the ringing, the wrap and the quadrature you did not intend.
IN PRACTICE Analysis answers a question. Synthesis produces a product. The second is where
engineering actually lives, and it is the half that the mathematics of the transform alone will
not protect you from.


## p30
IFFT · REFERENCES
Sources for This Lecture
Digital Signal Processing · Tanta University, Faculty of Engineering IFFT · 30 / 30
CITED IN THIS LECTURE
[1] A. V. Oppenheim, R. W. Schafer and J. R. Buck, Discrete-Time Signal Processing, 2nd ed., Prentice Hall, 1999 — ch. 8
(the DFT and its inverse) and ch. 9 (computation).
[2] MIT OpenCourseWare 6.341, Discrete-Time Signal Processing, Fall 2005, Prof. A. V. Oppenheim, lecture 19, “FFT
Algorithms”: the IDFT is the DFT with the opposite exponent and a scale factor, and is computed by the same analysis.
[3] MIT OpenCourseWare 2.161, Signal Processing: Continuous and Discrete, Fall 2008, Prof. D. Rowell, handout “The
Fast Fourier Transform”, §“MATLAB FFT Routines” and the appendix routine ifftx: ifftx(F) = conj(fft(conj(F)))/N.
[4] MIT OpenCourseWare RES.6-008, Digital Signal Processing, lectures 18–20, “Computation of the discrete Fourier
transform”, with problem sets and solutions.
[5] MathWorks, “fft” and “ifft” function reference, MATLAB documentation: the inverse carries the 1/N; fft carries none.
HOW THESE WERE USED
The definitions and the derivation follow [1] and [2]. The conjugate identity and the MATLAB conventions
are taken from [3] and [5], which print the inverse routine and its scaling explicitly. The FFT reference
material ([2]–[4]) supports the operation counts on the companion lecture's slides.
WHAT IS ORIGINAL HERE
The three worked signals (a machine record, a voiced sound, a filtering chain) were computed for this
lecture and are simulated; every figure and number is generated by the scripts that accompany it. No figure
is copied from a textbook.
LICENSING AND ATTRIBUTION
MIT OpenCourseWare materials are cited by course, lecture and instructor and are not reproduced: the
slides redraw every diagram and recompute every example. Institutional emblems of MIT, Stanford or ETH
are not used anywhere in these lectures.
IN PRACTICE If you reuse this material, keep the citations: they are the difference between a teaching
resource and an unattributed slide deck.
