import { describe, expect, it } from 'vitest'
import { prefillNote } from './types'

describe('prefillNote', () => {
  it('starts, extends and keeps the student note', () => {
    expect(prefillNote('', 'Артиклі')).toBe('Хочу розібрати: Артиклі')
    expect(prefillNote('Хочу розібрати: Артиклі', 'Прийменники')).toBe('Хочу розібрати: Артиклі, Прийменники')
    expect(prefillNote('Хочу розібрати: Артиклі\nвечорами', 'Прийменники')).toBe('Хочу розібрати: Артиклі, Прийменники\nвечорами')
    expect(prefillNote('вечорами', 'Артиклі')).toBe('Хочу розібрати: Артиклі\nвечорами')
    expect(prefillNote('Хочу розібрати: Артиклі', 'Артиклі')).toBe('Хочу розібрати: Артиклі')
  })
})
