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

test('parses web http and https recovery links', () => {
  assert.deepEqual(
    parsePasswordRecoveryLink(
      'http://localhost:3000/reset-password#access_token=web-access&refresh_token=web-refresh&type=recovery'
    ),
    { accessToken: 'web-access', refreshToken: 'web-refresh', type: 'recovery' }
  );
  assert.deepEqual(
    parsePasswordRecoveryLink('https://kambago.ao/reset-password?code=web-pkce-code'),
    { code: 'web-pkce-code', type: undefined }
  );
});

test('rejects links without an exact reset route and non-recovery token links', () => {
  assert.equal(parsePasswordRecoveryLink('https://kambago://reset-password#type=recovery'), null);
  assert.equal(parsePasswordRecoveryLink('https://kambago.ao/login?code=abc'), null);
  assert.equal(
    parsePasswordRecoveryLink(
      'kambago://reset-password#access_token=access&refresh_token=refresh&type=signup'
    ),
    null
  );
});
