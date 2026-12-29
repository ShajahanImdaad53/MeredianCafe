import ts from "typescript-eslint";
export default [
  { ignores: ["**/dist/**", "**/.wrangler/**", "test-results/**"] },
  ...ts.configs.recommended,
];
