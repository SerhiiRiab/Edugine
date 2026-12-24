import { describe, expect, it } from 'vitest'
import { parseListenTypeLine, listenTypeDefinition } from './index'
import { gradeItemAnswer, isListenTypeCorrect, normalizeDictation } from '@/lib/self-test/grading'
import { toSelfTestActivity } from '@/lib/self-test/safe-items'
import { itemCountsForScore, correctText, givenText, promptText } from '@/lib/homework/core'
import { checkAudioBytes, driveFileId, isLessonAudioUrl, readAudioRequest, sniffAudio } from '@/lib/lesson-audio'

const BASE = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '')}/storage/v1/object/public/lesson-audio/`
const URL_OK = `${BASE}11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.mp3`

describe('parseListenTypeLine', () => {
  it('reads a plain phrase', () => {
    expect(parseListenTypeLine("I've been waiting for ages.")).toEqual({ text: "I've been waiting for ages." })
  })
  it('reads tiles with extras and a note', () => {
    expect(parseListenTypeLine('Where is the station? | tiles: does, it | man, polite')).toEqual({
      text: 'Where is the station?', tiles: true, extras: ['does', 'it'], note: 'man, polite',
    })
  })
  it('reads tiles alone and a note without tiles', () => {
    expect(parseListenTypeLine('See you soon. | tiles')).toEqual({ text: 'See you soon.', tiles: true })
    expect(parseListenTypeLine('See you soon. | woman, fast')).toEqual({ text: 'See you soon.', note: 'woman, fast' })
  })
  it('refuses an empty phrase', () => {
    expect(parseListenTypeLine(' | tiles')).toBeNull()
  })
})

describe('validateItem', () => {
  const v = listenTypeDefinition.validateItem
  it('accepts our recordings only', () => {
    expect(v({ text: 'Hi.' })).toBe(true)
    expect(v({ text: 'Hi.', audio_url: URL_OK })).toBe(true)
    expect(v({ text: 'Hi.', audio_url: 'https://evil.example/a.mp3' })).toBe(false)
    expect(v({ text: '' })).toBe(false)
  })
})

describe('isListenTypeCorrect', () => {
  it('ignores case, punctuation and contractions', () => {
    expect(isListenTypeCorrect('i have been waiting for ages', "I've been waiting for ages.")).toBe(true)
    expect(isListenTypeCorrect('Well, see you!', 'Well see you.')).toBe(true)
    expect(normalizeDictation('Hello, world!')).toBe('hello world')
  })
  it('forgives one letter in a long phrase, not a wrong word', () => {
    expect(isListenTypeCorrect('I have been wating for ages', "I've been waiting for ages.")).toBe(true)
    expect(isListenTypeCorrect('I have waited for ages', "I've been waiting for ages.")).toBe(false)
    expect(isListenTypeCorrect('see yu', 'See you.')).toBe(false)
  })
  it('accepts alternatives and treats a skip as a skip', () => {
    expect(isListenTypeCorrect('It is 9 am', "It's nine a.m./It is 9 am")).toBe(true)
    expect(gradeItemAnswer({ mechanic: 'listen_type', text: '?' }, { text: 'Hi.' })).toBeNull()
    expect(gradeItemAnswer({ mechanic: 'listen_type', text: 'hi' }, { text: 'Hi.' })).toBe(true)
  })
})

describe('self-paced player', () => {
  it('sends the recording, never the phrase; leaves out items without one', () => {
    const act = toSelfTestActivity('listen_type', [
      { id: 'a', data: { text: 'Secret phrase.', audio_url: URL_OK } },
      { id: 'b', data: { text: 'No recording.' } },
      { id: 'c', data: { text: 'Build me now.', audio_url: URL_OK, tiles: true, extras: ['x'] } },
    ], () => '')
    expect(act.kind).toBe('items')
    if (act.kind !== 'items') return
    expect(act.items.map(i => i.id)).toEqual(['a', 'c'])
    expect(JSON.stringify(act)).not.toContain('Secret')
    expect([...(act.items[1].tiles ?? [])].sort()).toEqual(['build', 'me', 'now', 'x'])
  })
  it('skips an activity with no recordings at all', () => {
    expect(toSelfTestActivity('listen_type', [{ id: 'b', data: { text: 'x' } }], () => '').kind).toBe('skip')
  })
  it('homework counts only items with a recording', () => {
    expect(itemCountsForScore('listen_type', { text: 'x' })).toBe(false)
    expect(itemCountsForScore('listen_type', { text: 'x', audio_url: URL_OK })).toBe(true)
    expect(itemCountsForScore('fill_the_gap', {})).toBe(true)
    expect(promptText('listen_type', {})).toBe('Прослухайте й запишіть')
    expect(correctText('listen_type', { text: 'a/b' })).toBe('a / b')
    expect(givenText({ mechanic: 'listen_type', text: ' hi ' }, {})).toBe('hi')
  })
})

describe('lesson-audio', () => {
  it('recognises mp3 and m4a', () => {
    expect(sniffAudio(new Uint8Array([0x49, 0x44, 0x33, 4, 0]))?.ext).toBe('mp3')
    expect(sniffAudio(new Uint8Array([0xff, 0xfb, 0x90, 0]))?.ext).toBe('mp3')
    expect(sniffAudio(new Uint8Array([0, 0, 0, 32, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20, 0]))?.ext).toBe('m4a')
    expect(sniffAudio(new TextEncoder().encode('<html>'))).toBeNull()
  })
  it('explains a Drive web page instead of a file', () => {
    const r = checkAudioBytes(new TextEncoder().encode('<!DOCTYPE html><html>sign in'))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('Anyone with the link')
  })
  it('reads Drive links and ids', () => {
    const id = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345'
    expect(driveFileId(`https://drive.google.com/file/d/${id}/view?usp=sharing`)).toBe(id)
    expect(driveFileId(`https://drive.google.com/open?id=${id}`)).toBe(id)
    expect(driveFileId(id)).toBe(id)
    expect(driveFileId('https://example.com/x')).toBeNull()
  })
  it('checks the API body', () => {
    expect(readAudioRequest({ activity: 's', item: 1, drive: '1AbCdEfGhIjKlMnOpQrStUvWxYz012345' }).ok).toBe(true)
    expect(readAudioRequest({ activity: 's', item: 1, clear: true }).ok).toBe(true)
    expect(readAudioRequest({ activity: 's', item: 0, clear: true }).ok).toBe(false)
    expect(readAudioRequest({ activity: 's', item: 1 }).ok).toBe(false)
    expect(readAudioRequest({ activity: 's', item: 1, audio: Buffer.from('hello').toString('base64') }).ok).toBe(false)
    expect(readAudioRequest({ activity: 's', item: 1, audio: Buffer.from([0x49, 0x44, 0x33, 4, 0, 0]).toString('base64') }).ok).toBe(true)
    expect(isLessonAudioUrl(URL_OK)).toBe(true)
    expect(isLessonAudioUrl(URL_OK + '?x=1')).toBe(false)
  })
})
