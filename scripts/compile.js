// Compile contracts/DemoStockToken.sol with solc-js.
// Usage: node scripts/compile.js
// Output: build/DemoStockToken.json { abi, bytecode }
const fs = require("fs");
const path = require("path");
const solc = require("solc");

const ROOT = path.join(__dirname, "..");

function findImports(importPath) {
  try {
    // OpenZeppelin and other node_modules imports
    const full = path.join(ROOT, "node_modules", importPath);
    if (fs.existsSync(full)) return { contents: fs.readFileSync(full, "utf8") };
    // Relative imports inside contracts/
    const rel = path.join(ROOT, "contracts", importPath);
    if (fs.existsSync(rel)) return { contents: fs.readFileSync(rel, "utf8") };
    return { error: "not found: " + importPath };
  } catch (e) {
    return { error: String(e) };
  }
}

const source = fs.readFileSync(
  path.join(ROOT, "contracts", "DemoStockToken.sol"),
  "utf8"
);

const input = {
  language: "Solidity",
  sources: { "DemoStockToken.sol": { content: source } },
  settings: {
    evmVersion: "paris", // avoid PUSH0: safest for OP-stack testnets
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));

if (output.errors) {
  const fatal = output.errors.filter((e) => e.severity === "error");
  output.errors.forEach((e) => console.log(e.severity + ": " + e.formattedMessage));
  if (fatal.length) process.exit(1);
}

const contract = output.contracts["DemoStockToken.sol"]["DemoStockToken"];
fs.mkdirSync(path.join(ROOT, "build"), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, "build", "DemoStockToken.json"),
  JSON.stringify(
    { abi: contract.abi, bytecode: "0x" + contract.evm.bytecode.object },
    null,
    2
  )
);
console.log("compiled OK: build/DemoStockToken.json");
console.log("bytecode bytes:", contract.evm.bytecode.object.length / 2);
