// Stub for the IDE's account backend. SDEV Live never talks to it: the
// vendored SDEV code only reaches it from online features (cloud AI brain,
// shared libraries), which are not used here.
const offline = () => { throw new Error('offline: not available in SDEV Live'); };
export const supabase = new Proxy({}, { get: () => offline }) as never;
