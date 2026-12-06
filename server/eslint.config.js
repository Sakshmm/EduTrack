// ESLint flat config for the API (Node.js, ES modules).
import js from "@eslint/js";
import globals from "globals";

export default [
    { ignores: ["node_modules/**", "uploads/**", "coverage/**"] },
    js.configs.recommended,
    {
        files: ["**/*.{js,mjs}"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: { ...globals.node }
        },
        rules: {
            "no-unused-vars": ["error", { argsIgnorePattern: "^_|^next$|^req$|^res$", caughtErrors: "none" }],
            "no-console": "off",
            eqeqeq: ["error", "smart"],
            "prefer-const": "error",
            "no-var": "error"
        }
    }
];
