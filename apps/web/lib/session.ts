import crypto from 'crypto'

// Session cookie: "<userId>.<sessionVersion>.<hmac>", signed with SESSION_SECRET.
export function signSession(secret: string, payload: string) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url')
}

export function encodeSession(secret: string, userId: number, sessionVersion: number) {
  const payload = `${userId}.${sessionVersion}`
  return `${payload}.${signSession(secret, payload)}`
}

// Returns the user id and version, or null when the value is malformed or forged.
export function decodeSession(secret: string, value: string): { userId: number; sessionVersion: number } | null {
  const [id, version, sig, ...rest] = value.split('.')
  if (!id || !version || !sig || rest.length) return null
  const expected = Buffer.from(signSession(secret, `${id}.${version}`))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null
  const userId = Number(id)
  const sessionVersion = Number(version)
  if (!Number.isInteger(userId) || !Number.isInteger(sessionVersion)) return null
  return { userId, sessionVersion }
}
