use crate::{err, BlockHash, Transaction, TxMerkleNode, Weight};
use bitcoin::consensus::{deserialize, serialize};
use wasm_bindgen::prelude::*;
#[wasm_bindgen]
#[derive(Clone)]
pub struct Header(pub(crate) bitcoin::block::Header);
#[wasm_bindgen]
impl Header {
    #[wasm_bindgen(constructor)]
    pub fn new(
        version: f64,
        prev_blockhash: &BlockHash,
        merkle_root: &TxMerkleNode,
        time: f64,
        bits: f64,
        nonce: f64,
    ) -> Result<Header, JsError> {
        Ok(Self(bitcoin::block::Header {
            version: bitcoin::block::Version::from_consensus(crate::i32_arg(version)?),
            prev_blockhash: prev_blockhash.0,
            merkle_root: merkle_root.0,
            time: crate::u32_arg(time)?,
            bits: bitcoin::CompactTarget::from_consensus(crate::u32_arg(bits)?),
            nonce: crate::u32_arg(nonce)?,
        }))
    }
    pub fn deserialize(bytes: &[u8]) -> Result<Header, JsError> {
        deserialize(bytes).map(Self).map_err(err)
    }
    pub fn serialize(&self) -> Vec<u8> {
        serialize(&self.0)
    }
    pub fn block_hash(&self) -> BlockHash {
        BlockHash(self.0.block_hash())
    }
    pub fn difficulty_float(&self) -> f64 {
        self.0.difficulty_float()
    }
    #[wasm_bindgen(getter)]
    pub fn version(&self) -> i32 {
        self.0.version.to_consensus()
    }
    #[wasm_bindgen(getter)]
    pub fn prev_blockhash(&self) -> BlockHash {
        BlockHash(self.0.prev_blockhash)
    }
    #[wasm_bindgen(getter)]
    pub fn merkle_root(&self) -> TxMerkleNode {
        TxMerkleNode(self.0.merkle_root)
    }
    #[wasm_bindgen(getter)]
    pub fn time(&self) -> u32 {
        self.0.time
    }
    #[wasm_bindgen(getter)]
    pub fn bits(&self) -> u32 {
        self.0.bits.to_consensus()
    }
    #[wasm_bindgen(getter)]
    pub fn nonce(&self) -> u32 {
        self.0.nonce
    }
    #[wasm_bindgen(setter)]
    pub fn set_version(&mut self, value: f64) -> Result<(), JsError> {
        self.0.version = bitcoin::block::Version::from_consensus(crate::i32_arg(value)?);
        Ok(())
    }
    #[wasm_bindgen(setter)]
    pub fn set_prev_blockhash(&mut self, value: &BlockHash) {
        self.0.prev_blockhash = value.0;
    }
    #[wasm_bindgen(setter)]
    pub fn set_merkle_root(&mut self, value: &TxMerkleNode) {
        self.0.merkle_root = value.0;
    }
    #[wasm_bindgen(setter)]
    pub fn set_time(&mut self, value: f64) -> Result<(), JsError> {
        self.0.time = crate::u32_arg(value)?;
        Ok(())
    }
    #[wasm_bindgen(setter)]
    pub fn set_bits(&mut self, value: f64) -> Result<(), JsError> {
        self.0.bits = bitcoin::CompactTarget::from_consensus(crate::u32_arg(value)?);
        Ok(())
    }
    #[wasm_bindgen(setter)]
    pub fn set_nonce(&mut self, value: f64) -> Result<(), JsError> {
        self.0.nonce = crate::u32_arg(value)?;
        Ok(())
    }
}
#[wasm_bindgen]
pub struct Block(bitcoin::Block);
#[wasm_bindgen]
impl Block {
    #[wasm_bindgen(constructor)]
    pub fn new(header: &Header, txdata: Vec<Transaction>) -> Block {
        Self(bitcoin::Block {
            header: header.0,
            txdata: txdata.into_iter().map(|tx| tx.0).collect(),
        })
    }
    pub fn deserialize(bytes: &[u8]) -> Result<Block, JsError> {
        deserialize(bytes).map(Self).map_err(err)
    }
    pub fn serialize(&self) -> Vec<u8> {
        serialize(&self.0)
    }
    pub fn block_hash(&self) -> BlockHash {
        BlockHash(self.0.block_hash())
    }
    pub fn check_merkle_root(&self) -> bool {
        self.0.check_merkle_root()
    }
    pub fn check_witness_commitment(&self) -> bool {
        self.0.check_witness_commitment()
    }
    pub fn compute_merkle_root(&self) -> Option<TxMerkleNode> {
        self.0.compute_merkle_root().map(TxMerkleNode)
    }
    pub fn weight(&self) -> Weight {
        Weight(self.0.weight())
    }
    pub fn total_size(&self) -> usize {
        self.0.total_size()
    }
    pub fn coinbase(&self) -> Option<Transaction> {
        self.0.coinbase().cloned().map(Transaction)
    }
    #[wasm_bindgen(getter)]
    pub fn header(&self) -> Header {
        Header(self.0.header)
    }
    #[wasm_bindgen(setter)]
    pub fn set_header(&mut self, value: &Header) {
        self.0.header = value.0;
    }
    #[wasm_bindgen(getter)]
    pub fn txdata(&self) -> Vec<Transaction> {
        self.0.txdata.iter().cloned().map(Transaction).collect()
    }
    #[wasm_bindgen(setter)]
    pub fn set_txdata(&mut self, txdata: Vec<Transaction>) {
        self.0.txdata = txdata.into_iter().map(|tx| tx.0).collect();
    }
}

clone_binding!(Header);

clone_binding!(Block);
