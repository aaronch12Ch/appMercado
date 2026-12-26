import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { REQUEST_CONTEXT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forwardingInterceptor } from './ServerForwarding';

describe('forwardingInterceptor', () => {
  afterEach(() => vi.unstubAllEnvs());

  function headersFor(url: string, visitor: string | undefined, secret: string) {
    vi.stubEnv('API_URL', 'https://api.example.test');
    vi.stubEnv('WEB_SECRET', secret);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([forwardingInterceptor])),
        provideHttpClientTesting(),
        { provide: REQUEST_CONTEXT, useValue: { visitor } },
      ],
    });
    TestBed.inject(HttpClient).get(url).subscribe();
    return TestBed.inject(HttpTestingController).expectOne(url).request.headers;
  }

  it('tells ApiGateway which visitor the page is for', () => {
    const headers = headersFor('https://api.example.test/api/v1/zones', '203.0.113.7', 'web-test');
    expect(headers.get('X-Client-Ip')).toBe('203.0.113.7');
    expect(headers.get('X-Web-Secret')).toBe('web-test');
  });

  it('never sends the secret anywhere else', () => {
    const headers = headersFor('https://api.example.test.evil.test/zones', '203.0.113.7', 'web-test');
    expect(headers.has('X-Web-Secret')).toBe(false);
  });

  it('adds nothing without a secret', () => {
    const headers = headersFor('https://api.example.test/api/v1/zones', '203.0.113.7', '');
    expect(headers.has('X-Client-Ip')).toBe(false);
  });
});
