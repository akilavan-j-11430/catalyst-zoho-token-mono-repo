import config, { allowTestsIn, allowVendorNames } from "@repo/eslint-config";

// src/env.ts is keyed by environment variable names.
export default [...config, allowVendorNames(["src/env.ts"]), allowTestsIn(["integration"])];
