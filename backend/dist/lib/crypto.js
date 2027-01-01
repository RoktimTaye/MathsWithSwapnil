import crypto from 'node:crypto';
const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384; // N=2^14
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLEL = 1;
function scryptAsync(password, salt) {
    return new Promise((resolve, reject) => {
        crypto.scrypt(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_COST, r: SCRYPT_BLOCK_SIZE, p: SCRYPT_PARALLEL }, (err, derived) => {
            if (err)
                reject(err);
            else
                resolve(derived);
        });
    });
}
export async function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = await scryptAsync(password, salt);
    return `scrypt:${salt}:${derived.toString('hex')}`;
}
export async function verifyPassword(password, stored) {
    const parts = stored.split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt')
        return false;
    const [, salt, hashHex] = parts;
    if (!salt || !hashHex)
        return false;
    const expected = Buffer.from(hashHex, 'hex');
    const actual = await scryptAsync(password, salt);
    if (expected.length !== actual.length)
        return false;
    return crypto.timingSafeEqual(expected, actual);
}
export function generateToken() {
    return crypto.randomBytes(32).toString('base64url');
}
export function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}
