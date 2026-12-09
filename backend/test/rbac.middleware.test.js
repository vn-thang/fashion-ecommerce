const test = require('node:test');
const assert = require('node:assert/strict');
const {
  authorizePermission
} = require('../src/middlewares/role.middleware');

test('Staff can pass a permission assigned to Staff', () => {
  const middleware = authorizePermission('orders.update');
  const req = {
    user: {
      role: 'Staff',
      permissions: ['orders.read', 'orders.update']
    }
  };
  const res = {};
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
});

test('Staff is denied a permission outside the Staff list', () => {
  const middleware = authorizePermission('users.manage_roles');
  const req = {
    user: {
      role: 'Staff',
      permissions: ['orders.read']
    }
  };
  let statusCode;
  let body;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(value) {
      body = value;
      return this;
    }
  };

  middleware(req, res, () => {});

  assert.equal(statusCode, 403);
  assert.equal(body.message, 'Bạn không có quyền truy cập!');
});

test('Admin wildcard grants every permission', () => {
  const middleware = authorizePermission('audit_logs.read');
  const req = {
    user: {
      role: 'Admin',
      permissions: ['*']
    }
  };
  let nextCalled = false;

  middleware(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
});
