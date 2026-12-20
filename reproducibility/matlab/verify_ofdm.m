% verify_ofdm.m — MATLAB mirror of reproducibility/verify_ofdm.py
% Engineering convention: ifft carries 1/N. All values exact in halves/quarters.
X = [1 -1 1 1];
x = ifft(X);                                   % [0.5, -0.5j, 0.5, 0.5j]
assert(max(abs(x - [0.5 -0.5i 0.5 0.5i])) < 1e-12);
s = [x(3:4) x];                                % CP = last two samples
h = [1 0.5i 0 0];
H = fft(h);                                    % [1+0.5i, 1.5, 1-0.5i, 0.5]
yl = conv(s, h(1:2));                          % linear channel output
r = yl(3:6);                                   % remove CP
Y = fft(r);
Xhat = Y ./ H;
assert(max(abs(Xhat - X)) < 1e-12);
disp('ofdm: all checks passed');
