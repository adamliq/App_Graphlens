/**
 * 1.25.1: guards the documented `| collect` ingestion path. DATA_INGESTION
 * option A used to write to graphlens:relationship, whose KV_MODE = none
 * (CSV index-time extraction) leaves `collect` output with no searchable
 * fields at all. `collect` output must go to a KV_MODE = auto sourcetype.
 * Its example must also set _time (else collect stamps events with the
 * search's earliest time) and emit ISO-8601 first_seen/last_seen (stats
 * min/max(_time) gives epoch seconds, which Date.parse cannot read).
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '../..');

function parseConf(text) {
  const stanzas = {};
  let current = null;
  text.split('\n').forEach((raw) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const header = /^\[(.+)\]$/.exec(line);
    if (header) {
      current = header[1];
      stanzas[current] = {};
      return;
    }
    const kv = /^([^=]+?)\s*=\s*(.*)$/.exec(line);
    if (kv && current) stanzas[current][kv[1]] = kv[2];
  });
  return stanzas;
}

const props = parseConf(fs.readFileSync(path.join(root, 'default/props.conf'), 'utf8'));
const ingestion = fs.readFileSync(path.join(root, 'DATA_INGESTION.md'), 'utf8');

describe('relationship sourcetypes (default/props.conf)', () => {
  test('graphlens:relationship:collected exists with automatic KV extraction and no TIMESTAMP_FIELDS', () => {
    const s = props['graphlens:relationship:collected'];
    expect(s).toBeDefined();
    expect(s.KV_MODE).toBe('auto');
    expect(s.TIMESTAMP_FIELDS).toBeUndefined();
    expect(s.INDEXED_EXTRACTIONS).toBeUndefined();
  });

  test('graphlens:relationship stays the CSV sourcetype', () => {
    expect(props['graphlens:relationship'].INDEXED_EXTRACTIONS).toBe('csv');
    expect(props['graphlens:relationship'].KV_MODE).toBe('none');
  });
});

describe('DATA_INGESTION.md', () => {
  test('every documented `| collect` writes to a KV_MODE=auto sourcetype, never graphlens:relationship', () => {
    const collects = ingestion.match(/\|\s*collect[^\n]*/g) || [];
    expect(collects.length).toBeGreaterThan(0);
    collects.forEach((line) => {
      const st = /sourcetype="?([^"\s]+)"?/.exec(line);
      if (!st) return; // prose mentions of `| collect` without a command line
      expect(props[st[1]]).toBeDefined();
      expect(props[st[1]].KV_MODE).toBe('auto');
    });
  });

  test('option A sets _time from last_seen and formats first_seen/last_seen as ISO-8601 before collect', () => {
    const start = ingestion.indexOf('**A. You already have raw events');
    const spl = /```spl\n([\s\S]*?)```/.exec(ingestion.slice(start))[1];
    const beforeCollect = spl.slice(0, spl.indexOf('| collect'));
    expect(beforeCollect).toMatch(/_time\s*=\s*last_seen/);
    expect(beforeCollect).toMatch(/first_seen\s*=\s*strftime\(first_seen,\s*"%Y-%m-%dT%H:%M:%S%z"\)/);
    expect(beforeCollect).toMatch(/last_seen\s*=\s*strftime\(last_seen,\s*"%Y-%m-%dT%H:%M:%S%z"\)/);
    // The format it produces is one the client parses.
    expect(Number.isNaN(Date.parse('2026-11-25T22:00:00+0000'))).toBe(false);
    expect(Number.isNaN(Date.parse('1795904974'))).toBe(true);
  });
});
