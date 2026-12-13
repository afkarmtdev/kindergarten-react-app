import { describe, expect, test } from 'vitest'
import { parseAuthLink } from './authLink'

describe('parseAuthLink', () => {
  test('reads an invite link', () => {
    expect(
      parseAuthLink('#access_token=a.b.c&refresh_token=r1&expires_in=3600&type=invite')
    ).toEqual({
      ok: true,
      type: 'invite',
      access_token: 'a.b.c',
      refresh_token: 'r1',
    })
  })

  test('reads a recovery link, with or without the leading #', () => {
    expect(parseAuthLink('access_token=x&refresh_token=y&type=recovery')).toMatchObject({
      ok: true,
      type: 'recovery',
    })
  })

  test('an expired or used link is not usable', () => {
    expect(
      parseAuthLink(
        '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid'
      )
    ).toEqual({ ok: false })
  })

  test('other link types, missing tokens and no hash are not usable', () => {
    expect(parseAuthLink('#access_token=a&refresh_token=b&type=magiclink')).toEqual({ ok: false })
    expect(parseAuthLink('#access_token=a&type=invite')).toEqual({ ok: false })
    expect(parseAuthLink('')).toEqual({ ok: false })
  })
})
