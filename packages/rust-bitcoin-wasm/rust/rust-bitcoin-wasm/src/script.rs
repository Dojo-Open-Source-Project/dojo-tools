use crate::{err, PubkeyHash, PublicKey, ScriptHash, WPubkeyHash, WScriptHash};
use wasm_bindgen::prelude::*;
#[wasm_bindgen]
#[derive(Clone)]
pub struct ScriptBuf(pub(crate) bitcoin::ScriptBuf);
#[wasm_bindgen]
impl ScriptBuf {
    #[wasm_bindgen(constructor)]
    pub fn new() -> ScriptBuf {
        Self(bitcoin::ScriptBuf::new())
    }
    pub fn from_bytes(bytes: Vec<u8>) -> ScriptBuf {
        Self(bitcoin::ScriptBuf::from_bytes(bytes))
    }
    pub fn from_hex(hex: &str) -> Result<ScriptBuf, JsError> {
        bitcoin::ScriptBuf::from_hex(hex).map(Self).map_err(err)
    }
    pub fn as_bytes(&self) -> Vec<u8> {
        self.0.as_bytes().to_vec()
    }
    pub fn to_hex_string(&self) -> String {
        self.0.to_hex_string()
    }
    pub fn len(&self) -> usize {
        self.0.len()
    }
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
    pub fn new_p2pk(key: &PublicKey) -> ScriptBuf {
        Self(bitcoin::ScriptBuf::new_p2pk(&key.0))
    }
    pub fn new_p2pkh(hash: &PubkeyHash) -> ScriptBuf {
        Self(bitcoin::ScriptBuf::new_p2pkh(&hash.0))
    }
    pub fn new_p2sh(hash: &ScriptHash) -> ScriptBuf {
        Self(bitcoin::ScriptBuf::new_p2sh(&hash.0))
    }
    pub fn new_p2wpkh(hash: &WPubkeyHash) -> ScriptBuf {
        Self(bitcoin::ScriptBuf::new_p2wpkh(&hash.0))
    }
    pub fn new_p2wsh(hash: &WScriptHash) -> ScriptBuf {
        Self(bitcoin::ScriptBuf::new_p2wsh(&hash.0))
    }
    pub fn script_hash(&self) -> ScriptHash {
        ScriptHash(self.0.script_hash())
    }
    pub fn wscript_hash(&self) -> WScriptHash {
        WScriptHash(self.0.wscript_hash())
    }
    pub fn to_p2sh(&self) -> ScriptBuf {
        Self(self.0.to_p2sh())
    }
    pub fn to_p2wsh(&self) -> ScriptBuf {
        Self(self.0.to_p2wsh())
    }
    pub fn is_p2pk(&self) -> bool {
        self.0.is_p2pk()
    }
    pub fn is_p2pkh(&self) -> bool {
        self.0.is_p2pkh()
    }
    pub fn is_p2sh(&self) -> bool {
        self.0.is_p2sh()
    }
    pub fn is_p2wpkh(&self) -> bool {
        self.0.is_p2wpkh()
    }
    pub fn is_p2wsh(&self) -> bool {
        self.0.is_p2wsh()
    }
    pub fn is_p2tr(&self) -> bool {
        self.0.is_p2tr()
    }
    pub fn is_witness_program(&self) -> bool {
        self.0.is_witness_program()
    }
    pub fn is_op_return(&self) -> bool {
        self.0.is_op_return()
    }
    pub fn is_push_only(&self) -> bool {
        self.0.is_push_only()
    }
    pub fn is_multisig(&self) -> bool {
        self.0.is_multisig()
    }
}

clone_binding!(ScriptBuf);
