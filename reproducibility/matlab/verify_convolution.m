% verify_convolution.m — MATLAB mirror of reproducibility/verify_convolution.py
x = [1 2 3 4]; h = [1 -1];
ylin = conv(x, h);                              % [1 1 1 1 -4]
assert(isequal(ylin, [1 1 1 1 -4]));
yc = ifft(fft(x,4).*fft([h 0 0]));              % circular N = 4
assert(max(abs(yc - [-3 1 1 1])) < 1e-12);
% overlap-add, x = 1..7, h = [1 1]
x7 = 1:7; ref = conv(x7, [1 1]);
ola = zeros(1,8);
b0 = ifft(fft([x7(1:4) 0]).*fft([1 1 0 0 0]));
b1 = ifft(fft([x7(5:7) 0 0]).*fft([1 1 0 0 0]));
ola(1:5) = ola(1:5) + b0; ola(5:8) = ola(5:8) + b1(1:4);
assert(isequal(round(real(ola)), ref));
disp('convolution: all checks passed');
