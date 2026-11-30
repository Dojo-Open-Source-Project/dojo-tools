import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const temporary = mkdtempSync(join(tmpdir(), "dojo-rust-bitcoin-wasm-"));
const run = (command, args, cwd) =>
  execFileSync(command, args, { cwd, stdio: "inherit" });
try {
  run(
    "pnpm",
    ["pack", "--out", join(temporary, "rust-bitcoin-wasm.tgz")],
    root,
  );
  writeFileSync(
    join(temporary, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  run(
    "npm",
    [
      "install",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "./rust-bitcoin-wasm.tgz",
    ],
    temporary,
  );
  const installed = join(
    temporary,
    "node_modules/@dojo-tools/rust-bitcoin-wasm",
  );
  const manifest = JSON.parse(
    readFileSync(join(installed, "package.json"), "utf8"),
  );
  if (manifest.dependencies && Object.keys(manifest.dependencies).length) {
    throw new Error("The package must have no runtime npm dependencies");
  }
  const publishedFiles = new Set([
    "dist",
    "LICENSE.md",
    "README.md",
    "package.json",
  ]);
  for (const entry of readdirSync(installed)) {
    if (!publishedFiles.has(entry)) {
      throw new Error(`Unexpected published asset: ${entry}`);
    }
  }
  writeFileSync(
    join(temporary, "consumer.mjs"),
    `
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import * as bitcoin from '@dojo-tools/rust-bitcoin-wasm';
const { Address, Amount, Network, PublicKey, Transaction, consensus } = bitcoin;
assert.equal('createBitcoinEngine' in bitcoin, false);
const key = PublicKey.from_str('0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798');
assert.equal(Address.p2pkh(key, Network.Bitcoin).to_string(), '1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH');
const raw = Buffer.from('0100000001' + '00'.repeat(32) + 'ffffffff0100ffffffff0101000000000000001976a914' + '00'.repeat(20) + '88ac00000000', 'hex');
const parsed = consensus.deserialize(raw, Transaction);
const output = parsed.output[0];
assert.equal(output.value.to_sat(), 1n);
assert.equal(Address.from_script(output.script_pubkey, Network.Bitcoin).to_string(), '1111111111111111111114oLvT2');
assert.ok(output.script_pubkey.as_bytes() instanceof Uint8Array);
assert.deepEqual(consensus.serialize(parsed), new Uint8Array(raw));
assert.equal(Amount.from_sat(2n ** 64n - 1n).to_sat(), 2n ** 64n - 1n);
const txid = parsed.compute_txid().to_string();
parsed.free();
assert.equal(output.value.to_sat(), 1n); // Child owns its Rust state.
if (isMainThread) {
  const worker = new Worker(new URL(import.meta.url));
  const [[result], [code]] = await Promise.all([once(worker, 'message'), once(worker, 'exit')]);
  assert.equal(result, txid);
  assert.equal(code, 0);
} else {
  parentPort.postMessage(txid);
}
`,
  );
  writeFileSync(
    join(temporary, "consumer.ts"),
    `
import { Address, Amount, Block, Network, ScriptBuf, Transaction, Xpub, bip32, consensus } from '@dojo-tools/rust-bitcoin-wasm';
const tx: Transaction = consensus.deserialize(new Uint8Array(), Transaction);
const block: Block = consensus.deserialize(new Uint8Array(), Block);
const amount: bigint = tx.output[0].value.to_sat();
const serialized: Uint8Array = consensus.serialize(block);
const node: Xpub = bip32.Xpub.from_str('xpub');
const child: Xpub = node.derive_pub(bip32.DerivationPath.from_str('m/0/17'));
const script: ScriptBuf = Address.from_str('address').require_network(Network.Regtest).script_pubkey();
tx.version = 2;
// @ts-expect-error Amounts require exact bigint input
Amount.from_sat(1);
// @ts-expect-error Unchecked addresses cannot produce scripts without checking
Address.from_str('address').script_pubkey();
// @ts-expect-error Address construction requires an explicit network
Address.from_script(script);
// @ts-expect-error Old Dojo transaction views are not exposed
tx.outs;
// @ts-expect-error Old factory is not exported
import { createBitcoinEngine } from '@dojo-tools/rust-bitcoin-wasm';
`,
  );
  run(
    "pnpm",
    [
      "exec",
      "tsc",
      "--ignoreConfig",
      "--noEmit",
      "--strict",
      "--module",
      "nodenext",
      "--target",
      "es2022",
      "--types",
      "node",
      "--typeRoots",
      fileURLToPath(new URL("../../../node_modules/@types", import.meta.url)),
      join(temporary, "consumer.ts"),
    ],
    root,
  );
  run(process.execPath, [join(temporary, "consumer.mjs")], temporary);
  console.log(
    "Packed package types, imports, transaction parsing and worker loading passed.",
  );
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
