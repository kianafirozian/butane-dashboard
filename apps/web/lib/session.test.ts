import { describe, expect, it } from 'vitest'
import { decodeSession, encodeSession } from './session'

const secret = 'test-secret-that-is-long-enough'

describe('session cookie', () => {
  it('round-trips the user id and version', () => {
    expect(decodeSession(secret, encodeSession(secret, 7, 3))).toEqual({ userId: 7, sessionVersion: 3 })
  })

  it('rejects a cookie signed with another secret', () => {
    expect(decodeSession('another-secret', encodeSession(secret, 7, 3))).toBeNull()
  })

  it('rejects a bumped session version', () => {
    const cookie = encodeSession(secret, 7, 3)
    const bumped = cookie.replace('7.3.', '7.4.')
    expect(decodeSession(secret, bumped)).toBeNull()
  })

  it('rejects a changed user id', () => {
    expect(decodeSession(secret, encodeSession(secret, 7, 0).replace('7.0.', '8.0.'))).toBeNull()
  })

  it('rejects malformed values', () => {
    for (const v of ['', '1', '1.0', '1.0.sig.extra', 'a.b.c']) {
      expect(decodeSession(secret, v)).toBeNull()
    }
  })
})
