/**
 * Disabled by design for the WordPress MySQL + Neon Postgres hybrid setup.
 *
 * courses, modules, and lessons are owned by WordPress MySQL and contain
 * live production data. Never seed or overwrite them from this backend.
 */
console.log('Seed skipped: courses, modules, and lessons are managed directly in WordPress MySQL.');
export {};
