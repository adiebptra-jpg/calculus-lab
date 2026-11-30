// Bump ENGINE_VERSION whenever a change in src/core can alter a numerical or
// symbolic result. Saved projects record it so old results can be flagged.
// Format: MAJOR.MINOR.PATCH (semver).
export const ENGINE_VERSION = '1.1.0';

// History
// 1.0.0  Rebuilt from the the-arc-lab prototype (mathjs 14.8.1).
// 1.1.0  mathjs 15.3.0 (security fix GHSA-29qv-4j9f-fjw5 / GHSA-jvff-x2qm-6286).
//        All regression tests pass; symbolic output may differ in term order (e.g. 2+x).
