// Small validation helpers shared by several controllers.
// Each one returns a list of { field, message } (empty = valid), the format the API sends in "details".

const POSTAL_CODE_PATTERN = /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/; // Canadian, e.g. T2P 1J9

// A Canadian address: every part is required.
function addressProblems(address, prefix = 'address') {
  const details = [];
  for (const part of ['line1', 'city', 'province', 'postalCode']) {
    if (typeof address?.[part] !== 'string' || !address[part].trim()) {
      details.push({ field: `${prefix}.${part}`, message: 'is required' });
    }
  }
  if (typeof address?.postalCode === 'string' && address.postalCode.trim() && !POSTAL_CODE_PATTERN.test(address.postalCode.trim())) {
    details.push({ field: `${prefix}.postalCode`, message: 'must be a Canadian postal code, e.g. T2P 1J9' });
  }
  return details;
}

// Clean copy of an address (trimmed, postal code in capitals).
function cleanAddress(address) {
  return {
    line1: address.line1.trim(),
    city: address.city.trim(),
    province: address.province.trim(),
    postalCode: address.postalCode.trim().toUpperCase(),
  };
}

module.exports = { addressProblems, cleanAddress };
