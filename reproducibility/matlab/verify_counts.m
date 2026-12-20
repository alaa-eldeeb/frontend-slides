% verify_counts.m — MATLAB mirror of reproducibility/verify_counts.py
for N = [8 1024]
    stages = log2(N);
    butterflies = N/2*stages;
    w1 = sum(N ./ 2.^(1:stages));               % W = 1 occurrences
    wj = sum(N ./ 2.^(2:stages));               % W = -j occurrences
    genuine = butterflies - w1 - wj;
    cadd = 2*butterflies;
    real_flops = 6*butterflies + 2*cadd;
    fprintf('N=%d: butterflies %d, W=1 %d, W=-j %d, genuine %d, adds %d, real flops %d\n', ...
        N, butterflies, w1, wj, genuine, cadd, real_flops);
    if N == 1024
        assert(butterflies == 5120 && genuine == 3586 && cadd == 10240);
        assert(real_flops == 51200);
    else
        assert(butterflies == 12 && genuine == 2 && cadd == 24);
    end
end
disp('counts: all checks passed');
