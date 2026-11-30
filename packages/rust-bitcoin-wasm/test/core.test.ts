import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { BIP32Factory } from "bip32";
import * as bitcoin from "bitcoinjs-lib";
import * as ecc from "tiny-secp256k1";
import { describe, expect, it } from "vitest";
import {
  Address,
  Amount,
  Block,
  BlockHash,
  bip32,
  block,
  ChildNumber,
  CompressedPublicKey,
  consensus,
  DerivationPath,
  Header,
  hashes,
  Network,
  NetworkKind,
  OutPoint,
  PublicKey,
  ScriptBuf,
  sign_message,
  Transaction,
  TxIn,
  Txid,
  TxMerkleNode,
  TxOut,
  Weight,
  Witness,
  WitnessProgram,
  XOnlyPublicKey,
  Xpub,
} from "../src/index.js";
import { GENESIS_BLOCK, GENESIS_HEADER, GENESIS_TX } from "./fixtures.js";

bitcoin.initEccLib(ecc);
const bip = BIP32Factory(ecc);
const secret = Buffer.alloc(32, 1);
function fixturePublicKey(compressed = true) {
  const point = ecc.pointFromScalar(secret, compressed);
  assert.ok(point, "The fixture secret must produce a valid public key");
  return point;
}
const publicBytes = Buffer.from(fixturePublicKey());
const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");
const bytes = (value: string) => Buffer.from(value, "hex");

function transaction(witness: boolean) {
  const tx = new bitcoin.Transaction();
  tx.version = 2;
  tx.locktime = 123;
  tx.addInput(Buffer.alloc(32, 0x12), 7, 0xfffffffd, Buffer.from([0x51]));
  const output = bitcoin.payments.p2wpkh({ pubkey: publicBytes }).output;
  assert.ok(output, "The fixture public key must produce a P2WPKH output");
  tx.addOutput(output, 123456);
  tx.addOutput(Buffer.from([0x6a, 0x01, 0x42]), 0);
  if (witness) tx.setWitness(0, [Buffer.alloc(0), Buffer.from([1, 2, 3])]);
  return tx;
}

describe("consensus transactions", () => {
  it.each([false, true])(
    "round-trips all transaction fields (witness=%s)",
    (hasWitness) => {
      const expected = transaction(hasWitness);
      using tx = consensus.deserialize(expected.toBuffer(), Transaction);
      expect(hex(consensus.serialize(tx))).toBe(expected.toHex());
      expect(tx.version).toBe(expected.version);
      expect(tx.lock_time).toBe(expected.locktime);
      expect(tx.compute_txid().to_string()).toBe(expected.getId());
      expect(hex(tx.compute_wtxid().to_byte_array())).toBe(
        hex(expected.getHash(true)),
      );
      const input = tx.input[0];
      expect(hex(input.previous_output.txid.to_byte_array())).toBe(
        hex(expected.ins[0].hash),
      );
      expect(input.previous_output.vout).toBe(7);
      expect(input.sequence).toBe(0xfffffffd);
      expect(hex(input.script_sig.as_bytes())).toBe("51");
      expect(input.witness.to_vec().map(hex)).toEqual(
        expected.ins[0].witness.map(hex),
      );
      expect(input.witness.nth(100)).toBeUndefined();
      expect(tx.output.map((output) => output.value.to_sat())).toEqual([
        123456n,
        0n,
      ]);
      expect(
        tx.output.map((output) => hex(output.script_pubkey.as_bytes())),
      ).toEqual(expected.outs.map((output) => hex(output.script)));
      expect(tx.vsize()).toBe(expected.virtualSize());
      expect(tx.weight().to_wu()).toBe(BigInt(expected.weight()));
      expect(tx.total_size()).toBe(expected.byteLength());
      expect(tx.is_coinbase()).toBe(false);
      expect(tx.is_explicitly_rbf()).toBe(true);
    },
  );

  it("keeps the entire u64 amount range without JS precision loss", () => {
    // One input with a one-byte scriptSig: first output's value starts at 48.
    for (const amount of [2n ** 53n, 2n ** 64n - 1n]) {
      const raw = transaction(false).toBuffer();
      raw.writeBigUInt64LE(amount, 48);
      using tx = Transaction.deserialize(raw);
      expect(tx.output[0].value.to_sat()).toBe(amount);
      expect(hex(tx.serialize())).toBe(hex(raw));
    }
  });

  it("supports construction, mutation and hashes computed from current Rust state", () => {
    const input = new TxIn(
      OutPoint.null(),
      new ScriptBuf(),
      0xffffffff,
      new Witness(),
    );
    const output = new TxOut(Amount.from_sat(1n), ScriptBuf.from_hex("51"));
    using tx = new Transaction(2, 0, [input], [output]);
    expect(tx.is_coinbase()).toBe(true);
    const originalId = tx.compute_txid().to_string();
    const outputs = tx.output;
    outputs[0].value = Amount.from_sat(2n);
    // Nested getters are owned clones, not borrowed Rust references.
    expect(tx.output[0].value.to_sat()).toBe(1n);
    tx.output = outputs;
    expect(tx.output[0].value.to_sat()).toBe(2n);
    expect(tx.compute_txid().to_string()).not.toBe(originalId);
    tx.version = 1;
    tx.lock_time = 123;
    using roundtrip = Transaction.deserialize(tx.serialize());
    expect(roundtrip.version).toBe(1);
    expect(roundtrip.lock_time).toBe(123);
  });

  it("rejects truncated and trailing consensus bytes", () => {
    const raw = transaction(true).toBuffer();
    for (const value of [
      Buffer.alloc(0),
      raw.subarray(0, -1),
      Buffer.concat([raw, Buffer.from([0])]),
    ]) {
      expect(() => Transaction.deserialize(value)).toThrow();
    }
    expect(() => Block.deserialize(raw)).toThrow();
    expect(() =>
      Header.deserialize(bytes(GENESIS_HEADER).subarray(0, -1)),
    ).toThrow();
  });

  it("does not alias caller bytes, parent state or other Rust clones", () => {
    const raw = transaction(true).toBuffer();
    const tx = Transaction.deserialize(raw);
    const expected = tx.compute_txid().to_string();
    raw.fill(0);
    using copy = tx.clone();
    copy.version = 99;
    expect(tx.compute_txid().to_string()).toBe(expected);
    const input = tx.input[0];
    tx.free(); // Cloned children survive their parent, including explicit free.
    expect(hex(input.script_sig.as_bytes())).toBe("51");
    const scriptBytes = input.script_sig.as_bytes();
    scriptBytes.fill(0);
    expect(hex(input.script_sig.as_bytes())).toBe("51");
  });

  it("validates number ranges instead of silently wrapping WASM integers", () => {
    for (const value of [-1, 0.5, NaN, Infinity, 2 ** 32]) {
      expect(() => ChildNumber.from_normal_idx(value)).toThrow();
      expect(() => new OutPoint(Txid.all_zeros(), value)).toThrow();
    }
    using tx = Transaction.deserialize(bytes(GENESIS_TX));
    expect(() => {
      tx.version = 2 ** 31;
    }).toThrow();
    expect(() => {
      tx.lock_time = -1;
    }).toThrow();
    expect(tx.lock_time).toBe(0);
  });
});

describe("blocks and headers", () => {
  it("parses the genesis block without attaching a network or filtering outputs", () => {
    using parsed = Block.deserialize(bytes(GENESIS_BLOCK));
    expect(parsed.block_hash().to_string()).toBe(
      "000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f",
    );
    expect(parsed.header.time).toBe(1231006505);
    expect(parsed.header.prev_blockhash.to_string()).toBe("00".repeat(32));
    expect(parsed.txdata[0].compute_txid().to_string()).toBe(
      "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b",
    );
    expect(parsed.txdata[0].output[0].value.to_sat()).toBe(5000000000n);
    expect(parsed.txdata[0].output[0].script_pubkey.is_p2pk()).toBe(true);
    expect(parsed.coinbase()?.is_coinbase()).toBe(true);
    expect(parsed.check_merkle_root()).toBe(true);
    expect(parsed.check_witness_commitment()).toBe(true);
    expect(parsed.compute_merkle_root()?.to_string()).toBe(
      parsed.header.merkle_root.to_string(),
    );
    expect(hex(parsed.serialize())).toBe(GENESIS_BLOCK);
    expect(hex(parsed.header.serialize())).toBe(GENESIS_HEADER);
    expect(parsed.header.difficulty_float()).toBe(1);
  });

  it("constructs blocks, updates cloned headers and checks merkle roots explicitly", () => {
    const header = new Header(
      4,
      BlockHash.all_zeros(),
      TxMerkleNode.all_zeros(),
      1710000000,
      0x1d00ffff,
      42,
    );
    using parsed = new Block(header, [
      Transaction.deserialize(bytes(GENESIS_TX)),
    ]);
    expect(parsed.check_merkle_root()).toBe(false);
    const changed = parsed.header;
    using merkleRoot = parsed.compute_merkle_root();
    assert.ok(merkleRoot, "The nonempty fixture block must have a merkle root");
    changed.merkle_root = merkleRoot;
    changed.nonce = 43;
    parsed.header = changed;
    expect(parsed.check_merkle_root()).toBe(true);
    expect(Block.deserialize(parsed.serialize()).header.nonce).toBe(43);
  });
});

describe("amounts and hashes", () => {
  it("preserves upstream Amount checked arithmetic and exact satoshis", () => {
    using maximum = Amount.from_sat(2n ** 64n - 1n);
    using one = Amount.from_sat(1n);
    expect(maximum.to_sat()).toBe(2n ** 64n - 1n);
    expect(maximum.checked_add(one)).toBeUndefined();
    expect(one.checked_sub(maximum)).toBeUndefined();
    expect(Amount.from_btc(1.5).to_sat()).toBe(150000000n);
    expect(one.checked_add(one)?.to_sat()).toBe(2n);
    for (const value of [-1n, 2n ** 64n, 1, 1.1]) {
      // Deliberately exercise untyped JS callers too.
      expect(() => Amount.from_sat(value as bigint)).toThrow();
    }
    expect(Weight.from_wu(5n).to_vbytes_ceil()).toBe(2n);
    expect(Weight.from_wu(5n).to_vbytes_floor()).toBe(1n);
  });

  it("preserves upstream hash display and internal byte order", () => {
    const data = Buffer.from("abc");
    expect(hashes.sha256.Hash.hash(data).to_string()).toBe(
      createHash("sha256").update(data).digest("hex"),
    );
    const display = `01${"00".repeat(31)}`;
    using txid = Txid.from_str(display);
    expect(hex(txid.to_byte_array())).toBe(`${"00".repeat(31)}01`);
    expect(Txid.from_slice(txid.to_byte_array()).to_string()).toBe(display);
    expect(() => Txid.from_slice(Buffer.alloc(31))).toThrow();
    expect(() => Txid.from_str("bad")).toThrow();
    expect(sign_message.signed_msg_hash("test").to_string()).toBe(
      "a6f87fe6d58a032c320ff8d1541656f0282c2c7bfcc69d61af4c8e8ed528e49c",
    );
  });
});

describe("scripts, addresses and keys", () => {
  it.each([
    [Network.Bitcoin, bitcoin.networks.bitcoin],
    [Network.Testnet, bitcoin.networks.testnet],
    [Network.Testnet4, bitcoin.networks.testnet],
    [Network.Signet, bitcoin.networks.testnet],
    [Network.Regtest, bitcoin.networks.regtest],
  ] as const)(
    "encodes addresses with explicit network %s",
    (network, expectedNetwork) => {
      using key = PublicKey.from_slice(publicBytes);
      using compressed = CompressedPublicKey.from_slice(publicBytes);
      using xonly = XOnlyPublicKey.from_slice(publicBytes.subarray(1));
      const witness = bitcoin.payments.p2wpkh({
        pubkey: publicBytes,
        network: expectedNetwork,
      });
      expect(Address.p2pkh(key, network).to_string()).toBe(
        bitcoin.payments.p2pkh({
          pubkey: publicBytes,
          network: expectedNetwork,
        }).address,
      );
      expect(Address.p2wpkh(compressed, network).to_string()).toBe(
        witness.address,
      );
      expect(Address.p2shwpkh(compressed, network).to_string()).toBe(
        bitcoin.payments.p2sh({ redeem: witness, network: expectedNetwork })
          .address,
      );
      expect(Address.p2tr(xonly, undefined, network).to_string()).toBe(
        bitcoin.payments.p2tr({
          internalPubkey: publicBytes.subarray(1),
          network: expectedNetwork,
        }).address,
      );
    },
  );

  it("keeps parsed addresses unchecked until explicit network validation", () => {
    const encoded = Address.p2wpkh(
      CompressedPublicKey.from_slice(publicBytes),
      Network.Regtest,
    ).to_string();
    using unchecked = Address.from_str(encoded);
    expect(unchecked.is_valid_for_network(Network.Regtest)).toBe(true);
    expect(unchecked.is_valid_for_network(Network.Testnet)).toBe(false);
    expect(() => unchecked.require_network(Network.Testnet)).toThrow();
    using checked = unchecked.require_network(Network.Regtest);
    expect(checked.address_type()).toBe("p2wpkh");
    expect(checked.matches_script_pubkey(checked.script_pubkey())).toBe(true);
    expect(checked.to_qr_uri().toLowerCase()).toBe(`bitcoin:${encoded}`);
  });

  it("uses upstream witness policy rather than bitcoinjs Taproot curve-point filtering", () => {
    using script = ScriptBuf.from_hex(`5120${"ff".repeat(32)}`);
    using address = Address.from_script(script, Network.Bitcoin);
    expect(address.address_type()).toBe("p2tr");
    expect(
      hex(
        Address.from_str(address.to_string())
          .require_network(Network.Bitcoin)
          .script_pubkey()
          .as_bytes(),
      ),
    ).toBe(script.to_hex_string());
    using future = new WitnessProgram(2, Buffer.from([1, 2]));
    using futureAddress = Address.from_witness_program(future, Network.Regtest);
    expect(futureAddress.address_type()).toBeUndefined();
    using program = futureAddress.witness_program();
    assert.ok(
      program,
      "The fixture witness address must have a witness program",
    );
    expect(program.version()).toBe(2);
    expect(hex(program.program())).toBe("0102");
    expect(() =>
      Address.from_script(ScriptBuf.from_hex("6a"), Network.Bitcoin),
    ).toThrow();
  });

  it("supports script construction and uncompressed legacy public keys", () => {
    using key = PublicKey.from_slice(fixturePublicKey(false));
    expect(key.compressed).toBe(false);
    expect(Address.p2pkh(key, Network.Bitcoin).to_string()).toBe(
      bitcoin.payments.p2pkh({ pubkey: Buffer.from(key.to_bytes()) }).address,
    );
    expect(
      CompressedPublicKey.from_slice(key.to_bytes()).to_bytes(),
    ).toHaveLength(33);
    expect(() => key.wpubkey_hash()).toThrow();
    const p2pkh = ScriptBuf.new_p2pkh(key.pubkey_hash());
    expect(p2pkh.is_p2pkh()).toBe(true);
    expect(p2pkh.to_p2sh().is_p2sh()).toBe(true);
    expect(p2pkh.to_p2wsh().is_p2wsh()).toBe(true);
    expect(ScriptBuf.from_hex("6a").is_op_return()).toBe(true);
  });
});

describe("BIP32 public derivation", () => {
  it.each([bitcoin.networks.bitcoin, bitcoin.networks.testnet])(
    "matches public derivation without chain or account conventions",
    (network) => {
      const expected = bip
        .fromSeed(Buffer.alloc(32, 7), network)
        .derivePath("m/84'/1'/2147483646'")
        .neutered();
      using node = Xpub.from_str(expected.toBase58());
      expect(node.depth).toBe(expected.depth);
      expect(node.child_number.to_u32()).toBe(expected.index);
      expect(node.network).toBe(
        network === bitcoin.networks.bitcoin
          ? NetworkKind.Main
          : NetworkKind.Test,
      );
      expect(hex(node.parent_fingerprint)).toBe(
        expected.parentFingerprint.toString(16).padStart(8, "0"),
      );
      expect(hex(node.chain_code)).toBe(hex(expected.chainCode));
      expect(hex(node.fingerprint())).toBe(hex(expected.fingerprint));
      expect(Xpub.decode(node.encode()).to_string()).toBe(expected.toBase58());
      using derived = node.derive_pub(DerivationPath.from_str("m/17/1024"));
      expect(derived.to_string()).toBe(
        expected.derive(17).derive(1024).toBase58(),
      );
      expect(hex(derived.to_pub().to_bytes())).toBe(
        hex(expected.derive(17).derive(1024).publicKey),
      );
      expect(node.ckd_pub(ChildNumber.from_normal_idx(17)).to_string()).toBe(
        expected.derive(17).toBase58(),
      );
      expect(() => node.derive_pub(DerivationPath.from_str("m/0'"))).toThrow();
    },
  );

  it("rejects noncanonical versions rather than normalizing wallet-specific prefixes", () => {
    using node = Xpub.from_str(bip.fromSeed(secret).neutered().toBase58());
    const encoded = Buffer.from(node.encode());
    encoded.writeUInt32BE(0x049d7cb2, 0); // ypub: not an upstream Xpub version.
    expect(() => Xpub.decode(encoded)).toThrow();
    expect(() => Xpub.from_str(bip.fromSeed(secret).toBase58())).toThrow();
    expect(ChildNumber.from_hardened_idx(1).to_string()).toBe("1'");
    expect(ChildNumber.from_normal_idx(17).increment().to_u32()).toBe(18);
    expect(() => ChildNumber.from_normal_idx(2 ** 31)).toThrow();
    expect(
      DerivationPath.from_str("m/0")
        .child(ChildNumber.from_normal_idx(17))
        .to_string(),
    ).toBe("0/17");
  });
});

describe("upstream message signatures and module paths", () => {
  it("delegates recovery and P2PKH verification to rust-bitcoin", () => {
    const signature =
      "IAM2qX24tYx/bdBTIgVLhD8QEAjrPlJpmjB4nZHdRYGIBa4DmVulAcwjPnWe6Q5iEwXH6F0pUCJP/ZeHPWS1h1o=";
    using parsed = sign_message.MessageSignature.from_base64(signature);
    using expected = PublicKey.from_slice(
      Buffer.from("A1FTfMEntPpAty3qkEo0q2Dc1FEycI10a3jmwEFy+Qr6", "base64"),
    );
    const hash = sign_message.signed_msg_hash(
      "rust-bitcoin MessageSignature test",
    );
    expect(hex(parsed.recover_pubkey(hash).to_bytes())).toBe(
      hex(expected.to_bytes()),
    );
    expect(parsed.to_base64()).toBe(signature);
    expect(
      parsed.is_signed_by_address(
        Address.p2pkh(expected, Network.Bitcoin),
        hash,
      ),
    ).toBe(true);
    expect(
      parsed.is_signed_by_address(
        Address.p2pkh(expected, Network.Bitcoin),
        sign_message.signed_msg_hash("wrong"),
      ),
    ).toBe(false);
    expect(() =>
      parsed.is_signed_by_address(
        Address.p2wpkh(
          CompressedPublicKey.from_slice(expected.to_bytes()),
          Network.Bitcoin,
        ),
        hash,
      ),
    ).toThrow();
    expect(() =>
      sign_message.MessageSignature.from_base64("invalid"),
    ).toThrow();
  });

  it("exposes upstream module groupings alongside root type exports", () => {
    expect(bip32.Xpub).toBe(Xpub);
    expect(block.Header).toBe(Header);
    expect(block.Block).toBe(Block);
    expect(bip32.DerivationPath).toBe(DerivationPath);
  });
});
