const test = require('node:test');
const assert = require('node:assert');
const { can } = require('../src/auth');

test('RBAC matrix', () => {
  assert.ok(can('admin', 'manage'));
  assert.ok(can('editor', 'write'));
  assert.ok(!can('editor', 'manage'));
  assert.ok(!can('viewer', 'write'));
  assert.ok(!can('ghost', 'read'));
});
