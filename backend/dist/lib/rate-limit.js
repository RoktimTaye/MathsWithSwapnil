const buckets = new Map();
const MAX_BUCKETS = 10_000;
function prune(now, windowMs) {
    if (buckets.size < MAX_BUCKETS)
        return;
    for (const [key, bucket] of buckets) {
        const last = bucket.timestamps[bucket.timestamps.length - 1];
        if (last === undefined || now - last > windowMs) {
            buckets.delete(key);
        }
    }
}
export function checkRateLimit(key, maxRequests, windowMs) {
    const now = Date.now();
    prune(now, windowMs);
    let bucket = buckets.get(key);
    if (!bucket) {
        bucket = { timestamps: [] };
        buckets.set(key, bucket);
    }
    const cutoff = now - windowMs;
    while (bucket.timestamps.length > 0 && (bucket.timestamps[0] ?? Infinity) <= cutoff) {
        bucket.timestamps.shift();
    }
    if (bucket.timestamps.length >= maxRequests) {
        const oldest = bucket.timestamps[0] ?? now;
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        return { allowed: false, retryAfterSec };
    }
    bucket.timestamps.push(now);
    return { allowed: true, retryAfterSec: 0 };
}
