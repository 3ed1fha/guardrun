import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRules } from '../src/rules.ts';
import { evaluateRules, parseSamples } from '../src/runner.ts';

test('parses regex and length rules', () => {
  const rules = parseRules(`[dns_type]
type = regex
pattern = \\b(?:A|AAAA|CNAME)\\b
severity = warn
message = no record type

[dns_short]
type = max_length
limit = 20
`);
  assert.equal(rules.length, 2);
  assert.equal(rules[0].kind, 'regex');
  assert.equal(rules[0].severity, 'warn');
  assert.equal(rules[1].limit, 20);
});

test('rejects duplicate sections', () => {
  assert.throws(() => parseRules(`[a]
type = max_length
limit = 1
[a]
type = max_length
limit = 2
`), /duplicate rule/);
});

test('rejects bad regex', () => {
  assert.throws(() => parseRules(`[a]
type = regex
pattern = (
`), /invalid regex/);
});

test('reports regex and length failures', () => {
  const samples = parseSamples(`{"id":"dns-1","output":"api.internal A 10.0.0.4"}
{"id":"dns-2","output":"no record"}
`);
  const rules = parseRules(`[record]
type = regex
pattern = \\b(?:A|AAAA|CNAME)\\b
message = missing record type

[max]
type = max_length
limit = 10
severity = warn
message = too long
`);
  const violations = evaluateRules(samples, rules);
  assert.equal(violations.length, 2);
  assert.equal(violations[0].sample, 'dns-1');
  assert.equal(violations[0].rule, 'max');
  assert.equal(violations[1].sample, 'dns-2');
  assert.equal(violations[1].rule, 'record');
});

test('flags missing target fields', () => {
  const samples = parseSamples(`{"id":"dns-3"}
`);
  const rules = parseRules(`[short]
type = min_length
limit = 5
`);
  const violations = evaluateRules(samples, rules);
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /missing text field/);
});

test('rejects invalid JSONL', () => {
  assert.throws(() => parseSamples(`{"id":"x"}
not json
`), /line 2: invalid JSON/);
});
