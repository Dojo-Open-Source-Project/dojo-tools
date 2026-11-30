use crate::{err, CompressedPublicKey, Network, PublicKey, ScriptBuf, TapNodeHash, XOnlyPublicKey};
use bitcoin::{address::NetworkUnchecked, secp256k1::Secp256k1};
use std::str::FromStr;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct UncheckedAddress(bitcoin::Address<NetworkUnchecked>);
#[wasm_bindgen]
impl UncheckedAddress {
    pub fn require_network(&self, network: Network) -> Result<Address, JsError> {
        self.0
            .clone()
            .require_network(network.into())
            .map(Address)
            .map_err(err)
    }
    pub fn is_valid_for_network(&self, network: Network) -> bool {
        self.0.is_valid_for_network(network.into())
    }
    pub fn assume_checked(&self) -> Address {
        Address(self.0.clone().assume_checked())
    }
}

#[wasm_bindgen]
#[derive(Clone)]
pub struct Address(pub(crate) bitcoin::Address);
#[wasm_bindgen]
impl Address {
    pub fn from_str(value: &str) -> Result<UncheckedAddress, JsError> {
        bitcoin::Address::from_str(value)
            .map(UncheckedAddress)
            .map_err(err)
    }
    pub fn from_script(script: &ScriptBuf, network: Network) -> Result<Address, JsError> {
        bitcoin::Address::from_script(&script.0, bitcoin::Network::from(network))
            .map(Self)
            .map_err(err)
    }
    pub fn p2pkh(key: &PublicKey, network: Network) -> Address {
        Self(bitcoin::Address::p2pkh(key.0, network))
    }
    pub fn p2sh(script: &ScriptBuf, network: Network) -> Result<Address, JsError> {
        bitcoin::Address::p2sh(&script.0, bitcoin::Network::from(network))
            .map(Self)
            .map_err(err)
    }
    pub fn p2wpkh(key: &CompressedPublicKey, network: Network) -> Address {
        Self(bitcoin::Address::p2wpkh(
            &key.0,
            bitcoin::Network::from(network),
        ))
    }
    pub fn p2shwpkh(key: &CompressedPublicKey, network: Network) -> Address {
        Self(bitcoin::Address::p2shwpkh(
            &key.0,
            bitcoin::Network::from(network),
        ))
    }
    pub fn p2wsh(script: &ScriptBuf, network: Network) -> Address {
        Self(bitcoin::Address::p2wsh(
            &script.0,
            bitcoin::Network::from(network),
        ))
    }
    pub fn p2shwsh(script: &ScriptBuf, network: Network) -> Address {
        Self(bitcoin::Address::p2shwsh(
            &script.0,
            bitcoin::Network::from(network),
        ))
    }
    pub fn p2tr(
        key: &XOnlyPublicKey,
        merkle_root: Option<TapNodeHash>,
        network: Network,
    ) -> Address {
        Self(bitcoin::Address::p2tr(
            &Secp256k1::verification_only(),
            key.0,
            merkle_root.map(|hash| hash.0),
            bitcoin::Network::from(network),
        ))
    }
    pub fn from_witness_program(program: &WitnessProgram, network: Network) -> Address {
        Self(bitcoin::Address::from_witness_program(
            program.0,
            bitcoin::Network::from(network),
        ))
    }
    pub fn to_string(&self) -> String {
        self.0.to_string()
    }
    pub fn script_pubkey(&self) -> ScriptBuf {
        ScriptBuf(self.0.script_pubkey())
    }
    pub fn address_type(&self) -> Option<String> {
        self.0.address_type().map(|kind| kind.to_string())
    }
    pub fn witness_program(&self) -> Option<WitnessProgram> {
        self.0.witness_program().map(WitnessProgram)
    }
    pub fn is_spend_standard(&self) -> bool {
        self.0.is_spend_standard()
    }
    pub fn matches_script_pubkey(&self, script: &ScriptBuf) -> bool {
        self.0.matches_script_pubkey(&script.0)
    }
    pub fn to_qr_uri(&self) -> String {
        self.0.to_qr_uri()
    }
}
impl From<Network> for bitcoin::NetworkKind {
    fn from(network: Network) -> Self {
        bitcoin::Network::from(network).into()
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct WitnessProgram(bitcoin::WitnessProgram);
#[wasm_bindgen]
impl WitnessProgram {
    #[wasm_bindgen(constructor)]
    pub fn new(version: f64, program: &[u8]) -> Result<WitnessProgram, JsError> {
        let version =
            bitcoin::WitnessVersion::try_from(u8::try_from(crate::u32_arg(version)?).map_err(err)?)
                .map_err(err)?;
        bitcoin::WitnessProgram::new(version, program)
            .map(Self)
            .map_err(err)
    }
    pub fn version(&self) -> u8 {
        self.0.version().to_num()
    }
    pub fn program(&self) -> Vec<u8> {
        self.0.program().as_bytes().to_vec()
    }
}

clone_binding!(UncheckedAddress);

clone_binding!(Address);

clone_binding!(WitnessProgram);
