export type RuleKind = 'regex' | 'min_length' | 'max_length';
export type Severity = 'error' | 'warn';

export interface Rule {
  name: string;
  kind: RuleKind;
  target: string;
  pattern?: string;
  flags?: string;
  limit?: number;
  severity: Severity;
  message: string;
}

interface Section {
  name: string;
  values: Map<string, string>;
}

const NAME_RE = /^[a-z0-9][a-z0-9_-]{0,47}$/i;
const FLAGS_RE = /^[ims]*$/;

function unquote(value: string): string {
  if (value.length < 2) return value;
  const first = value[0];
  const last = value[value.length - 1];
  if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
    return value.slice(1, -1);
  }
  return value;
}

function parseSections(text: string): Section[] {
  const sections: Section[] = [];
  let current: Section | null = null;
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line === '' || line.startsWith('#') || line.startsWith(';')) continue;
    if (line.startsWith('[') && line.endsWith(']')) {
      const name = line.slice(1, -1).trim();
      if (!NAME_RE.test(name)) throw new Error(`line ${index + 1}: invalid rule name '${name}'`);
      if (sections.some((section) => section.name === name)) {
        throw new Error(`line ${index + 1}: duplicate rule '${name}'`);
      }
      current = { name, values: new Map() };
      sections.push(current);
      continue;
    }
    if (current === null) throw new Error(`line ${index + 1}: key outside rule section`);
    const eq = line.indexOf('=');
    if (eq === -1) throw new Error(`line ${index + 1}: expected key = value`);
    const key = line.slice(0, eq).trim().toLowerCase();
    const value = unquote(line.slice(eq + 1).trim());
    if (key === '') throw new Error(`line ${index + 1}: empty key`);
    current.values.set(key, value);
  }
  return sections;
}

export function parseRules(text: string): Rule[] {
  const sections = parseSections(text);
  if (sections.length === 0) throw new Error('no rules found');
  return sections.map((section) => {
    const get = (key: string): string | undefined => section.values.get(key);
    const rawKind = get('type');
    if (rawKind !== 'regex' && rawKind !== 'min_length' && rawKind !== 'max_length') {
      throw new Error(`rule '${section.name}': type must be regex, min_length, or max_length`);
    }
    const target = get('target') ?? 'output';
    if (target.trim() === '') throw new Error(`rule '${section.name}': target must not be empty`);
    const rawSeverity = (get('severity') ?? 'error').toLowerCase();
    if (rawSeverity !== 'error' && rawSeverity !== 'warn') {
      throw new Error(`rule '${section.name}': severity must be error or warn`);
    }
    const severity: Severity = rawSeverity;
    const message = get('message') ?? `${section.name} failed`;
    if (rawKind === 'regex') {
      const pattern = get('pattern');
      if (!pattern) throw new Error(`rule '${section.name}': regex needs pattern`);
      const flags = get('flags') ?? '';
      if (!FLAGS_RE.test(flags)) throw new Error(`rule '${section.name}': flags must use i, m, or s`);
      try {
        new RegExp(pattern, flags);
      } catch (err) {
        throw new Error(`rule '${section.name}': invalid regex: ${(err as Error).message}`);
      }
      return { name: section.name, kind: rawKind, target, pattern, flags, severity, message };
    }
    const rawLimit = get('limit');
    if (!rawLimit || !/^[0-9]+$/.test(rawLimit)) {
      throw new Error(`rule '${section.name}': length rule needs numeric limit`);
    }
    const limit = Number(rawLimit);
    if (!Number.isSafeInteger(limit)) throw new Error(`rule '${section.name}': limit is too large`);
    return { name: section.name, kind: rawKind, target, limit, severity, message };
  });
}
