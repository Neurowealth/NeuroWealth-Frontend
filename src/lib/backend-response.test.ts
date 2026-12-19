import { describe, it, expect, vi } from 'vitest';
import {
  readBackendJson,
  unwrapBackendPayload,
  isBackendErrorEnvelope,
  sanitizeDetails,
  extractBackendError,
  mapBackendFailure,
  mapBackendStatus,
  toBackendErrorResponse,
} from './backend-response';

function makeResponse(body: string, init?: ResponseInit): Response {
  return new Response(body, init);
}

describe('readBackendJson', () => {
  it('parses valid JSON bodies', async () => {
    const res = makeResponse(JSON.stringify({ ok: true, value: 42 }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    await expect(readBackendJson(res)).resolves.toEqual({ ok: true, value: 42 });
  });

  it('returns null for an empty body', async () => {
    const res = makeResponse('', { status: 204 });
    await expect(readBackendJson(res)).resolves.toBeNull();
  });

  it('returns null for a whitespace-only body', async () => {
    const res = makeResponse('   \n\t  ', { status: 200 });
    await expect(readBackendJson(res)).resolves.toBeNull();
  });

  it('returns null for an HTML body', async () => {
    const res = makeResponse('<!DOCTYPE html><html><body>Bad Gateway</body></html>', {
      status: 502,
      headers: { 'content-type': 'text/html' },
    });
    await expect(readBackendJson(res)).resolves.toBeNull();
  });

  it('returns null for malformed JSON', async () => {
    const res = makeResponse('{"broken": ', {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    await expect(readBackendJson(res)).resolves.toBeNull();
  });

  it('returns null when response.text() rejects', async () => {
    const res = {
      text: vi.fn().mockRejectedValue(new Error('stream failed')),
    } as unknown as Response;
    await expect(readBackendJson(res)).resolves.toBeNull();
  });
});

describe('unwrapBackendPayload', () => {
  it('unwraps a { success: true, data } envelope', () => {
    const payload = { success: true, data: { id: 'abc', amount: 10 } };
    expect(unwrapBackendPayload(payload)).toEqual({ id: 'abc', amount: 10 });
  });

  it('unwraps a { success: true, data } envelope with falsy data', () => {
    expect(unwrapBackendPayload({ success: true, data: null })).toBeNull();
    expect(unwrapBackendPayload({ success: true, data: 0 })).toBe(0);
    expect(unwrapBackendPayload({ success: true, data: '' })).toBe('');
  });

  it('returns bare payloads unchanged', () => {
    const payload = { id: 'abc', amount: 10 };
    expect(unwrapBackendPayload(payload)).toEqual(payload);
  });

  it('returns non-record payloads unchanged', () => {
    expect(unwrapBackendPayload('hello')).toBe('hello');
    expect(unwrapBackendPayload(123)).toBe(123);
    expect(unwrapBackendPayload(null)).toBeNull();
    expect(unwrapBackendPayload(undefined)).toBeUndefined();
  });

  it('does not unwrap when success is not true', () => {
    const payload = { success: false, data: { id: 'abc' } };
    expect(unwrapBackendPayload(payload)).toEqual(payload);
  });

  it('does not unwrap when data key is absent', () => {
    const payload = { success: true };
    expect(unwrapBackendPayload(payload)).toEqual(payload);
  });
});

describe('isBackendErrorEnvelope', () => {
  it('returns true for success: false', () => {
    expect(isBackendErrorEnvelope({ success: false, error: 'nope' })).toBe(true);
  });

  it('returns false for success: true', () => {
    expect(isBackendErrorEnvelope({ success: true, data: {} })).toBe(false);
  });

  it('returns false when success is missing or another value', () => {
    expect(isBackendErrorEnvelope({ error: 'nope' })).toBe(false);
    expect(isBackendErrorEnvelope({ success: 'false' })).toBe(false);
    expect(isBackendErrorEnvelope({ success: 0 })).toBe(false);
    expect(isBackendErrorEnvelope({ success: null })).toBe(false);
  });

  it('returns false for non-record inputs', () => {
    expect(isBackendErrorEnvelope(null)).toBe(false);
    expect(isBackendErrorEnvelope(undefined)).toBe(false);
    expect(isBackendErrorEnvelope('success: false')).toBe(false);
    expect(isBackendErrorEnvelope([])).toBe(false);
  });
});

describe('sanitizeDetails', () => {
  it('keeps string entries', () => {
    expect(sanitizeDetails({ field: 'amount', reason: 'too small' })).toEqual({
      field: 'amount',
      reason: 'too small',
    });
  });

  it('keeps string-array entries', () => {
    expect(sanitizeDetails({ errors: ['a', 'b'] })).toEqual({ errors: ['a', 'b'] });
  });

  it('drops non-string and non-string-array entries', () => {
    expect(
      sanitizeDetails({
        keep: 'yes',
        list: ['x', 'y'],
        num: 5,
        bool: true,
        obj: { nested: 'value' },
        mixed: ['ok', 1, null],
        nil: null,
        undef: undefined,
      }),
    ).toEqual({ keep: 'yes', list: ['x', 'y'] });
  });

  it('returns an empty object for non-record inputs', () => {
    expect(sanitizeDetails(null)).toEqual({});
    expect(sanitizeDetails(undefined)).toEqual({});
    expect(sanitizeDetails('details')).toEqual({});
    expect(sanitizeDetails(['a'])).toEqual({});
  });
});

describe('extractBackendError', () => {
  it('extracts a nested error object shape', () => {
    const result = extractBackendError({
      success: false,
      error: {
        code: 'INSUFFICIENT_FUNDS',
        message: 'Not enough balance',
        details: { field: 'amount', ignored: 7 },
      },
    });
    expect(result).toEqual({
      code: 'INSUFFICIENT_FUNDS',
      message: 'Not enough balance',
      details: { field: 'amount' },
    });
  });

  it('extracts a string error shape', () => {
    const result = extractBackendError({ success: false, error: 'Something went wrong' });
    expect(result).toEqual({
      code: undefined,
      message: 'Something went wrong',
      details: undefined,
    });
  });

  it('extracts a top-level code/message/details shape', () => {
    const result = extractBackendError({
      code: 'VALIDATION_ERROR',
      message: 'Invalid input',
      details: { field: 'email', errors: ['required'] },
    });
    expect(result).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Invalid input',
      details: { field: 'email', errors: ['required'] },
    });
  });

  it('handles non-record and HTML inputs', () => {
    expect(extractBackendError(null)).toEqual({
      code: undefined,
      message: undefined,
      details: undefined,
    });
    expect(extractBackendError('<!DOCTYPE html><html></html>')).toEqual({
      code: undefined,
      message: undefined,
      details: undefined,
    });
    expect(extractBackendError(undefined)).toEqual({
      code: undefined,
      message: undefined,
      details: undefined,
    });
  });

  it('drops non-string/non-string-array details via sanitizeDetails', () => {
    const result = extractBackendError({
      code: 'BAD_REQUEST',
      message: 'Bad request',
      details: { field: 'name', count: 3, nested: { a: 1 }, list: ['x', 'y'] },
    });
    expect(result.details).toEqual({ field: 'name', list: ['x', 'y'] });
  });

  it('truncates messages over 300 chars to 297 chars plus ellipsis', () => {
    const longMessage = 'a'.repeat(400);
    const result = extractBackendError({ message: longMessage });
    expect(result.message).toBe(`${'a'.repeat(297)}...`);
    expect(result.message).toHaveLength(300);
  });

  it('does not truncate messages of exactly 300 chars', () => {
    const message = 'b'.repeat(300);
    const result = extractBackendError({ message });
    expect(result.message).toBe(message);
  });

  it('falls back to a default message when the message is blank', () => {
    const result = extractBackendError({ code: 'UNKNOWN', message: '   ' });
    expect(result.message).toBeTruthy();
    expect(result.message).not.toBe('   ');
  });
});

describe('mapBackendFailure / mapBackendStatus', () => {
  const knownCodes: Array<[string, number]> = [
    ['VALIDATION_ERROR', 400],
    ['BAD_REQUEST', 400],
    ['UNAUTHORIZED', 401],
    ['FORBIDDEN', 403],
    ['NOT_FOUND', 404],
    ['CONFLICT', 409],
    ['RATE_LIMITED', 429],
    ['INTERNAL_ERROR', 500],
    ['SERVICE_UNAVAILABLE', 503],
  ];

  it.each(knownCodes)('maps known backend code %s to status %i', (code, expectedStatus) => {
    const mapped = mapBackendFailure({ code, message: 'msg' });
    expect(mapped.status).toBe(expectedStatus);
  });

  it('maps unknown backend codes to a 500 fallback', () => {
    const mapped = mapBackendFailure({ code: 'TOTALLY_UNKNOWN_CODE', message: 'msg' });
    expect(mapped.status).toBe(500);
  });

  it('maps 4xx statuses through mapBackendStatus', () => {
    expect(mapBackendStatus(400).status).toBe(400);
    expect(mapBackendStatus(401).status).toBe(401);
    expect(mapBackendStatus(403).status).toBe(403);
    expect(mapBackendStatus(404).status).toBe(404);
    expect(mapBackendStatus(409).status).toBe(409);
    expect(mapBackendStatus(429).status).toBe(429);
  });

  it('maps 5xx statuses through mapBackendStatus', () => {
    expect(mapBackendStatus(500).status).toBe(500);
    expect(mapBackendStatus(502).status).toBe(502);
    expect(mapBackendStatus(503).status).toBe(503);
    expect(mapBackendStatus(504).status).toBe(504);
  });

  it('lets 500+ statuses override backend codes', () => {
    const mapped = mapBackendFailure({ code: 'VALIDATION_ERROR', message: 'msg' }, 503);
    expect(mapped.status).toBe(503);
  });

  it('uses the backend code mapping when status is below 500', () => {
    const mapped = mapBackendFailure({ code: 'NOT_FOUND', message: 'msg' }, 400);
    expect(mapped.status).toBe(404);
  });

  it('falls back to a default message when the message is blank', () => {
    const mapped = mapBackendFailure({ code: 'UNKNOWN', message: '   ' });
    expect(mapped.message).toBeTruthy();
    expect(mapped.message).not.toBe('   ');
  });

  it('truncates messages over 300 chars', () => {
    const mapped = mapBackendFailure({ code: 'UNKNOWN', message: 'x'.repeat(350) });
    expect(mapped.message).toBe(`${'x'.repeat(297)}...`);
  });
});

describe('toBackendErrorResponse', () => {
  it('returns a mapped error response with the mapped status', async () => {
    const res = toBackendErrorResponse({ code: 'NOT_FOUND', message: 'Missing resource' });
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body).toMatchObject({
      success: false,
      error: expect.objectContaining({ code: 'NOT_FOUND', message: 'Missing resource' }),
    });
  });

  it('returns a fallback error response for unknown codes', async () => {
    const res = toBackendErrorResponse({ code: 'SOMETHING_ELSE', message: 'Weird failure' });
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toMatchObject({
      success: false,
      error: expect.objectContaining({ message: 'Weird failure' }),
    });
  });

  it('respects an explicit 5xx status override', async () => {
    const res = toBackendErrorResponse({ code: 'VALIDATION_ERROR', message: 'Bad input' }, 504);
    expect(res.status).toBe(504);
    const body = await res.json();
    expect(body).toMatchObject({ success: false });
  });

  it('produces a JSON content-type header', () => {
    const res = toBackendErrorResponse({ code: 'BAD_REQUEST', message: 'Bad input' });
    expect(res.headers.get('content-type')).toContain('application/json');
  });
});