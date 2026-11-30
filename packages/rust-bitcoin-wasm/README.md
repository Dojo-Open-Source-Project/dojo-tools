# @dojo-tools/rust-bitcoin-wasm

Core [rust-bitcoin 0.32.102](https://docs.rs/bitcoin/0.32.102/bitcoin/) types and
methods compiled to WebAssembly, with ESM and generated TypeScript declarations
for Node.js 24 and later. This is an initial set of core bindings, not full crate
coverage. Rust remains the implementation of Bitcoin operations.

```sh
npm install @dojo-tools/rust-bitcoin-wasm
```

```ts
import {
  Address, Amount, Network, Transaction, bip32, consensus,
} from '@dojo-tools/rust-bitcoin-wasm';

using tx = consensus.deserialize(transactionBytes, Transaction);
console.log(tx.compute_txid().to_string());
const outputs = tx.output;
for (const output of outputs) {
  console.log(output.value.to_sat()); // bigint, including values above 2^53
}
const roundtrip = consensus.serialize(tx);

using node = bip32.Xpub.from_str(accountXpub);
using path = bip32.DerivationPath.from_str('m/0/17');
using child = node.derive_pub(path);
using key = child.to_pub();
using address = Address.p2wpkh(key, Network.Regtest);
console.log(address.to_string());

using amount = Amount.from_sat(100000n);
```

WASM initializes synchronously on import, once per Node worker. The package has no
runtime npm dependencies, native addons or installation scripts. Consumers do not
need Rust. When bundling a server, keep this package external so its WASM remains
beside the generated loader in `dist/wasm`.

## Interface and coverage

Names follow Rust's `snake_case` methods and field names. `input`, `output`,
`previous_output`, `script_sig`, `script_pubkey`, `witness` and `lock_time` retain
their upstream meanings. Parsing does not take a network or extract addresses.
Call `Address.from_script(script, network)` when an application needs an address.

The initial bindings cover:

- `Transaction`, `TxIn`, `TxOut`, `OutPoint`, `Witness`: construction, field access,
  transaction mutation, consensus round trips, txid/wtxid, sizes, weight, coinbase
  and RBF inspection. Script signatures and full witness stacks are preserved.
- `Block` and `block.Header`: construction, consensus round trips, header fields,
  block hash, transaction access, merkle-root and witness-commitment checks,
  coinbase access, sizes and weight.
- `Amount` and `Weight`: exact integer conversions, checked amount addition and
  subtraction, BTC conversion and weight-to-vbytes conversion.
- `ScriptBuf`: byte/hex conversion, common script constructors and classifiers,
  script hashes, P2SH and P2WSH wrapping.
- `PublicKey`, `CompressedPublicKey`, `XOnlyPublicKey`: parsing, serialization and
  public-key hashes. Parsing an uncompressed key as `CompressedPublicKey` follows
  upstream behavior: it returns a compressed representation of the same point.
- `Address`, `UncheckedAddress`, `WitnessProgram`: address parsing, explicit
  network checks, script conversion and P2PKH/P2SH/P2WPKH/P2WSH/P2TR construction.
- `bip32.Xpub`, `ChildNumber`, `DerivationPath`: canonical xpub/tpub parsing and
  encoding, metadata and arbitrary public child/path derivation.
- `Txid`, `Wtxid`, `BlockHash`, `TxMerkleNode`, public-key/script hash types,
  `TapNodeHash`, plus `hashes.sha256.Hash`, `hashes.sha256d.Hash` and
  `hashes.hash160.Hash`: parsing, display and raw-byte conversion; untagged hash
  types also provide hashing and zero values.
- `sign_message.MessageSignature` and `signed_msg_hash`: upstream legacy signed
  message hashing, parsing, public-key recovery and P2PKH verification.

Root exports are available alongside `bip32`, `block`, `hashes`, `sign_message`
and `consensus` module groupings. Generated declarations list the exact methods
bound for each type. A listed type does not imply every upstream method is bound.

PSBT, private keys, transaction signing/sighashes, script interpretation, Taproot
spend trees, P2P messages, compact blocks/filters and the rest of the crate are not
bound in this release. There is no browser entry point in this Node package yet.
Parsing and the exposed block checks are not full consensus validation.

## JavaScript adaptations

- `consensus.deserialize(bytes, Transaction | Block | Header)` takes a runtime
  type in place of Rust's generic `deserialize::<T>`. Each of those types also
  has `deserialize` and `serialize` methods for this purpose.
- Byte slices and fixed byte arrays become copied `Uint8Array` values; vectors
  become JavaScript arrays. No Node Buffer conversion is imposed on consumers.
- `u64` values use `bigint`. `Amount.from_sat` checks the full u64 range without
  rounding, truncation or applying an application's monetary limits. Wrapped
  integer fields such as version, lock time, sequence and compact target use
  checked JavaScript numbers in their Rust integer ranges.
- `Result::Err` becomes a thrown Error. `Option::None` becomes `undefined`,
  including checked arithmetic overflow. Unsupported script/address conversions
  retain upstream errors rather than becoming `null`.
- Rust's `Address<NetworkUnchecked>` is represented by `UncheckedAddress`.
  `Address.from_str(text)` returns that type; call `require_network(Network.… )`
  before accessing a checked address, or explicitly choose `assume_checked()`.
  Bitcoin, testnet, testnet4, signet and regtest are supported. BIP32 keys use
  `NetworkKind.Main` / `NetworkKind.Test`, just as upstream does.
- Generic secp256k1 verification contexts are internal. For example,
  `xpub.derive_pub(path)` corresponds to Rust's `xpub.derive_pub(&secp, path)`.
- `Address.p2tr(key, merkleRoot, network)` accepts `undefined` for no merkle root.
  A provided `TapNodeHash` is passed by value and consumed.
- Owned Rust structs are JS class handles, not plain JSON records. `clone()`
  returns independent state. Primitive data and child getters return owned copies;
  editing a child does not update its parent until it is assigned back.

```ts
const outputs = tx.output; // independent TxOut handles
outputs[0].value = Amount.from_sat(200000n);
tx.output = outputs;       // moves these handles into the transaction
```

Constructors/setters accepting arrays of Rust handles (`Transaction.input`,
`Transaction.output`, `Block.txdata`) consume the array's elements, mirroring Rust
ownership. Those elements cannot be reused after assignment; use `clone()` if a
copy is needed. Single-object setters borrow and clone their inputs. Byte arrays
are copied and remain usable.

Use `using` / `Symbol.dispose`, or call `free()` exactly once per handle, for
prompt cleanup. Finalization also releases unreachable handles, but its timing is
not deterministic. Child getters create separately owned handles that need their
own cleanup. Do not combine `using` with manual `free()` or dispose a handle that
was consumed by an array assignment. Batch and caching decisions belong to the
consumer; the previous Dojo-specific performance measurements do not establish
performance for this different interface.

## Application policy

This package does not normalize ypub/zpub prefixes, choose account/chain paths,
derive postmix address sets, compute Electrum protocol identifiers, attach output
addresses, enforce JS-safe-number limits on satoshis, or mimic bitcoinjs-lib's
Taproot filtering and BIP137 payload comparisons. Those decisions belong in the
consuming application, including Samourai Dojo's own wrapper. There is no
`createBitcoinEngine` compatibility layer.

## Building from this workspace

Install rustup and clang with WebAssembly support. The package's
`rust-toolchain.toml` pins Rust 1.100.0 and requests the WASM target, LLVM tools
and rustfmt. Rustup installs these when first running Rust tools in this package.

```sh
pnpm install
pnpm --filter @dojo-tools/rust-bitcoin-wasm check:tools
```

`check:tools` checks Rust, the target, clang's WASM backend and the archiver. It
reads the required wasm-bindgen CLI version from Cargo's resolved dependency
graph and prints the exact `cargo install wasm-bindgen-cli --version … --locked`
command if installation or replacement is needed. Run that command, then:

```sh
pnpm --filter @dojo-tools/rust-bitcoin-wasm verify
```

`verify` builds WASM and bindings once, compiles JS and declarations, then runs
lint, typechecking and tests against that preparation. `prepack` runs `verify`.
Standalone `build`, `test` and `typescript` commands prepare WASM themselves;
`test:run` and `typescript:check` reuse the existing preparation.

The Rust build uses Cargo.lock with `--locked` and discovers the resulting WASM
from Cargo's JSON artifact output, including when `CARGO_TARGET_DIR` or Cargo
configuration changes the target directory. For libsecp256k1, it respects Cargo's
compiler and archiver overrides, otherwise finding `llvm-ar` on PATH or in the
pinned toolchain's `llvm-tools` component. Explicit compiler overrides are checked
by Cargo during compilation. The build appends `-DUSE_FORCE_WIDEMUL_INT64` to
`CFLAGS_wasm32_unknown_unknown`, selecting libsecp256k1's 32-bit-limb arithmetic
to avoid software-emulated 128-bit multiplication in WASM. Existing compiler
flags are preserved, and the setting only applies to the WASM target.
To use a particular LLVM installation:

```sh
export CC_wasm32_unknown_unknown=/path/to/llvm/bin/clang
export AR_wasm32_unknown_unknown=/path/to/llvm/bin/llvm-ar
```

Generated `src/wasm`, Rust `target` and `dist` directories are ignored by Git.
`dist` includes the JS entry point, TypeScript declarations, bindings and WASM.
Core binding tests use upstream vectors and compare against bitcoinjs-lib and bip32;
these are development dependencies only. The published module has no runtime
npm dependencies.

## Packing and publishing

From this workspace, with the build prerequisites installed:

```sh
pnpm --filter @dojo-tools/rust-bitcoin-wasm test:package
cd packages/rust-bitcoin-wasm
pnpm pack
pnpm publish --access public
```

`prepack` builds the WASM and JS, checks types and lint, and runs the compatibility
suite. `test:package` packs the module, installs it in a temporary project with
installation scripts disabled, and exercises imports, parsing and worker loading.
Publishing requires access to the `@dojo-tools` npm scope. Version this package
using the repository's release process before subsequent releases.

## License and source

AGPL-3.0-only. The npm package contains the compiled JS, WASM, declarations,
README, license and package metadata. Rust and TypeScript sources, Cargo.lock,
build scripts and development configuration remain in the
[source repository](https://github.com/Dojo-Open-Source-Project/dojo-tools).
Upstream rust-bitcoin and its dependencies retain their own licenses.
