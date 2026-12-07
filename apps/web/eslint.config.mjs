import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import config, { allowCatalystSdk, allowVendorNames } from "@repo/eslint-config";

export default [
  ...config,
  reactHooks.configs.flat.recommended,
  reactRefresh.configs.vite,
  // src/catalyst/ is the one seam allowed the Catalyst web SDK, where its `email_id` is read
  // before it is mapped. The vendored shadcn primitives in src/components/ui/ keep upstream's
  // names. See `.claude/rules/general/catalyst-sdk.md` and `readable-code.md`.
  allowCatalystSdk(["src/catalyst/**"]),
  allowVendorNames(["src/catalyst/**", "src/components/ui/**"]),
  // shadcn exports its variant helpers beside the component (`buttonVariants`); the file is
  // vendored, so it keeps upstream's shape and only loses fast refresh.
  { files: ["src/components/ui/**"], rules: { "react-refresh/only-export-components": "off" } },
];
