const { copyFileSync } = require("node:fs");
const { join } = require("node:path");

copyFileSync(
  join(__dirname, "..", "js", "afterhours-engine.js"),
  join(__dirname, "..", "functions", "afterhours-engine.js")
);
