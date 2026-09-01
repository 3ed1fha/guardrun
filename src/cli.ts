import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { parseRules } from './rules.ts';
import { evaluateRules, parseSamples } from './runner.ts';

const HELP = `guardrun <samples.jsonl> --rules <rules.ini> [options]

Options:
  -r, --rules <path>   rule file (required)
      --json           print violations as JSON
      --strict         fail on warnings as well as errors
  -h, --help           show this help
      --version        print version

Exit codes:
  0 clean (or warnings without --strict)
  1 guardrail violations
  2 usage or input error`;

function fail(message: string): number {
  console.error(`guardrun: ${message}`);
  return 2;
}

export function main(argv: string[]): number {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        rules: { type: 'string', short: 'r' },
        json: { type: 'boolean' },
        strict: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean' },
      },
    });
  } catch (err) {
    return fail((err as Error).message);
  }
  const { values, positionals } = parsed;
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  if (values.version) {
    console.log('0.1.0');
    return 0;
  }
  if (positionals.length !== 1) return fail('expected exactly one samples file');
  const rulesPath = values.rules;
  if (!rulesPath) return fail('missing --rules');
  const samplesPath = positionals[0];
  let samplesText: string;
  let rulesText: string;
  try {
    samplesText = readFileSync(samplesPath, 'utf8');
    rulesText = readFileSync(rulesPath, 'utf8');
  } catch (err) {
    return fail((err as Error).message);
  }
  let samples;
  let rules;
  try {
    rules = parseRules(rulesText);
    samples = parseSamples(samplesText);
  } catch (err) {
    return fail((err as Error).message);
  }
  const violations = evaluateRules(samples, rules);
  if (values.json) {
    console.log(JSON.stringify(violations, null, 2));
  } else if (violations.length === 0) {
    console.log(`clean: ${samples.length} samples, ${rules.length} rules`);
  } else {
    for (const violation of violations) {
      console.log(`${violation.severity} ${violation.sample} ${violation.rule}: ${violation.message}`);
    }
  }
  const hasError = violations.some((violation) => violation.severity === 'error');
  if (hasError || (values.strict && violations.length > 0)) return 1;
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
