use crate::{err, Address, PubkeyHash, Sha256dHash, WPubkeyHash};
use bitcoin::secp256k1::Secp256k1;
use std::str::FromStr;
use wasm_bindgen::prelude::*;
#[wasm_bindgen]
#[derive(Clone)]
pub struct PublicKey(pub(crate) bitcoin::PublicKey);
#[wasm_bindgen]
impl PublicKey {
    pub fn from_slice(bytes: &[u8]) -> Result<PublicKey, JsError> {
        bitcoin::PublicKey::from_slice(bytes).map(Self).map_err(err)
    }
    pub fn from_str(value: &str) -> Result<PublicKey, JsError> {
        bitcoin::PublicKey::from_str(value).map(Self).map_err(err)
    }
    pub fn to_bytes(&self) -> Vec<u8> {
        self.0.to_bytes()
    }
    pub fn to_string(&self) -> String {
        self.0.to_string()
    }
    #[wasm_bindgen(getter)]
    pub fn compressed(&self) -> bool {
        self.0.compressed
    }
    pub fn pubkey_hash(&self) -> PubkeyHash {
        PubkeyHash(self.0.pubkey_hash())
    }
    pub fn wpubkey_hash(&self) -> Result<WPubkeyHash, JsError> {
        self.0.wpubkey_hash().map(WPubkeyHash).map_err(err)
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct CompressedPublicKey(pub(crate) bitcoin::CompressedPublicKey);
#[wasm_bindgen]
impl CompressedPublicKey {
    pub fn from_slice(bytes: &[u8]) -> Result<CompressedPublicKey, JsError> {
        bitcoin::CompressedPublicKey::from_slice(bytes)
            .map(Self)
            .map_err(err)
    }
    pub fn from_str(value: &str) -> Result<CompressedPublicKey, JsError> {
        bitcoin::CompressedPublicKey::from_str(value)
            .map(Self)
            .map_err(err)
    }
    pub fn to_bytes(&self) -> Vec<u8> {
        self.0.to_bytes().to_vec()
    }
    pub fn to_string(&self) -> String {
        self.0.to_string()
    }
    pub fn pubkey_hash(&self) -> PubkeyHash {
        PubkeyHash(self.0.pubkey_hash())
    }
    pub fn wpubkey_hash(&self) -> WPubkeyHash {
        WPubkeyHash(self.0.wpubkey_hash())
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct XOnlyPublicKey(pub(crate) bitcoin::XOnlyPublicKey);
#[wasm_bindgen]
impl XOnlyPublicKey {
    pub fn from_slice(bytes: &[u8]) -> Result<XOnlyPublicKey, JsError> {
        bitcoin::XOnlyPublicKey::from_slice(bytes)
            .map(Self)
            .map_err(err)
    }
    pub fn from_str(value: &str) -> Result<XOnlyPublicKey, JsError> {
        bitcoin::XOnlyPublicKey::from_str(value)
            .map(Self)
            .map_err(err)
    }
    pub fn serialize(&self) -> Vec<u8> {
        self.0.serialize().to_vec()
    }
    pub fn to_string(&self) -> String {
        self.0.to_string()
    }
}
#[wasm_bindgen]
pub struct MessageSignature(bitcoin::sign_message::MessageSignature);
#[wasm_bindgen]
impl MessageSignature {
    pub fn from_slice(bytes: &[u8]) -> Result<MessageSignature, JsError> {
        bitcoin::sign_message::MessageSignature::from_slice(bytes)
            .map(Self)
            .map_err(err)
    }
    pub fn from_base64(value: &str) -> Result<MessageSignature, JsError> {
        bitcoin::sign_message::MessageSignature::from_base64(value)
            .map(Self)
            .map_err(err)
    }
    pub fn serialize(&self) -> Vec<u8> {
        self.0.serialize().to_vec()
    }
    pub fn to_base64(&self) -> String {
        self.0.to_base64()
    }
    #[wasm_bindgen(getter)]
    pub fn compressed(&self) -> bool {
        self.0.compressed
    }
    pub fn recover_pubkey(&self, hash: &Sha256dHash) -> Result<PublicKey, JsError> {
        self.0
            .recover_pubkey(&Secp256k1::verification_only(), hash.0)
            .map(PublicKey)
            .map_err(err)
    }
    pub fn is_signed_by_address(
        &self,
        address: &Address,
        hash: &Sha256dHash,
    ) -> Result<bool, JsError> {
        self.0
            .is_signed_by_address(&Secp256k1::verification_only(), &address.0, hash.0)
            .map_err(err)
    }
}

clone_binding!(PublicKey);

clone_binding!(CompressedPublicKey);

clone_binding!(XOnlyPublicKey);

clone_binding!(MessageSignature);
