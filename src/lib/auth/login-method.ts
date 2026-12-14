/**
 * Which tab /start/login opens with on this device: the last way the student
 * signed in (or 'password' right after setting one). Browser-only, best-effort.
 */
export type LoginMethod = 'code' | 'password'

const KEY = 'eg_login_method'

export function readLoginMethod(): LoginMethod | null {
  try {
    const v = window.localStorage.getItem(KEY)
    return v === 'code' || v === 'password' ? v : null
  } catch {
    return null
  }
}

export function rememberLoginMethod(m: LoginMethod): void {
  try {
    window.localStorage.setItem(KEY, m)
  } catch {
    // private mode etc. — the default tab is fine
  }
}
