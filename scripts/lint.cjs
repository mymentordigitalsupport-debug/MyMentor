const { spawnSync } = require("node:child_process");
const path = require("node:path");

const eslint = path.join(path.dirname(require.resolve("eslint/package.json")), "bin", "eslint.js");
const result = spawnSync(process.execPath, [eslint, "src", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, ESLINT_USE_FLAT_CONFIG: "false" },
});

if (result.error) {
  console.error(result.error.message);
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
