import js from "@eslint/js"
import globals from "globals"
import jsxA11y from "eslint-plugin-jsx-a11y"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

const RAW_TAILWIND_CHECKS = [
  {
    pattern: /\b(?:bg-white|text-white|border-white|bg-black)\b/,
    message:
      "Avoid raw black/white Tailwind utility; use semantic theme tokens (CONVENTIONS.md §3).",
  },
  {
    pattern:
      /\b(?:bg|text|border|ring|fill|stroke)-(?:amber|emerald|blue|red|green|slate)-\d{2,3}(?:\/\d+)?\b/,
    message: "Avoid raw Tailwind palette colors; use semantic theme tokens (CONVENTIONS.md §3).",
  },
  {
    pattern: /\brounded-\[[^\]]+\]/,
    message:
      "Avoid arbitrary border-radius; use rounded-sm..4xl or rounded-surface/control/thumb (CONVENTIONS.md §2).",
  },
  {
    pattern: /\btext-\[(?:[0-9]|1[01])px\]|\btext-\[0?\.[0-7]\d*rem\]/,
    message:
      "Minimum allowed font size is text-xs (12px); avoid smaller arbitrary sizes (CONVENTIONS.md §4).",
  },
]

function checkTailwindString(value, node, context) {
  for (const check of RAW_TAILWIND_CHECKS) {
    if (check.pattern.test(value)) {
      context.report({ node, message: check.message })
    }
  }
}

function walkClassNameExpression(node, context) {
  if (!node) return
  if (node.type === "Literal" && typeof node.value === "string") {
    checkTailwindString(node.value, node, context)
    return
  }
  if (node.type === "TemplateLiteral") {
    for (const quasi of node.quasis) {
      checkTailwindString(quasi.value.raw, quasi, context)
    }
    for (const expr of node.expressions) {
      walkClassNameExpression(expr, context)
    }
    return
  }
  if (node.type === "JSXExpressionContainer") {
    walkClassNameExpression(node.expression, context)
    return
  }
  if (node.type === "ConditionalExpression") {
    walkClassNameExpression(node.consequent, context)
    walkClassNameExpression(node.alternate, context)
    return
  }
  if (node.type === "LogicalExpression") {
    walkClassNameExpression(node.left, context)
    walkClassNameExpression(node.right, context)
    return
  }
  if (node.type === "ArrayExpression") {
    for (const elem of node.elements) {
      walkClassNameExpression(elem, context)
    }
    return
  }
  if (node.type === "CallExpression") {
    for (const arg of node.arguments) {
      walkClassNameExpression(arg, context)
    }
  }
}

function containsDisallowedEmDash(text) {
  if (!text.includes("—")) return false
  return text.trim() !== "—"
}

const rendezConventionsPlugin = {
  rules: {
    "no-raw-tailwind-tokens": {
      meta: { type: "problem", schema: [] },
      create(context) {
        return {
          JSXAttribute(node) {
            if (node.name?.type === "JSXIdentifier" && node.name.name === "className") {
              walkClassNameExpression(node.value, context)
            }
          },
        }
      },
    },
    "spinner-vietnamese-aria-label": {
      meta: { type: "problem", schema: [] },
      create(context) {
        return {
          JSXOpeningElement(node) {
            if (node.name?.type !== "JSXIdentifier" || node.name.name !== "Spinner") {
              return
            }
            const hasSpread = node.attributes.some((attr) => attr.type === "JSXSpreadAttribute")
            if (hasSpread) {
              return
            }
            const ariaLabel = node.attributes.find(
              (attr) => attr.type === "JSXAttribute" && attr.name?.name === "aria-label",
            )
            if (!ariaLabel) {
              context.report({
                node,
                message:
                  'Spinner must pass a Vietnamese aria-label (e.g. aria-label="Đang tải...") (CONVENTIONS.md §9).',
              })
              return
            }
            if (
              ariaLabel.value?.type === "Literal" &&
              typeof ariaLabel.value.value === "string" &&
              (ariaLabel.value.value.trim() === "" ||
                ariaLabel.value.value.trim().toLowerCase() === "loading")
            ) {
              context.report({
                node: ariaLabel,
                message:
                  'Spinner aria-label must be descriptive Vietnamese text, not "Loading" (CONVENTIONS.md §9).',
              })
            }
          },
        }
      },
    },
    "no-eyebrow-prop": {
      meta: { type: "problem", schema: [] },
      create(context) {
        return {
          JSXAttribute(node) {
            if (node.name?.type === "JSXIdentifier" && node.name.name === "eyebrow") {
              context.report({
                node,
                message: "Remove eyebrow prop in UI components (anti-AI-slop rule).",
              })
            }
          },
        }
      },
    },
    "no-ui-em-dash": {
      meta: { type: "problem", schema: [] },
      create(context) {
        return {
          JSXText(node) {
            if (containsDisallowedEmDash(node.value)) {
              context.report({
                node,
                message: "Avoid em-dash (—) in UI copy; use standard punctuation.",
              })
            }
          },
          JSXAttribute(node) {
            if (
              node.value?.type === "Literal" &&
              typeof node.value.value === "string" &&
              containsDisallowedEmDash(node.value.value)
            ) {
              context.report({
                node: node.value,
                message: "Avoid em-dash (—) in UI copy attributes; use standard punctuation.",
              })
            }
          },
        }
      },
    },
  },
}

const SHARED_RESTRICTED_SYNTAX = [
  {
    selector: 'ExpressionStatement > Literal[value="use client"]',
    message: 'Remove "use client" directive (rsc: false, CONVENTIONS.md §1).',
  },
  {
    selector: "TSAsExpression > TSAsExpression > TSUnknownKeyword",
    message: "Avoid double cast `as unknown as`; narrow types properly (CONVENTIONS.md §10).",
  },
  {
    selector:
      'BinaryExpression[operator=/^==?=$/][left.callee.property.name="stringify"][right.callee.property.name="stringify"]',
    message:
      "Use `isEqual` from `es-toolkit` instead of comparing `JSON.stringify` outputs (CONVENTIONS.md §1).",
  },
]

export default defineConfig([
  globalIgnores(["dist", "coverage", "node_modules", "scripts/cold-start/**"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": ["error", ...SHARED_RESTRICTED_SYNTAX],
    },
  },
  {
    files: ["src/features/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/**/*.{ts,tsx}", "**/*.test.{ts,tsx}"],
    plugins: { rendez: rendezConventionsPlugin },
    rules: {
      "rendez/no-raw-tailwind-tokens": "error",
      "rendez/spinner-vietnamese-aria-label": "error",
      "rendez/no-eyebrow-prop": "error",
      "rendez/no-ui-em-dash": "error",
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react-router",
              importNames: ["useSearchParams"],
              message:
                "Use `nuqs` (`useQueryState` / `useQueryStates`) instead of `useSearchParams` (CONVENTIONS.md §1).",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        {
          name: "Intl",
          message: "Use @/lib/format helpers instead of Intl.* (CONVENTIONS.md §5).",
        },
        {
          name: "localStorage",
          message: "Use useLocalStorage from @uidotdev/usehooks (CONVENTIONS.md §1).",
        },
        {
          name: "sessionStorage",
          message: "Use useSessionStorage from @uidotdev/usehooks (CONVENTIONS.md §1).",
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          property: "toFixed",
          message: "Use @/lib/format helpers instead of toFixed (CONVENTIONS.md §5).",
        },
        {
          property: "toLocaleString",
          message: "Use @/lib/format helpers instead of toLocaleString (CONVENTIONS.md §5).",
        },
        {
          property: "toLocaleDateString",
          message: "Use @/lib/format helpers instead of toLocaleDateString (CONVENTIONS.md §5).",
        },
        {
          object: "document",
          property: "getElementById",
          message: "Use useRef instead of document.getElementById (CONVENTIONS.md §1).",
        },
        {
          object: "document",
          property: "querySelector",
          message: "Use useRef instead of document.querySelector (CONVENTIONS.md §1).",
        },
        {
          object: "document",
          property: "querySelectorAll",
          message: "Use useRef instead of document.querySelectorAll (CONVENTIONS.md §1).",
        },
        {
          object: "window",
          property: "matchMedia",
          message:
            "Use useIsDesktop or useMediaQuery instead of window.matchMedia (CONVENTIONS.md §1).",
        },
        {
          object: "navigator",
          property: "clipboard",
          message: "Use useCopyToClipboard from @uidotdev/usehooks (CONVENTIONS.md §1).",
        },
        {
          object: "navigator",
          property: "geolocation",
          message: "Use useUserLocation from @/hooks/use-user-location (CONVENTIONS.md §1).",
        },
      ],
      "no-restricted-syntax": [
        "error",
        ...SHARED_RESTRICTED_SYNTAX,
        {
          selector: 'NewExpression[callee.name="ResizeObserver"]',
          message:
            "Use useMeasure from @uidotdev/usehooks instead of ResizeObserver (CONVENTIONS.md §1).",
        },
        {
          selector: 'JSXOpeningElement[name.name="hr"]',
          message:
            "Use `Separator` from `@/components/ui/separator` instead of raw `<hr>` (CONVENTIONS.md §1).",
        },
        {
          selector: 'JSXOpeningElement[name.name="Loader2"]',
          message:
            "Use `Spinner` from `@/components/ui/spinner` instead of `<Loader2>` (CONVENTIONS.md §1).",
        },
        {
          selector:
            'JSXOpeningElement[name.name="input"]:has(JSXAttribute[name.name="type"][value.value="file"])',
          message:
            'Use `useDropzone` (`react-dropzone`) instead of raw `<input type="file">` (CONVENTIONS.md §1).',
        },
      ],
    },
  },
  {
    files: ["*.config.{js,ts}", "vite.config.ts"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["**/src/components/ui/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  {
    files: ["**/src/app/router/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
])
