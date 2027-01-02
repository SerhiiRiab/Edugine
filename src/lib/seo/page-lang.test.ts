import { describe, expect, it } from 'vitest'
import { pageLang } from './page-lang'

describe('pageLang', () => {
  it('student pages are Ukrainian', () => {
    for (const p of ['/', '/start', '/start/login', '/student', '/student/map', '/test/main-map', '/test/x/start', '/school', '/school/groups', '/hr'])
      expect(pageLang(p)).toBe('uk')
  })
  it('everything else is English', () => {
    for (const p of ['/teachers', '/tutor/lessons', '/schooling', '/play', '/play/ABC', '/login', '/blog/x', '/students', '/starter', '/testing'])
      expect(pageLang(p)).toBe('en')
  })
})
