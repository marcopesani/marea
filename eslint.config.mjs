import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Each module can import only these other modules. app/ can import all of them. */
const allowed = {
  core: [],
  catalogue: ["core"],
  sound: ["core", "catalogue"],
  scene: ["core", "catalogue"],
  music: ["core"],
  jobs: ["core", "catalogue", "music"],
};

const borders = Object.entries(allowed).map(([module, others]) => ({
  files: [`lib/${module}/**`],
  ignores: ["**/*.test.ts"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            regex: `^@/(?!lib/(${others.join("|") || "-"})(/|$))`,
            message: "This module cannot know that one.",
          },
        ],
      },
    ],
  },
}));

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...borders,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
