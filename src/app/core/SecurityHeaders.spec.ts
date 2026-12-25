import { contentSecurityPolicy, fixedHeaders, markPage } from './SecurityHeaders';

describe('security headers', () => {
  it('allows only scripts with the nonce and only the own API', () => {
    const policy = contentSecurityPolicy('abc', 'https://api.test', '');
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(policy).toContain("connect-src 'self' https://api.test");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(fixedHeaders['X-Content-Type-Options']).toBe('nosniff');
  });

  it('marks every script and escapes the API address', () => {
    const html = '<head></head><body><app-root></app-root><script src="a.js"></script><script>x()</script></body>';
    const page = markPage(html, 'abc', 'https://api.test/"><script>');
    expect(page.match(/<script nonce="abc"/g)).toHaveLength(2);
    expect(page).toContain('ngCspNonce="abc"');
    expect(page).not.toContain('api.test/">');
  });
});
