const mongoose = require('mongoose');

// A tiny collection that hands out increasing numbers, used for readable order numbers.
// { _id: 'order', seq: 7 } → the next order is ORD-10008.
const counterSchema = new mongoose.Schema({
  _id: String,
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model('Counter', counterSchema);

// $inc is atomic: two orders at the same moment never get the same number.
async function nextOrderNumber(session) {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'order' },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', session }
  );
  return `ORD-${10000 + counter.seq}`;
}

module.exports = { Counter, nextOrderNumber };
