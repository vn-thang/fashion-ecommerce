const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(
  path.join(__dirname, '../apps-script/Code.gs'),
  'utf8'
);

const createContext = properties => {
  const sentEmails = [];
  const cache = new Map();
  const toSignedBytes = buffer =>
    Array.from(buffer, byte => byte > 127 ? byte - 256 : byte);

  const context = {
    console: {
      error() {}
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: key => properties[key] || null
      })
    },
    Utilities: {
      Charset: { UTF_8: 'utf8' },
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeHmacSha256Signature: (value, secret) =>
        toSignedBytes(
          crypto.createHmac('sha256', secret).update(value).digest()
        ),
      computeDigest: (_, value) =>
        toSignedBytes(crypto.createHash('sha256').update(value).digest())
    },
    CacheService: {
      getScriptCache: () => ({
        get: key => cache.get(key),
        put: (key, value) => cache.set(key, value)
      })
    },
    MailApp: {
      getRemainingDailyQuota: () => 10,
      sendEmail: email => sentEmails.push(email)
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: content => ({
        getContent: () => content,
        setMimeType() {
          return this;
        }
      })
    }
  };

  vm.createContext(context);
  vm.runInContext(scriptSource, context);

  return { context, sentEmails };
};

const sendVerificationRequest = (context, origin, nonce) => {
  const request = {
    timestamp: Date.now(),
    type: 'email_verification',
    to: 'customer@example.com',
    name: 'Customer',
    actionUrl: `${origin}/verify-email?token=${'a'.repeat(64)}`,
    nonce
  };
  const canonicalPayload = [
    request.timestamp,
    request.type,
    request.to,
    request.name,
    request.actionUrl,
    request.nonce
  ].join('\n');

  request.signature = crypto
    .createHmac('sha256', 'test-secret-with-at-least-32-characters')
    .update(canonicalPayload)
    .digest('hex');

  const response = context.doPost({
    postData: {
      contents: JSON.stringify(request)
    }
  });

  return JSON.parse(response.getContent());
};

test('allows Render and localhost origins from FRONTEND_ORIGINS', () => {
  const { context, sentEmails } = createContext({
    EMAIL_APPS_SCRIPT_SECRET:
      'test-secret-with-at-least-32-characters',
    FRONTEND_ORIGINS:
      'https://fashionhub.onrender.com,http://localhost:5173'
  });

  const renderResult = sendVerificationRequest(
    context,
    'https://fashionhub.onrender.com',
    'a'.repeat(32)
  );
  const localResult = sendVerificationRequest(
    context,
    'http://localhost:5173',
    'b'.repeat(32)
  );

  assert.deepEqual(renderResult, { success: true });
  assert.deepEqual(localResult, { success: true });
  assert.equal(sentEmails.length, 2);
});

test('rejects origins not in the allowlist', () => {
  const { context, sentEmails } = createContext({
    EMAIL_APPS_SCRIPT_SECRET:
      'test-secret-with-at-least-32-characters',
    FRONTEND_ORIGINS:
      'https://fashionhub.onrender.com,http://localhost:5173'
  });

  const result = sendVerificationRequest(
    context,
    'http://127.0.0.1:5173.evil.example',
    'c'.repeat(32)
  );

  assert.deepEqual(result, {
    success: false,
    code: 'ORIGIN_MISMATCH'
  });
  assert.equal(sentEmails.length, 0);
});

test('continues supporting the legacy single-origin property', () => {
  const { context, sentEmails } = createContext({
    EMAIL_APPS_SCRIPT_SECRET:
      'test-secret-with-at-least-32-characters',
    FRONTEND_ORIGIN: 'http://localhost:5173'
  });

  const result = sendVerificationRequest(
    context,
    'http://localhost:5173',
    'd'.repeat(32)
  );

  assert.deepEqual(result, { success: true });
  assert.equal(sentEmails.length, 1);
});
