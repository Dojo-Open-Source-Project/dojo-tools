/** Node loader for the upstream-shaped rust-bitcoin WASM bindings. */
import { readFileSync } from "node:fs";
import {
  Block,
  ChildNumber,
  DerivationPath,
  Hash160,
  Header,
  initSync,
  MessageSignature,
  Sha256dHash,
  Sha256Hash,
  signed_msg_hash,
  Xpub,
} from "./wasm/rust_bitcoin_wasm.js";

initSync({
  module: readFileSync(
    new URL("./wasm/rust_bitcoin_wasm_bg.wasm", import.meta.url),
  ),
});

export {
  Address,
  Amount,
  Block,
  BlockHash,
  ChildNumber,
  CompressedPublicKey,
  DerivationPath,
  Hash160,
  Header,
  MessageSignature,
  Network,
  NetworkKind,
  OutPoint,
  PubkeyHash,
  PublicKey,
  ScriptBuf,
  ScriptHash,
  Sha256dHash,
  Sha256Hash,
  TapNodeHash,
  Transaction,
  TxIn,
  Txid,
  TxMerkleNode,
  TxOut,
  UncheckedAddress,
  Weight,
  Witness,
  WitnessProgram,
  WPubkeyHash,
  WScriptHash,
  Wtxid,
  XOnlyPublicKey,
  Xpub,
} from "./wasm/rust_bitcoin_wasm.js";

/** Rust module paths are available alongside the crate's root re-exports. */
export const bip32 = Object.freeze({ ChildNumber, DerivationPath, Xpub });
export const block = Object.freeze({ Block, Header });
export const hashes = Object.freeze({
  sha256: Object.freeze({ Hash: Sha256Hash }),
  sha256d: Object.freeze({ Hash: Sha256dHash }),
  hash160: Object.freeze({ Hash: Hash160 }),
});
export const sign_message = Object.freeze({
  MessageSignature,
  signed_msg_hash,
});

/** The runtime type replaces Rust's deserialize::<T> generic parameter. */
function deserialize<T>(
  bytes: Uint8Array,
  type: { deserialize(bytes: Uint8Array): T },
): T {
  return type.deserialize(bytes);
}
function serialize(value: { serialize(): Uint8Array }): Uint8Array {
  return value.serialize();
}
export const consensus = Object.freeze({ deserialize, serialize });
