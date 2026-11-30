//! JavaScript bindings for rust-bitcoin. Application policy belongs to consumers.
use wasm_bindgen::prelude::*;
macro_rules! clone_binding {
    ($name:ident) => {
        #[wasm_bindgen]
        impl $name {
            /// Returns an independent Rust-owned copy.
            pub fn clone(&self) -> $name {
                Self(self.0.clone())
            }
        }
    };
}
mod address;
mod bip32;
mod block;
mod hashes;
mod keys;
mod script;
mod transaction;
mod units;
pub use address::*;
pub use bip32::*;
pub use block::*;
pub use hashes::*;
pub use keys::*;
pub use script::*;
pub use transaction::*;
pub use units::*;

fn err(error: impl std::fmt::Display) -> JsError {
    JsError::new(&error.to_string())
}

#[wasm_bindgen]
#[derive(Clone, Copy)]
pub enum Network {
    Bitcoin,
    Testnet,
    Testnet4,
    Signet,
    Regtest,
}
impl From<Network> for bitcoin::Network {
    fn from(network: Network) -> Self {
        match network {
            Network::Bitcoin => Self::Bitcoin,
            Network::Testnet => Self::Testnet,
            Network::Testnet4 => Self::Testnet4,
            Network::Signet => Self::Signet,
            Network::Regtest => Self::Regtest,
        }
    }
}
#[wasm_bindgen]
#[derive(Clone, Copy)]
pub enum NetworkKind {
    Main,
    Test,
}
impl From<bitcoin::NetworkKind> for NetworkKind {
    fn from(network: bitcoin::NetworkKind) -> Self {
        match network {
            bitcoin::NetworkKind::Main => Self::Main,
            bitcoin::NetworkKind::Test => Self::Test,
        }
    }
}

// JavaScript cannot express Rust generics or a caller-owned Secp256k1 context.
// Contexts stay internal; otherwise the bound methods delegate to upstream.
#[wasm_bindgen]
pub fn signed_msg_hash(message: &str) -> Sha256dHash {
    Sha256dHash(bitcoin::sign_message::signed_msg_hash(message))
}

fn u32_arg(value: f64) -> Result<u32, JsError> {
    if !value.is_finite() || value.fract() != 0.0 || value < 0.0 || value > u32::MAX as f64 {
        return Err(err("Expected an integer in the u32 range"));
    }
    Ok(value as u32)
}
fn i32_arg(value: f64) -> Result<i32, JsError> {
    if !value.is_finite()
        || value.fract() != 0.0
        || value < i32::MIN as f64
        || value > i32::MAX as f64
    {
        return Err(err("Expected an integer in the i32 range"));
    }
    Ok(value as i32)
}
