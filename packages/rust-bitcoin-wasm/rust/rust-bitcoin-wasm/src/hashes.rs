use crate::err;
use bitcoin::hashes::Hash;
use std::str::FromStr;
use wasm_bindgen::prelude::*;

macro_rules! hash_type {
    ($name:ident, $inner:ty) => {
        #[wasm_bindgen]
        #[derive(Clone)]
        pub struct $name(pub(crate) $inner);
        clone_binding!($name);
        #[wasm_bindgen]
        impl $name {
            pub fn from_str(value: &str) -> Result<$name, JsError> {
                <$inner>::from_str(value).map(Self).map_err(err)
            }
            pub fn from_slice(bytes: &[u8]) -> Result<$name, JsError> {
                <$inner>::from_slice(bytes).map(Self).map_err(err)
            }
            pub fn hash(bytes: &[u8]) -> $name {
                Self(<$inner>::hash(bytes))
            }
            pub fn all_zeros() -> $name {
                Self(<$inner>::all_zeros())
            }
            pub fn to_string(&self) -> String {
                self.0.to_string()
            }
            pub fn to_byte_array(&self) -> Vec<u8> {
                self.0.to_byte_array().to_vec()
            }
        }
    };
}
hash_type!(Txid, bitcoin::Txid);
hash_type!(Wtxid, bitcoin::Wtxid);
hash_type!(BlockHash, bitcoin::BlockHash);
hash_type!(TxMerkleNode, bitcoin::TxMerkleNode);
hash_type!(PubkeyHash, bitcoin::PubkeyHash);
hash_type!(WPubkeyHash, bitcoin::WPubkeyHash);
hash_type!(ScriptHash, bitcoin::ScriptHash);
hash_type!(WScriptHash, bitcoin::WScriptHash);
hash_type!(Sha256Hash, bitcoin::hashes::sha256::Hash);
hash_type!(Sha256dHash, bitcoin::hashes::sha256d::Hash);
hash_type!(Hash160, bitcoin::hashes::hash160::Hash);

#[wasm_bindgen]
#[derive(Clone)]
pub struct TapNodeHash(pub(crate) bitcoin::taproot::TapNodeHash);
#[wasm_bindgen]
impl TapNodeHash {
    pub fn from_str(value: &str) -> Result<TapNodeHash, JsError> {
        bitcoin::taproot::TapNodeHash::from_str(value)
            .map(Self)
            .map_err(err)
    }
    pub fn from_slice(bytes: &[u8]) -> Result<TapNodeHash, JsError> {
        bitcoin::taproot::TapNodeHash::from_slice(bytes)
            .map(Self)
            .map_err(err)
    }
    pub fn to_string(&self) -> String {
        self.0.to_string()
    }
    pub fn to_byte_array(&self) -> Vec<u8> {
        self.0.to_byte_array().to_vec()
    }
}

clone_binding!(TapNodeHash);
