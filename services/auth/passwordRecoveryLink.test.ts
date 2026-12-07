import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePasswordRecoveryLink } from './passwordRecoveryLink';

test('parses a recovery link with implicit-flow tokens', () => {
  assert.deepEqual(
    parsePasswordRecoveryLink(
      'kambago://reset-password#access_token=access&refresh_token=refresh&type=recovery'
    ),
    { accessToken: 'access', refreshToken: 'refresh', type: 'recovery' }
  );
});

test('parses a PKCE recovery code from the reset route', () => {
  assert.deepEqual(
    parsePasswordRecoveryLink('kambago://reset-password?code=one-time-code'),
    { code: 'one-time-code', type: undefined }
  );
});

test('rejects links without an exact reset route and non-recovery token links', () => {
  assert.equal(parsePasswordRecoveryLink('https://kambago://reset-password#type=recovery'), null);
  assert.equal(
    parsePasswordRecoveryLink(
      'kambago://reset-password#access_token=access&refresh_token=refresh&type=signup'
    ),
    null
  );
});
