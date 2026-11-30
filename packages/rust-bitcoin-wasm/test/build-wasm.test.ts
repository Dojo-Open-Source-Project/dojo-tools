import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const script = fileURLToPath(
  new URL("../scripts/build-wasm.mjs", import.meta.url),
);
let temporary: string;
let env: NodeJS.ProcessEnv;
beforeEach(() => {
  temporary = mkdtempSync(join(tmpdir(), "dojo-build-test-"));
  env = {
    ...process.env,
    PATH: `${temporary}${delimiter}${process.env.PATH}`,
    CC_wasm32_unknown_unknown: "custom-cc",
    AR_wasm32_unknown_unknown: "custom-ar",
    DOJO_BUILD_TEST: temporary,
  };
  const stub = `#!/usr/bin/env node
const { basename, join } = require('node:path');
const { writeFileSync } = require('node:fs');
const command = basename(process.argv[1]);
const args = process.argv.slice(2);
const root = process.env.DOJO_BUILD_TEST;
if (command === 'rustc') console.log('rustc test');
if (command === 'rustup') console.log('wasm32-unknown-unknown');
if (command === 'clang') { console.error('unsupported wasm target'); process.exit(1); }
if (command === 'cargo') {
  if (args[0] === 'metadata') console.log(JSON.stringify({
    packages: [{ id: 'engine', name: 'dojo-rust-bitcoin-wasm' }, { id: 'bindgen', version: '9.8.7' }],
    resolve: { root: 'engine', nodes: [{ id: 'engine', deps: [{ name: 'wasm_bindgen', pkg: 'bindgen' }] }] }
  }));
  else {
    writeFileSync(join(root, 'built'), 'yes');
    writeFileSync(join(root, 'compiler-env'), JSON.stringify({
      CFLAGS: process.env.CFLAGS,
      TARGET_CFLAGS: process.env.TARGET_CFLAGS,
      CFLAGS_wasm32_unknown_unknown: process.env.CFLAGS_wasm32_unknown_unknown,
      'CFLAGS_wasm32-unknown-unknown': process.env['CFLAGS_wasm32-unknown-unknown'],
    }));
    console.log(JSON.stringify({ reason: 'compiler-artifact', package_id: 'other', filenames: ['/wrong.wasm'] }));
    console.log(JSON.stringify({ reason: 'compiler-artifact', package_id: 'engine', filenames: [join(root, 'custom target', 'engine.wasm')] }));
  }
}
if (command === 'wasm-bindgen') {
  if (args[0] === '--version') console.log('wasm-bindgen ' + (process.env.DOJO_TEST_CLI_VERSION || '9.8.7'));
  else writeFileSync(join(root, 'artifact'), args[0]);
}
`;
  for (const name of ["rustc", "rustup", "cargo", "wasm-bindgen", "clang"]) {
    const path = join(temporary, name);
    writeFileSync(path, stub);
    chmodSync(path, 0o755);
  }
});
afterEach(() => rmSync(temporary, { recursive: true, force: true }));

// These fixtures are executable POSIX tools; Windows consumer coverage is separate.
describe.skipIf(process.platform === "win32")(
  "Rust build orchestration",
  () => {
    it("uses Cargo's reported artifact path, including spaces, and resolved bindgen version", () => {
      const result = spawnSync(process.execPath, [script], {
        env,
        encoding: "utf8",
      });
      expect(result.status, result.stderr).toBe(0);
      expect(readFileSync(join(temporary, "artifact"), "utf8")).toBe(
        join(temporary, "custom target", "engine.wasm"),
      );
    });

    it.each([undefined, "-O2 -DUSER_FLAG=1"])(
      "selects WASM integer arithmetic while preserving caller flags (%s)",
      (flags) => {
        env.CFLAGS = "-DGLOBAL_FLAG=1";
        env.TARGET_CFLAGS = "-DTARGET_FLAG=1";
        env["CFLAGS_wasm32-unknown-unknown"] = "-DHYPHEN_FLAG=1";
        if (flags === undefined) delete env.CFLAGS_wasm32_unknown_unknown;
        else env.CFLAGS_wasm32_unknown_unknown = flags;
        const result = spawnSync(process.execPath, [script], {
          env,
          encoding: "utf8",
        });
        expect(result.status, result.stderr).toBe(0);
        expect(
          JSON.parse(readFileSync(join(temporary, "compiler-env"), "utf8")),
        ).toEqual({
          CFLAGS: "-DGLOBAL_FLAG=1",
          TARGET_CFLAGS: "-DTARGET_FLAG=1",
          "CFLAGS_wasm32-unknown-unknown": "-DHYPHEN_FLAG=1",
          CFLAGS_wasm32_unknown_unknown: flags
            ? `${flags} -DUSE_FORCE_WIDEMUL_INT64`
            : "-DUSE_FORCE_WIDEMUL_INT64",
        });
      },
    );

    it("checks prerequisites without building", () => {
      const result = spawnSync(process.execPath, [script, "--check"], {
        env,
        encoding: "utf8",
      });
      expect(result.status, result.stderr).toBe(0);
      expect(() => readFileSync(join(temporary, "built"))).toThrow();
    });

    it("gives an installation command for the resolved version when the CLI mismatches", () => {
      env.DOJO_TEST_CLI_VERSION = "1.2.3";
      const result = spawnSync(process.execPath, [script, "--check"], {
        env,
        encoding: "utf8",
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        "cargo install wasm-bindgen-cli --version 9.8.7 --locked",
      );
    });

    it("explains how to replace a compiler without WASM support", () => {
      for (const name of [
        "CC_wasm32-unknown-unknown",
        "CC_wasm32_unknown_unknown",
        "TARGET_CC",
        "CC",
      ])
        delete env[name];
      const result = spawnSync(process.execPath, [script, "--check"], {
        env,
        encoding: "utf8",
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("CC_wasm32_unknown_unknown");
      expect(result.stderr).toContain("unsupported wasm target");
    });
  },
);
