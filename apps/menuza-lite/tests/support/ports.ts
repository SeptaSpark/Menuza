/** Set E2E_PORT_SHIFT (for example 100) to run the browser tests twice at once on one computer. */
const shift = Number(process.env.E2E_PORT_SHIFT ?? 0);
export const DATABASE = 54390 + shift;
export const LIVE = 4390 + shift;
export const DEMO = 4391 + shift;
export const UNSET = 4392 + shift;
