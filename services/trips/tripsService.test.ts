import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLocalDayRange,
  parseLocalDateTime,
  parsePostgresBigint,
} from './tripsService';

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

test('getLocalDayRange returns one local calendar day and rejects invalid dates', () => {
  const range = getLocalDayRange('2027-02-28');
  assert.ok(range);
  assert.equal(range.from, new Date(2027, 1, 28).toISOString());
  assert.equal(range.to, new Date(2027, 2, 1).toISOString());
  assert.equal(getLocalDayRange('2027-02-29'), null);
});

test('parseLocalDateTime validates calendar/time and returns ISO timestamp', () => {
  assert.equal(
    parseLocalDateTime('2027-02-28', '08:05'),
    new Date(2027, 1, 28, 8, 5).toISOString()
  );
  assert.equal(parseLocalDateTime('2027-02-29', '08:05'), null);
  assert.equal(parseLocalDateTime('2027-02-28', '24:00'), null);
});
