import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRules } from '../src/rules.ts';
import { evaluateRules, parseSamples } from '../src/runner.ts';

test('missing target field is a violation', () => {
  const samples = parseSamples(`{"id":"dns-9"}
`);
  const rules = parseRules(`[present]
type = regex
pattern = A
`);
  const violations = evaluateRules(samples, rules);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].field, 'output');
  assert.match(violations[0].message, /missing text field/);
});

test('warnings are reported but not errors', () => {
  const samples = parseSamples(`{"id":"dns-10","output":"short"}
`);
  const rules = parseRules(`[max]
type = max_length
limit = 3
severity = warn
message = too long
`);
  const violations = evaluateRules(samples, rules);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].severity, 'warn');
});
