import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // React Compiler rules flag the v1 pages' fetch-on-mount effects (setState after api calls),
    // Date.now() in render and localStorage/prop syncing. These work today; keep them visible as
    // warnings and fix each page when it moves to TanStack Query with its v2 API route.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated Prisma client and local agent tooling (both git-ignored).
    "prisma/generated/**",
    ".agents/**",
    ".claude/**",
    ".windsurf/**",
  ]),
]);

export default eslintConfig;
