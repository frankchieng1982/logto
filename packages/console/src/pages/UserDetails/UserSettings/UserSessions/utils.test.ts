import type { GetUserSessionsResponse } from '@logto/schemas';

import {
  getRecentSessions,
  getSessionDisplayInfo,
  normalizeActiveSessionRows,
  sortSessionsByLastActive,
} from './utils';

const createMockSession = (overrides: Partial<GetUserSessionsResponse['sessions'][0]> = {}) =>
  ({
    payload: {
      exp: 1717200000,
      iat: 1714608000,
      jti: 'jti-1',
      uid: 'session-1',
      kind: 'Session',
      loginTs: 1714608000,
      accountId: 'user-1',
    },
    lastSubmission: null,
    clientId: null,
    accountId: null,
    expiresAt: 1717200000,
    ...overrides,
  }) as GetUserSessionsResponse['sessions'][0];

describe('session utils', () => {
  describe('getSessionDisplayInfo', () => {
    it('should parse device name from userAgent', () => {
      const session = {
        lastSubmission: {
          interactionEvent: 'SignIn',
          userId: 'user-1',
          verificationRecords: [],
          signInContext: {
            userAgent:
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            ip: '192.168.1.1',
          },
        },
      };

      const result = getSessionDisplayInfo(session);

      expect(result.name).toContain('Chrome');
      expect(result.name).toContain('Mac OS');
      expect(result.ip).toBe('192.168.1.1');
    });

    it('should parse mobile device from userAgent', () => {
      const session = {
        lastSubmission: {
          interactionEvent: 'SignIn',
          userId: 'user-1',
          verificationRecords: [],
          signInContext: {
            userAgent:
              'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Mobile/15E148 Safari/604.1',
            ip: '10.0.0.1',
          },
        },
      };

      const result = getSessionDisplayInfo(session);

      expect(result.name).toContain('Mobile Safari');
      expect(result.ip).toBe('10.0.0.1');
    });

    it('should return empty object when lastSubmission is null', () => {
      const session = {
        lastSubmission: null,
      };

      const result = getSessionDisplayInfo(session);

      expect(result).toEqual({});
    });

    it('should return empty object when signInContext is missing', () => {
      const session = {
        lastSubmission: {
          interactionEvent: 'SignIn',
          userId: 'user-1',
          verificationRecords: [],
        },
      };

      const result = getSessionDisplayInfo(session);

      expect(result).toEqual({});
    });
  });

  describe('normalizeActiveSessionRows', () => {
    it('should map session data correctly', () => {
      const sessions = [
        createMockSession({
          payload: {
            uid: 'session-1',
            loginTs: 1714608000,
          } as GetUserSessionsResponse['sessions'][0]['payload'],
          lastSubmission: {
            interactionEvent: 'SignIn',
            userId: 'user-1',
            verificationRecords: [],
            signInContext: {
              userAgent:
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
              ip: '192.168.1.1',
            },
          },
        }),
      ];

      const result = normalizeActiveSessionRows(sessions);

      expect(result[0].sessionId).toBe('session-1');
      expect(result[0].device).toContain('Chrome');
      expect(result[0].ip).toBe('192.168.1.1');
      expect(result[0].lastActiveAt).toBe(1714608000);
    });

    it('should handle missing lastSubmission gracefully', () => {
      const sessions = [
        createMockSession({
          payload: {
            uid: 'session-1',
            loginTs: 1714608000,
          } as GetUserSessionsResponse['sessions'][0]['payload'],
          lastSubmission: null,
        }),
      ];

      const result = normalizeActiveSessionRows(sessions);

      expect(result[0].sessionId).toBe('session-1');
      expect(result[0].device).toBeUndefined();
      expect(result[0].ip).toBeUndefined();
      expect(result[0].lastActiveAt).toBe(1714608000);
    });
  });

  describe('sortSessionsByLastActive', () => {
    it('should sort sessions by loginTs descending', () => {
      const sessions = [
        createMockSession({
          payload: { loginTs: 100, uid: 'oldest' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 300, uid: 'newest' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 200, uid: 'middle' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
      ];

      const result = sortSessionsByLastActive(sessions);

      expect(result[0].payload.loginTs).toBe(300);
      expect(result[1].payload.loginTs).toBe(200);
      expect(result[2].payload.loginTs).toBe(100);
    });

    it('should handle missing loginTs by treating as 0', () => {
      const sessions = [
        createMockSession({
          payload: { loginTs: undefined, uid: 'no-ts' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 100, uid: 'has-ts' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
      ];

      const result = sortSessionsByLastActive(sessions);

      expect(result[0].payload.loginTs).toBe(100);
      expect(result[1].payload.loginTs).toBeUndefined();
    });

    it('should not mutate original array', () => {
      const sessions = [
        createMockSession({
          payload: { loginTs: 100, uid: 'first' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 200, uid: 'second' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
      ];

      const original = [...sessions];
      sortSessionsByLastActive(sessions);

      expect(sessions[0].payload.uid).toBe(original[0].payload.uid);
    });
  });

  describe('getRecentSessions', () => {
    it('should return up to maxCount sessions sorted by last active', () => {
      const sessions = [
        createMockSession({
          payload: { loginTs: 100, uid: '1' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 500, uid: '5' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 300, uid: '3' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 400, uid: '4' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 200, uid: '2' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 600, uid: '6' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
      ];

      const result = getRecentSessions(sessions, 5);

      expect(result.length).toBe(5);
      expect(result[0].payload.loginTs).toBe(600);
      expect(result[1].payload.loginTs).toBe(500);
      expect(result[2].payload.loginTs).toBe(400);
      expect(result[3].payload.loginTs).toBe(300);
      expect(result[4].payload.loginTs).toBe(200);
    });

    it('should return all sessions when total is less than maxCount', () => {
      const sessions = [
        createMockSession({
          payload: { loginTs: 200, uid: '2' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
        createMockSession({
          payload: { loginTs: 100, uid: '1' } as GetUserSessionsResponse['sessions'][0]['payload'],
        }),
      ];

      const result = getRecentSessions(sessions, 5);

      expect(result.length).toBe(2);
    });

    it('should return empty array for empty input', () => {
      const result = getRecentSessions([], 5);

      expect(result).toEqual([]);
    });
  });
});
