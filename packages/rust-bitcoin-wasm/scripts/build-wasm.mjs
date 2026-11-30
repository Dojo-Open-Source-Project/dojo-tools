import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = fileURLToPath(new URL("../src/wasm/", import.meta.url));
const manifest = "rust/rust-bitcoin-wasm/Cargo.toml";
const target = "wasm32-unknown-unknown";
const buildEnv = { ...process.env };
// Use libsecp256k1's 32-bit limbs to avoid emulated 128-bit multiplication in WASM.
// Cargo's cc crate combines these target flags with the caller's other CFLAGS.
buildEnv.CFLAGS_wasm32_unknown_unknown = [
  buildEnv.CFLAGS_wasm32_unknown_unknown,
  "-DUSE_FORCE_WIDEMUL_INT64",
]
  .filter(Boolean)
  .join(" ");
const options = {
  cwd: root,
  env: buildEnv,
  encoding: "utf8",
  maxBuffer: 16 * 1024 * 1024,
};

function capture(command, args, hint) {
  const result = spawnSync(command, args, {
    ...options,
    stdio: ["ignore", "pipe", "inherit"],
  });
  if (result.error || result.status !== 0) {
    throw new Error(
      `${command} failed${result.error ? `: ${result.error.message}` : ` (exit ${result.status})`}. ${hint}`,
    );
  }
  return result.stdout.trim();
}

function prepare() {
  const rustHint =
    "Install Rust using rustup; rust-toolchain.toml selects the required toolchain, WASM target and LLVM tools.";
  capture("rustc", ["--version"], rustHint);
  const installedTargets = capture(
    "rustup",
    ["target", "list", "--installed"],
    rustHint,
  );
  if (!installedTargets.split(/\r?\n/).includes(target)) {
    throw new Error(
      `Missing Rust target. Run from this package: rustup target add ${target}`,
    );
  }
  const metadata = JSON.parse(
    capture(
      "cargo",
      [
        "metadata",
        "--locked",
        "--format-version",
        "1",
        "--filter-platform",
        target,
        "--manifest-path",
        manifest,
      ],
      rustHint,
    ),
  );
  const crate = metadata.packages.find(
    (pkg) => pkg.id === metadata.resolve.root,
  );
  const resolved = metadata.resolve.nodes.find((node) => node.id === crate.id);
  const bindgenId = resolved.deps.find(
    (dep) => dep.name === "wasm_bindgen",
  )?.pkg;
  const bindgenVersion = metadata.packages.find(
    (pkg) => pkg.id === bindgenId,
  )?.version;
  if (!bindgenVersion)
    throw new Error("Could not resolve wasm-bindgen from Cargo metadata");
  const bindgenHint = `Run: cargo install wasm-bindgen-cli --version ${bindgenVersion} --locked`;
  const cliVersion = capture("wasm-bindgen", ["--version"], bindgenHint);
  if (cliVersion !== `wasm-bindgen ${bindgenVersion}`) {
    throw new Error(
      `Expected wasm-bindgen ${bindgenVersion}, found ${cliVersion}. ${bindgenHint}`,
    );
  }

  // Cargo's cc build dependency owns explicit compiler overrides, including wrappers.
  const compilerOverrides = [
    "CC_wasm32-unknown-unknown",
    "CC_wasm32_unknown_unknown",
    "TARGET_CC",
    "CC",
  ];
  if (!compilerOverrides.some((name) => buildEnv[name])) {
    const probe = mkdtempSync(join(tmpdir(), "dojo-wasm-clang-"));
    try {
      const result = spawnSync(
        "clang",
        [
          `--target=${target}`,
          "-x",
          "c",
          "-c",
          "-o",
          join(probe, "probe.o"),
          "-",
        ],
        { ...options, input: "int probe(void) { return 0; }" },
      );
      if (result.error || result.status !== 0) {
        throw new Error(
          `A clang compiler with WebAssembly support is required. Install LLVM or set CC_wasm32_unknown_unknown to its clang executable. ${result.stderr || result.error?.message || ""}`,
        );
      }
    } finally {
      rmSync(probe, { recursive: true, force: true });
    }
  }

  const archiverOverrides = [
    "AR_wasm32-unknown-unknown",
    "AR_wasm32_unknown_unknown",
    "TARGET_AR",
    "AR",
  ];
  if (!archiverOverrides.some((name) => buildEnv[name])) {
    if (
      spawnSync("llvm-ar", ["--version"], { ...options, stdio: "ignore" })
        .status === 0
    ) {
      buildEnv.AR_wasm32_unknown_unknown = "llvm-ar";
    } else {
      const targetLibdir = capture(
        "rustc",
        ["--print", "target-libdir"],
        rustHint,
      );
      const tools = join(dirname(targetLibdir), "bin");
      const archiver = ["llvm-ar", "llvm-ar.exe"]
        .map((name) => join(tools, name))
        .find((path) => existsSync(path));
      if (!archiver)
        throw new Error(
          "WebAssembly requires llvm-ar. Run from this package: rustup component add llvm-tools. Or set AR_wasm32_unknown_unknown explicitly.",
        );
      buildEnv.AR_wasm32_unknown_unknown = archiver;
    }
  }
  return crate.id;
}

try {
  const crateId = prepare();
  if (process.argv.includes("--check")) {
    console.log("Rust/WASM build prerequisites passed.");
  } else {
    const result = spawnSync(
      "cargo",
      [
        "build",
        "--locked",
        "--manifest-path",
        manifest,
        "--target",
        target,
        "--release",
        "--message-format=json-render-diagnostics",
      ],
      { ...options, stdio: ["ignore", "pipe", "inherit"] },
    );
    let artifact;
    for (const line of (result.stdout || "").split(/\r?\n/).filter(Boolean)) {
      const message = JSON.parse(line);
      if (message.reason === "compiler-message" && message.message.rendered)
        process.stderr.write(message.message.rendered);
      if (
        message.reason === "compiler-artifact" &&
        message.package_id === crateId
      ) {
        artifact =
          message.filenames.find((filename) => filename.endsWith(".wasm")) ??
          artifact;
      }
    }
    if (result.error || result.status !== 0)
      throw new Error(
        `Cargo build failed. ${result.error?.message || "Check the compiler diagnostics above and any CC/AR overrides."}`,
      );
    if (!artifact)
      throw new Error(
        "Cargo did not report a WASM artifact for rust-bitcoin bindings",
      );
    mkdirSync(output, { recursive: true });
    execFileSync(
      "wasm-bindgen",
      [
        artifact,
        "--target",
        "web",
        "--out-dir",
        output,
        "--out-name",
        "rust_bitcoin_wasm",
      ],
      { ...options, stdio: "inherit" },
    );
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
