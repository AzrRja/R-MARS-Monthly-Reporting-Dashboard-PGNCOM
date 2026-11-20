import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Regression guard for docker-compose.prod.yml.
 *
 * `docker compose config` cannot run in CI environments without a Docker
 * daemon, and no YAML parser is a project dependency, so this test verifies
 * the file with a dependency-free structural check (indentation-aware text
 * scan). It locks the Gotenberg readiness wiring: the service MUST declare a
 * healthcheck that fails explicitly when no HTTP client (wget/curl) exists,
 * and the api service MUST wait for Gotenberg to become healthy.
 */
const RAW = readFileSync(join(__dirname, '..', 'docker-compose.prod.yml'), 'utf8');
const LINES = RAW.split(/\r?\n/);

/** Returns the indented block belonging to `serviceName` under `services:`. */
function serviceBlock(name: string): string[] {
  const out: string[] = [];
  let inServices = false;
  let inTarget = false;
  for (const line of LINES) {
    if (/^services:\s*$/.test(line)) { inServices = true; continue; }
    if (!inServices) continue;
    const svc = line.match(/^  (\S+):\s*$/); // 2-space indent = service name
    if (svc) { inTarget = svc[1] === name; continue; }
    if (inTarget) out.push(line);
    else if (/^\S/.test(line) && line.trim() !== '') { if (!/^#/.test(line) && !/^services:/.test(line)) inServices = false; }
  }
  return out;
}

describe('docker-compose.prod.yml — Gotenberg readiness wiring', () => {
  const gotenberg = serviceBlock('gotenberg');
  const api = serviceBlock('api');

  test('gotenberg service is present with pinned image', () => {
    expect(gotenberg.length).toBeGreaterThan(0);
    expect(gotenberg.join('\n')).toMatch(/^\s*image:\s*gotenberg\/gotenberg:8\s*$/m);
  });

  test('gotenberg declares a CMD-SHELL healthcheck', () => {
    const block = gotenberg.join('\n');
    expect(block).toMatch(/^\s*healthcheck:\s*$/m);
    expect(block).toMatch(/CMD-SHELL/);
  });

  test('healthcheck probes /health and fails explicitly without wget/curl', () => {
    const block = gotenberg.join('\n');
    expect(block).toContain('/health');
    expect(block).toMatch(/command -v wget/);
    expect(block).toMatch(/command -v curl/);
    expect(block).toMatch(/exit 1/);
  });

  test('api depends_on gotenberg with condition service_healthy', () => {
    const block = api.join('\n');
    expect(block).toMatch(/depends_on:/);
    expect(block).toMatch(/gotenberg:\s*\n\s*condition:\s*service_healthy/);
  });

  test('api still depends_on postgres service_healthy', () => {
    const block = api.join('\n');
    expect(block).toMatch(/postgres:\s*\n\s*condition:\s*service_healthy/);
  });

  test('api service sets FILE_STORAGE_ROOT to /app/generated', () => {
    const block = api.join('\n');
    expect(block).toMatch(/FILE_STORAGE_ROOT:\s*\/app\/generated/);
  });

  test('api service mounts named volume rmars-generated at /app/generated', () => {
    const block = api.join('\n');
    expect(block).toMatch(/volumes:\s*\n\s*-\s*rmars-generated:\/app\/generated/);
  });

  test('named volume rmars-generated is declared in top-level volumes', () => {
    expect(RAW).toMatch(/^volumes:\s*\n[\s\S]*?^\s+rmars-generated:\s*$/m);
  });
});
