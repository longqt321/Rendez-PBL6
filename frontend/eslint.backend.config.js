import path from "node:path"
import js from "@eslint/js"
import globals from "globals"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

const BACKEND_RESTRICTED_SYNTAX = [
  {
    selector: "TSAsExpression > TSAsExpression > TSUnknownKeyword",
    message: "Avoid double cast `as unknown as`; narrow types properly (CONVENTIONS.md §11).",
  },
  {
    selector:
      'CallExpression[callee.property.name="catch"] > ArrowFunctionExpression[body.type="BlockStatement"][body.body.length=0]',
    message:
      "Do not silently swallow errors with `.catch(() => {})`; log with pino logger (CONVENTIONS.md §11).",
  },
]

const SHARED_BACKEND_RULES = {
  "@typescript-eslint/no-unused-vars": [
    "error",
    { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
  ],
  "@typescript-eslint/no-explicit-any": "error",
  "no-restricted-syntax": ["error", ...BACKEND_RESTRICTED_SYNTAX],
}

export default defineConfig([
  globalIgnores(["**/dist/**", "**/generated/**", "**/node_modules/**", "frontend/**"]),
  {
    files: ["backend/src/**/*.ts", "backend/scripts/**/*.ts", "backend/test/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      globals: {
        ...globals.node,
        Bun: "readonly",
      },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: path.resolve(import.meta.dirname, "../backend"),
      },
    },
    rules: SHARED_BACKEND_RULES,
  },
  {
    files: ["packages/schema/src/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: {
        ...globals.node,
        Bun: "readonly",
      },
    },
    rules: SHARED_BACKEND_RULES,
  },
])
