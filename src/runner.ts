import type { Rule, Severity } from './rules.ts';

export interface Sample {
  id?: string;
  [key: string]: unknown;
}

export interface Violation {
  sample: string;
  rule: string;
  severity: Severity;
  field: string;
  message: string;
  preview: string;
}

export function parseSamples(text: string): Sample[] {
  const samples: Sample[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line === '') continue;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch (err) {
      throw new Error(`line ${index + 1}: invalid JSON: ${(err as Error).message}`);
    }
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error(`line ${index + 1}: sample must be an object`);
    }
    samples.push(value as Sample);
  }
  if (samples.length === 0) throw new Error('no samples found');
  return samples;
}

function sampleId(sample: Sample, index: number): string {
  return typeof sample.id === 'string' && sample.id !== '' ? sample.id : String(index + 1);
}

function preview(value: string): string {
  const compact = value.replace(/\s+/g, ' ').trim();
  return compact.length <= 80 ? compact : `${compact.slice(0, 77)}...`;
}

export function evaluateRules(samples: Sample[], rules: Rule[]): Violation[] {
  const violations: Violation[] = [];
  for (let index = 0; index < samples.length; index += 1) {
    const sample = samples[index];
    const id = sampleId(sample, index);
    for (const rule of rules) {
      const raw = sample[rule.target];
      if (typeof raw !== 'string') {
        violations.push({
          sample: id,
          rule: rule.name,
          severity: rule.severity,
          field: rule.target,
          message: `missing text field '${rule.target}'`,
          preview: '',
        });
        continue;
      }
      let failed = false;
      if (rule.kind === 'regex') {
        failed = !new RegExp(rule.pattern ?? '', rule.flags ?? '').test(raw);
      } else if (rule.kind === 'min_length') {
        failed = raw.length < (rule.limit ?? 0);
      } else {
        failed = raw.length > (rule.limit ?? 0);
      }
      if (failed) {
        violations.push({
          sample: id,
          rule: rule.name,
          severity: rule.severity,
          field: rule.target,
          message: rule.message,
          preview: preview(raw),
        });
      }
    }
  }
  return violations;
}
