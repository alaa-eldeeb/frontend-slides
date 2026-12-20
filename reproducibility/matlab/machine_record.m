% machine_record.m — MATLAB mirror of reproducibility/machine_record.py
% THE defined vibration record of the FFT lecture (see README).
fs = 5120; N = 1024; df = fs/N;
comp = [ 25  5  0.30 0.30  0.0 ;
         65 13  0.09 0.012 1.1 ;
         90 18  0.36 0.032 0.3 ;
        115 23  0.09 0.012 -0.6;
        250 50  0.12 0.12  0.2 ];
n = (0:N-1)';
x  = zeros(N,1); xb = zeros(N,1);
for i = 1:size(comp,1)
    w = 2*pi*comp(i,1)/fs;
    x  = x  + comp(i,3)*cos(w*n + comp(i,5));
    xb = xb + comp(i,4)*cos(w*n + comp(i,5));
end
X = fft(x);
for i = 1:size(comp,1)
    k = comp(i,2) + 1;                          % bins are 0-based in the table
    Arec = 2*abs(X(k))/N;
    assert(abs(Arec - comp(i,3)) < 1e-9);
end
grow = 20*log10(0.360/0.032);
assert(abs(grow - 21.02) < 0.01);
disp('machine record: all checks passed');
