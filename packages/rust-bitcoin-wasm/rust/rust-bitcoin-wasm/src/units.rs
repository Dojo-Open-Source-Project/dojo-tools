use crate::err;
use wasm_bindgen::prelude::*;

fn unsigned(value: JsValue) -> Result<u64, JsError> {
    if !value.is_bigint() {
        return Err(err("Expected a bigint in the u64 range"));
    }
    js_sys::BigInt::from(value)
        .to_string(10)
        .map_err(|_| err("Invalid bigint"))?
        .as_string()
        .ok_or_else(|| err("Invalid bigint"))?
        .parse()
        .map_err(err)
}

#[wasm_bindgen]
#[derive(Clone)]
pub struct Amount(pub(crate) bitcoin::Amount);
#[wasm_bindgen]
impl Amount {
    pub fn from_sat(
        #[wasm_bindgen(unchecked_param_type = "bigint")] sats: JsValue,
    ) -> Result<Amount, JsError> {
        Ok(Self(bitcoin::Amount::from_sat(unsigned(sats)?)))
    }
    pub fn from_btc(btc: f64) -> Result<Amount, JsError> {
        bitcoin::Amount::from_btc(btc).map(Self).map_err(err)
    }
    pub fn to_sat(&self) -> u64 {
        self.0.to_sat()
    }
    pub fn to_btc(&self) -> f64 {
        self.0.to_btc()
    }
    pub fn checked_add(&self, rhs: &Amount) -> Option<Amount> {
        self.0.checked_add(rhs.0).map(Self)
    }
    pub fn checked_sub(&self, rhs: &Amount) -> Option<Amount> {
        self.0.checked_sub(rhs.0).map(Self)
    }
}
#[wasm_bindgen]
#[derive(Clone)]
pub struct Weight(pub(crate) bitcoin::Weight);
#[wasm_bindgen]
impl Weight {
    pub fn from_wu(
        #[wasm_bindgen(unchecked_param_type = "bigint")] wu: JsValue,
    ) -> Result<Weight, JsError> {
        Ok(Self(bitcoin::Weight::from_wu(unsigned(wu)?)))
    }
    pub fn to_wu(&self) -> u64 {
        self.0.to_wu()
    }
    pub fn to_vbytes_ceil(&self) -> u64 {
        self.0.to_vbytes_ceil()
    }
    pub fn to_vbytes_floor(&self) -> u64 {
        self.0.to_vbytes_floor()
    }
}

clone_binding!(Amount);

clone_binding!(Weight);
