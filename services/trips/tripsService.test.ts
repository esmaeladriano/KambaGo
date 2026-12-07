import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePostgresBigint } from './tripsService';

test('parsePostgresBigint accepts safe PostgreSQL bigint representations', () => {
  assert.equal(parsePostgresBigint(2250), 2250);
  assert.equal(parsePostgresBigint('2250'), 2250);
  assert.equal(parsePostgresBigint('9007199254740991'), Number.MAX_SAFE_INTEGER);
});

test('parsePostgresBigint rejects malformed and unsafe values', () => {
  assert.equal(parsePostgresBigint('2250.5'), null);
  assert.equal(parsePostgresBigint('not-a-number'), null);
  assert.equal(parsePostgresBigint('9223372036854775807'), null);
  assert.equal(parsePostgresBigint(Number.MAX_SAFE_INTEGER + 1), null);
});
