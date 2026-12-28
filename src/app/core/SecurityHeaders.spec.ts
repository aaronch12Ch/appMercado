import { contentSecurityPolicy, fixedHeaders, markPage } from './SecurityHeaders';

describe('security headers', () => {
  it('allows only scripts with the nonce and only the own API', () => {
    const policy = contentSecurityPolicy('abc', 'https://api.test', '');
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(policy).toContain("connect-src 'self' https://nominatim.openstreetmap.org https://api.test");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(fixedHeaders['X-Content-Type-Options']).toBe('nosniff');
  });

  it('never gives the nonce to text that only looks like a script', () => {
    const attack = '<img alt="<script>alert(1)</script>"><!-- <script> --><p title=\'<script x="1">\'>a</p>';
    const data = '<script type="application/json">{"name":"<script>"}</script>';
    const page = markPage(attack + data, 'abc', 'https://api.test');
    expect(page).toBe(attack + data.replace('<script type', '<script nonce="abc" type'));
  });

  it('marks every script and escapes the API address', () => {
    const html = '<head></head><body><app-root></app-root><script src="a.js"></script><script>x()</script></body>';
    const page = markPage(html, 'abc', 'https://api.test/"><script>');
    expect(page.match(/<script nonce="abc"/g)).toHaveLength(2);
    expect(page).toContain('ngCspNonce="abc"');
    expect(page).not.toContain('api.test/">');
  });
});
