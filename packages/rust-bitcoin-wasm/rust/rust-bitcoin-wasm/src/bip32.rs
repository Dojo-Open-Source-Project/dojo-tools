use crate::{err, CompressedPublicKey, NetworkKind, XOnlyPublicKey};
use bitcoin::secp256k1::Secp256k1;
use std::str::FromStr;
use wasm_bindgen::prelude::*;
#[wasm_bindgen]
#[derive(Clone)]
pub struct ChildNumber(pub(crate) bitcoin::bip32::ChildNumber);
#[wasm_bindgen]
impl ChildNumber {
    pub fn from_normal_idx(index: f64) -> Result<ChildNumber, JsError> {
        bitcoin::bip32::ChildNumber::from_normal_idx(crate::u32_arg(index)?)
            .map(Self)
            .map_err(err)
    }
    pub fn from_hardened_idx(index: f64) -> Result<ChildNumber, JsError> {
        bitcoin::bip32::ChildNumber::from_hardened_idx(crate::u32_arg(index)?)
            .map(Self)
            .map_err(err)
    }
    pub fn from_str(value: &str) -> Result<ChildNumber, JsError> {
        bitcoin::bip32::ChildNumber::from_str(value)
            .map(Self)
            .map_err(err)
    }
    pub fn is_normal(&self) -> bool {
        self.0.is_normal()
    }
    pub fn is_hardened(&self) -> bool {
        self.0.is_hardened()
    }
    pub fn increment(&self) -> Result<ChildNumber, JsError> {
        self.0.increment().map(Self).map_err(err)
    }
    pub fn to_string(&self) -> String {
        self.0.to_string()
    }
    pub fn to_u32(&self) -> u32 {
        self.0.into()
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct DerivationPath(pub(crate) bitcoin::bip32::DerivationPath);
#[wasm_bindgen]
impl DerivationPath {
    pub fn from_str(value: &str) -> Result<DerivationPath, JsError> {
        bitcoin::bip32::DerivationPath::from_str(value)
            .map(Self)
            .map_err(err)
    }
    pub fn to_string(&self) -> String {
        self.0.to_string()
    }
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
    pub fn len(&self) -> usize {
        self.0.len()
    }
    pub fn child(&self, child: &ChildNumber) -> DerivationPath {
        Self(self.0.child(child.0))
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct Xpub(pub(crate) bitcoin::bip32::Xpub);
#[wasm_bindgen]
impl Xpub {
    pub fn from_str(value: &str) -> Result<Xpub, JsError> {
        bitcoin::bip32::Xpub::from_str(value).map(Self).map_err(err)
    }
    pub fn decode(bytes: &[u8]) -> Result<Xpub, JsError> {
        bitcoin::bip32::Xpub::decode(bytes).map(Self).map_err(err)
    }
    pub fn encode(&self) -> Vec<u8> {
        self.0.encode().to_vec()
    }
    pub fn to_string(&self) -> String {
        self.0.to_string()
    }
    pub fn derive_pub(&self, path: &DerivationPath) -> Result<Xpub, JsError> {
        self.0
            .derive_pub(&Secp256k1::verification_only(), &path.0)
            .map(Self)
            .map_err(err)
    }
    pub fn ckd_pub(&self, child: &ChildNumber) -> Result<Xpub, JsError> {
        self.0
            .ckd_pub(&Secp256k1::verification_only(), child.0)
            .map(Self)
            .map_err(err)
    }
    pub fn to_pub(&self) -> CompressedPublicKey {
        CompressedPublicKey(self.0.to_pub())
    }
    pub fn to_x_only_pub(&self) -> XOnlyPublicKey {
        XOnlyPublicKey(self.0.to_x_only_pub())
    }
    pub fn fingerprint(&self) -> Vec<u8> {
        self.0.fingerprint().as_bytes().to_vec()
    }
    #[wasm_bindgen(getter)]
    pub fn network(&self) -> NetworkKind {
        self.0.network.into()
    }
    #[wasm_bindgen(getter)]
    pub fn depth(&self) -> u8 {
        self.0.depth
    }
    #[wasm_bindgen(getter)]
    pub fn parent_fingerprint(&self) -> Vec<u8> {
        self.0.parent_fingerprint.as_bytes().to_vec()
    }
    #[wasm_bindgen(getter)]
    pub fn child_number(&self) -> ChildNumber {
        ChildNumber(self.0.child_number)
    }
    #[wasm_bindgen(getter)]
    pub fn chain_code(&self) -> Vec<u8> {
        self.0.chain_code.as_bytes().to_vec()
    }
    #[wasm_bindgen(getter)]
    pub fn public_key(&self) -> CompressedPublicKey {
        self.to_pub()
    }
}

clone_binding!(ChildNumber);

clone_binding!(DerivationPath);

clone_binding!(Xpub);
