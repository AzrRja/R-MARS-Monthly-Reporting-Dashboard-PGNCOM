import { parseTrustProxy, TrustProxyConfigError } from '../src/common/trust-proxy.config';
import { requestMeta } from '../src/audit/audit-actions';

/** Minimal Express-like req stub. */
function req(overrides: Partial<{ ip: string | undefined; socket: any; connection: any; headers: Record<string, any> }> = {}): any {
  return {
    ip: overrides.ip,
    socket: overrides.socket,
    connection: overrides.connection,
    headers: overrides.headers ?? {},
  };
}

describe('Phase F-05 — trusted proxy configuration', () => {
  describe('parseTrustProxy', () => {
    test('1. unset → no trust (false)', () => {
      expect(parseTrustProxy(undefined)).toBe(false);
    });

    test('2. empty / whitespace → no trust (false)', () => {
      expect(parseTrustProxy('')).toBe(false);
      expect(parseTrustProxy('   ')).toBe(false);
    });

    test('3. "false" → no trust (false)', () => {
      expect(parseTrustProxy('false')).toBe(false);
      expect(parseTrustProxy('FALSE')).toBe(false);
    });

    test('4. unconditional "true" is rejected', () => {
      expect(() => parseTrustProxy('true')).toThrow(TrustProxyConfigError);
      expect(() => parseTrustProxy('TRUE')).toThrow(TrustProxyConfigError);
    });

    test('5. "true" among a list is rejected', () => {
      expect(() => parseTrustProxy('10.0.0.1, true')).toThrow(TrustProxyConfigError);
    });

    test('6. named subnets accepted (loopback/linklocal/uniquelocal)', () => {
      expect(parseTrustProxy('loopback')).toBe('loopback');
      expect(parseTrustProxy('linklocal')).toBe('linklocal');
      expect(parseTrustProxy('uniquelocal')).toBe('uniquelocal');
    });

    test('7. single IPv4 accepted', () => {
      expect(parseTrustProxy('10.1.2.3')).toBe('10.1.2.3');
    });

    test('8. IPv4 CIDR accepted', () => {
      expect(parseTrustProxy('10.0.0.0/8')).toBe('10.0.0.0/8');
    });

    test('9. IPv6 and IPv6 CIDR accepted', () => {
      expect(parseTrustProxy('::1')).toBe('::1');
      expect(parseTrustProxy('fd00::/8')).toBe('fd00::/8');
    });

    test('10. comma-separated list accepted (returned as array)', () => {
      expect(parseTrustProxy('10.0.0.0/8, 192.168.1.1')).toEqual(['10.0.0.0/8', '192.168.1.1']);
    });

    test('11. malformed token rejected', () => {
      expect(() => parseTrustProxy('not-a-proxy')).toThrow(TrustProxyConfigError);
      expect(() => parseTrustProxy('10.0.0.1, nope')).toThrow(TrustProxyConfigError);
      expect(() => parseTrustProxy('999.1.1.1')).toThrow(TrustProxyConfigError);
      expect(() => parseTrustProxy('10.0.0.0/99')).toThrow(TrustProxyConfigError);
    });

    test('12. error message does not instruct trusting everything', () => {
      try {
        parseTrustProxy('true');
      } catch (e) {
        expect((e as Error).message).toContain('TRUST_PROXY=true is not allowed');
      }
    });
  });

  describe('requestMeta — client IP attribution', () => {
    test('13. no proxy: req.ip (socket) is authoritative', () => {
      const meta = requestMeta(req({ ip: '203.0.113.9', headers: { 'user-agent': 'ua' } }));
      expect(meta.ipAddress).toBe('203.0.113.9');
      expect(meta.userAgent).toBe('ua');
    });

    test('14. no proxy: spoofed X-Forwarded-For cannot override req.ip', () => {
      const meta = requestMeta(
        req({ ip: '203.0.113.9', headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' } }),
      );
      expect(meta.ipAddress).toBe('203.0.113.9');
      expect(meta.ipAddress).not.toBe('1.2.3.4');
    });

    test('15. spoofed X-Forwarded-For is ignored even with no req.ip (falls back to socket)', () => {
      const meta = requestMeta(
        req({ ip: undefined, socket: { remoteAddress: '198.51.100.7' }, headers: { 'x-forwarded-for': '1.2.3.4' } }),
      );
      expect(meta.ipAddress).toBe('198.51.100.7');
      expect(meta.ipAddress).not.toBe('1.2.3.4');
    });

    test('16. no ip at all → ipAddress omitted (no XFF leak)', () => {
      const meta = requestMeta(req({ ip: undefined, headers: { 'x-forwarded-for': '1.2.3.4' } }));
      expect(meta.ipAddress).toBeUndefined();
    });

    test('17. trusted-proxy contract: req.ip already resolved upstream is used', () => {
      // When a trusted proxy IS configured, Express resolves req.ip to the
      // forwarded client. requestMeta consumes that resolved value verbatim.
      const meta = requestMeta(req({ ip: '203.0.113.50', headers: { 'x-forwarded-for': '203.0.113.50' } }));
      expect(meta.ipAddress).toBe('203.0.113.50');
    });

    test('18. connection.remoteAddress fallback used when socket absent', () => {
      const meta = requestMeta(req({ ip: undefined, connection: { remoteAddress: '198.51.100.9' } }));
      expect(meta.ipAddress).toBe('198.51.100.9');
    });

    test('19. long IP/value truncated to 64 chars (no unbounded input)', () => {
      const meta = requestMeta(req({ ip: 'x'.repeat(200) }));
      expect(meta.ipAddress).toHaveLength(64);
    });

    test('20. userAgent truncated to 256 chars', () => {
      const meta = requestMeta(req({ ip: '1.1.1.1', headers: { 'user-agent': 'y'.repeat(500) } }));
      expect(meta.userAgent).toHaveLength(256);
    });
  });
});
