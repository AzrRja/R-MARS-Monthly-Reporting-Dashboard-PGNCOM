/**
 * Trusted reverse-proxy configuration.
 *
 * The production deployment has NO verified reverse proxy (see
 * bahan/11-referensi/FINAL_PRODUCTION_AUDIT.md: "no domain, no certificate, no
 * reverse proxy"). We therefore must not guess a hop count or blindly trust
 * forwarded headers.
 *
 * Contract (env var `TRUST_PROXY`):
 *   - unset / empty            → no proxy trust (socket IP is authoritative)
 *   - false / "false"          → no proxy trust
 *   - loopback                 → Express named subnet: loopback addresses only
 *   - linklocal                → Express named subnet: link-local addresses only
 *   - uniquelocal              → Express named subnet: uniquely-local addresses only
 *   - <ip> | <cidr> | <list>   → explicit trusted proxy address(es)/network(s)
 *   - true / "true"            → REJECTED (unconditional trust is never allowed)
 *
 * Anything else is rejected at startup so a typo cannot silently degrade IP
 * attribution. This helper is pure and side-effect free so it is unit-testable.
 */

export class TrustProxyConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TrustProxyConfigError';
  }
}

export type TrustProxySetting = false | string | string[];

const NAMED_SUBNETS = new Set(['loopback', 'linklocal', 'uniquelocal']);

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const CIDR4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}\/(3[0-2]|[12]?\d)$/;
/** IPv6 — pragmatic check (hex groups + optional :: and embedded IPv4 tail). */
const IPV6 = /^([0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}(\/(12[0-8]|1[01]\d|[1-9]?\d))?$/i;

function isTrustedToken(token: string): boolean {
  if (NAMED_SUBNETS.has(token)) return true;
  if (IPV4.test(token)) return true;
  if (CIDR4.test(token)) return true;
  if (token.includes(':') && IPV6.test(token)) return true;
  return false;
}

/**
 * Parse `TRUST_PROXY` into a value suitable for Express `app.set('trust proxy', v)`.
 * Returns `false` for "no trust". Throws TrustProxyConfigError on malformed input.
 */
export function parseTrustProxy(raw: string | undefined): TrustProxySetting {
  if (raw === undefined) return false;
  const value = raw.trim();
  if (value === '') return false;

  const lower = value.toLowerCase();
  if (lower === 'true') {
    throw new TrustProxyConfigError(
      'TRUST_PROXY=true is not allowed: unconditional forwarded-header trust lets clients spoof their IP. ' +
        'Set TRUST_PROXY to the reverse-proxy address/CIDR, or leave it unset when there is no proxy.',
    );
  }
  if (lower === 'false') return false;
  if (NAMED_SUBNETS.has(lower)) return lower;

  const tokens = value.split(',').map((s) => s.trim()).filter(Boolean);
  if (tokens.length === 0) return false;

  for (const token of tokens) {
    if (token.toLowerCase() === 'true') {
      throw new TrustProxyConfigError('TRUST_PROXY=true is not allowed: unconditional forwarded-header trust lets clients spoof their IP.');
    }
    if (!isTrustedToken(token)) {
      throw new TrustProxyConfigError(
        `TRUST_PROXY value "${token}" is not a valid IP, CIDR, or named subnet (loopback/linklocal/uniquelocal).`,
      );
    }
  }

  return tokens.length === 1 ? tokens[0] : tokens;
}
