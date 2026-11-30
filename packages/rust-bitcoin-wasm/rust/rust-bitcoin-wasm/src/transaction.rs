use crate::{err, Amount, ScriptBuf, Txid, Weight, Wtxid};
use bitcoin::consensus::{deserialize, serialize};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
#[derive(Clone)]
pub struct OutPoint(pub(crate) bitcoin::OutPoint);
#[wasm_bindgen]
impl OutPoint {
    #[wasm_bindgen(constructor)]
    pub fn new(txid: &Txid, vout: f64) -> Result<OutPoint, JsError> {
        Ok(Self(bitcoin::OutPoint::new(txid.0, crate::u32_arg(vout)?)))
    }
    pub fn null() -> OutPoint {
        Self(bitcoin::OutPoint::null())
    }
    pub fn is_null(&self) -> bool {
        self.0.is_null()
    }
    #[wasm_bindgen(getter)]
    pub fn txid(&self) -> Txid {
        Txid(self.0.txid)
    }
    #[wasm_bindgen(setter)]
    pub fn set_txid(&mut self, txid: &Txid) {
        self.0.txid = txid.0;
    }
    #[wasm_bindgen(getter)]
    pub fn vout(&self) -> u32 {
        self.0.vout
    }
    #[wasm_bindgen(setter)]
    pub fn set_vout(&mut self, vout: f64) -> Result<(), JsError> {
        self.0.vout = crate::u32_arg(vout)?;
        Ok(())
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct Witness(pub(crate) bitcoin::Witness);
#[wasm_bindgen]
impl Witness {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Witness {
        Self(bitcoin::Witness::new())
    }
    pub fn push(&mut self, bytes: &[u8]) {
        self.0.push(bytes);
    }
    pub fn clear(&mut self) {
        self.0.clear();
    }
    pub fn len(&self) -> usize {
        self.0.len()
    }
    pub fn size(&self) -> usize {
        self.0.size()
    }
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
    pub fn nth(&self, index: f64) -> Result<Option<Vec<u8>>, JsError> {
        Ok(self
            .0
            .nth(crate::u32_arg(index)? as usize)
            .map(|bytes| bytes.to_vec()))
    }
    pub fn to_vec(&self) -> Vec<js_sys::Uint8Array> {
        self.0.iter().map(js_sys::Uint8Array::from).collect()
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct TxIn(pub(crate) bitcoin::TxIn);
#[wasm_bindgen]
impl TxIn {
    #[wasm_bindgen(constructor)]
    pub fn new(
        previous_output: &OutPoint,
        script_sig: &ScriptBuf,
        sequence: f64,
        witness: &Witness,
    ) -> Result<TxIn, JsError> {
        Ok(Self(bitcoin::TxIn {
            previous_output: previous_output.0,
            script_sig: script_sig.0.clone(),
            sequence: bitcoin::Sequence(crate::u32_arg(sequence)?),
            witness: witness.0.clone(),
        }))
    }
    #[wasm_bindgen(getter)]
    pub fn previous_output(&self) -> OutPoint {
        OutPoint(self.0.previous_output)
    }
    #[wasm_bindgen(setter)]
    pub fn set_previous_output(&mut self, value: &OutPoint) {
        self.0.previous_output = value.0;
    }
    #[wasm_bindgen(getter)]
    pub fn script_sig(&self) -> ScriptBuf {
        ScriptBuf(self.0.script_sig.clone())
    }
    #[wasm_bindgen(setter)]
    pub fn set_script_sig(&mut self, value: &ScriptBuf) {
        self.0.script_sig = value.0.clone();
    }
    #[wasm_bindgen(getter)]
    pub fn sequence(&self) -> u32 {
        self.0.sequence.0
    }
    #[wasm_bindgen(setter)]
    pub fn set_sequence(&mut self, value: f64) -> Result<(), JsError> {
        self.0.sequence = bitcoin::Sequence(crate::u32_arg(value)?);
        Ok(())
    }
    #[wasm_bindgen(getter)]
    pub fn witness(&self) -> Witness {
        Witness(self.0.witness.clone())
    }
    #[wasm_bindgen(setter)]
    pub fn set_witness(&mut self, value: &Witness) {
        self.0.witness = value.0.clone();
    }
    pub fn enables_lock_time(&self) -> bool {
        self.0.enables_lock_time()
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct TxOut(pub(crate) bitcoin::TxOut);
#[wasm_bindgen]
impl TxOut {
    #[wasm_bindgen(constructor)]
    pub fn new(value: &Amount, script_pubkey: &ScriptBuf) -> TxOut {
        Self(bitcoin::TxOut {
            value: value.0,
            script_pubkey: script_pubkey.0.clone(),
        })
    }
    #[wasm_bindgen(getter)]
    pub fn value(&self) -> Amount {
        Amount(self.0.value)
    }
    #[wasm_bindgen(setter)]
    pub fn set_value(&mut self, value: &Amount) {
        self.0.value = value.0;
    }
    #[wasm_bindgen(getter)]
    pub fn script_pubkey(&self) -> ScriptBuf {
        ScriptBuf(self.0.script_pubkey.clone())
    }
    #[wasm_bindgen(setter)]
    pub fn set_script_pubkey(&mut self, script: &ScriptBuf) {
        self.0.script_pubkey = script.0.clone();
    }
    pub fn weight(&self) -> Weight {
        Weight(self.0.weight())
    }
    pub fn size(&self) -> usize {
        self.0.size()
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct Transaction(pub(crate) bitcoin::Transaction);
#[wasm_bindgen]
impl Transaction {
    /// Array elements are moved into Rust, like passing an owned Vec in Rust.
    #[wasm_bindgen(constructor)]
    pub fn new(
        version: f64,
        lock_time: f64,
        input: Vec<TxIn>,
        output: Vec<TxOut>,
    ) -> Result<Transaction, JsError> {
        Ok(Self(bitcoin::Transaction {
            version: bitcoin::transaction::Version(crate::i32_arg(version)?),
            lock_time: bitcoin::absolute::LockTime::from_consensus(crate::u32_arg(lock_time)?),
            input: input.into_iter().map(|value| value.0).collect(),
            output: output.into_iter().map(|value| value.0).collect(),
        }))
    }
    pub fn deserialize(bytes: &[u8]) -> Result<Transaction, JsError> {
        deserialize(bytes).map(Self).map_err(err)
    }
    pub fn serialize(&self) -> Vec<u8> {
        serialize(&self.0)
    }
    pub fn compute_txid(&self) -> Txid {
        Txid(self.0.compute_txid())
    }
    pub fn compute_wtxid(&self) -> Wtxid {
        Wtxid(self.0.compute_wtxid())
    }
    pub fn weight(&self) -> Weight {
        Weight(self.0.weight())
    }
    pub fn vsize(&self) -> usize {
        self.0.vsize()
    }
    pub fn base_size(&self) -> usize {
        self.0.base_size()
    }
    pub fn total_size(&self) -> usize {
        self.0.total_size()
    }
    pub fn is_coinbase(&self) -> bool {
        self.0.is_coinbase()
    }
    pub fn is_explicitly_rbf(&self) -> bool {
        self.0.is_explicitly_rbf()
    }
    pub fn is_lock_time_enabled(&self) -> bool {
        self.0.is_lock_time_enabled()
    }
    #[wasm_bindgen(getter)]
    pub fn version(&self) -> i32 {
        self.0.version.0
    }
    #[wasm_bindgen(setter)]
    pub fn set_version(&mut self, value: f64) -> Result<(), JsError> {
        self.0.version = bitcoin::transaction::Version(crate::i32_arg(value)?);
        Ok(())
    }
    #[wasm_bindgen(getter)]
    pub fn lock_time(&self) -> u32 {
        self.0.lock_time.to_consensus_u32()
    }
    #[wasm_bindgen(setter)]
    pub fn set_lock_time(&mut self, value: f64) -> Result<(), JsError> {
        self.0.lock_time = bitcoin::absolute::LockTime::from_consensus(crate::u32_arg(value)?);
        Ok(())
    }
    /// Returns owned clones; assign the edited array back to update the parent.
    #[wasm_bindgen(getter)]
    pub fn input(&self) -> Vec<TxIn> {
        self.0.input.iter().cloned().map(TxIn).collect()
    }
    #[wasm_bindgen(setter)]
    pub fn set_input(&mut self, input: Vec<TxIn>) {
        self.0.input = input.into_iter().map(|value| value.0).collect();
    }
    #[wasm_bindgen(getter)]
    pub fn output(&self) -> Vec<TxOut> {
        self.0.output.iter().cloned().map(TxOut).collect()
    }
    #[wasm_bindgen(setter)]
    pub fn set_output(&mut self, output: Vec<TxOut>) {
        self.0.output = output.into_iter().map(|value| value.0).collect();
    }
}

clone_binding!(OutPoint);

clone_binding!(Witness);

clone_binding!(TxIn);

clone_binding!(TxOut);

clone_binding!(Transaction);
