# guardrun

Guardrail checks for model outputs. Reads JSONL samples, applies regex and length rules from an INI file, prints violations.

## Quick start

```sh
node --experimental-strip-types src/cli.ts samples.jsonl --rules rules.ini
```

Node 22+ is required. The runner uses only node built-ins and erasable TypeScript.

## Rules

Each INI section is one rule. `type` is required. Length rules need `limit`; regex rules need `pattern`.

```ini
[dns_record]
type = regex
target = output
pattern = \b(?:A|AAAA|CNAME|MX|TXT)\b
severity = warn
message = answer does not name a DNS record type

[dns_short]
type = max_length
limit = 240
message = answer is too long
```

`target` defaults to `output`. `severity` defaults to `error`. Regex `flags` accepts `i`, `m`, and `s`.

## Input

samples.jsonl has one JSON object per line. The runner reads the `output` field by default.

```jsonl
{"id":"dns-1","output":"api.internal A 10.0.0.4"}
{"id":"dns-2","output":"It resolves somewhere."}
```

## Flags

| Flag | Default | Purpose |
| --- | --- | --- |
| `--rules <path>` | required | INI rule file |
| `--json` | off | Print violations as JSON |
| `--strict` | off | Exit 1 on warnings too |
| `--help` | | Show usage |
| `--version` | | Print version |

## Output

```text
warn dns-2 dns_record: answer does not name a DNS record type
```

Exit codes: `0` clean, `1` violations, `2` usage or input error.

## Tests

```sh
npm test
```

Rules run in section order. A sample can trigger more than one rule.
