import { describe, expect, it } from 'vitest'
import data from '~~/shared/data/emojis.json'
import { readEmojiCatalog, searchEmojis } from '~~/shared/utils/emoji-catalog'
import { QUICK_REACTIONS } from '~~/shared/utils/reaction-emojis'

const catalog = readEmojiCatalog(data)
const all = catalog.flatMap(group => group.emojis.map(e => e.emoji))
const find = (search: string) => searchEmojis(catalog, search).map(e => e.emoji)

describe('emoji catalog', () => {
  it('offers every emoji up to version 15.0 exactly once', () => {
    // Zahl aus emoji-test.txt 15.0 von Unicode: „fully-qualified“ ohne Hautfarben.
    expect(all).toHaveLength(1870)
    expect(new Set(all.map(emoji => emoji.replaceAll('\uFE0F', ''))).size).toBe(1870)
    expect(all).toContain('🫨') // 15.0
    expect(all).not.toContain('🐦‍🔥') // 15.1
    expect(all).not.toContain('🫩') // 16.0
  })

  it('has no skin tone variants', () => {
    expect(all.filter(emoji => /\p{Emoji_Modifier}/u.test(emoji))).toEqual([])
  })

  it('spells the quick emojis the way they are already stored', () => {
    expect(all).toEqual(expect.arrayContaining([...QUICK_REACTIONS]))
  })

  it('is ordered by groups, starting with the smileys', () => {
    expect(catalog.map(group => group.label)).toEqual([
      'Smileys', 'Menschen', 'Tiere und Natur', 'Essen und Trinken', 'Aktivitäten',
      'Reisen und Orte', 'Gegenstände', 'Symbole', 'Flaggen',
    ])
    expect(all[0]).toBe('😀')
  })
})

describe('searchEmojis', () => {
  it('finds German terms', () => {
    expect(find('Kuchen')).toEqual(expect.arrayContaining(['🍰', '🎂']))
    expect(find('Auto')).toEqual(expect.arrayContaining(['🚗', '🚙']))
  })

  it('shows whole words first, then beginnings, then matches inside a word', () => {
    const results = find('auto')
    expect(results[0]).toBe('🚗')
    // Autobahn vor Geldautomat
    expect(results).toContain('🏧')
    expect(results.indexOf('🛣️')).toBeLessThan(results.indexOf('🏧'))
  })

  it('ignores case, surrounding spaces and how umlauts are typed', () => {
    const bears = find('Bär')
    expect(bears).toContain('🐻')
    expect(find('  bÄR ')).toEqual(bears)
    expect(find('baer')).toEqual(bears)
    expect(find('ba\u0308r')).toEqual(bears)
    expect(find('Fuss')).toEqual(find('Fuß'))
  })

  it('needs every word to match', () => {
    expect(find('rotes Herz')[0]).toBe('\u2764\uFE0F')
    expect(find('rotes Herz')).not.toContain('💙')
  })

  it('finds nothing for unknown words', () => {
    expect(find('xyzabc')).toEqual([])
  })

  it('finds nothing without a word', () => {
    expect(find('   ')).toEqual([])
  })

  it('finds an emoji that is typed or pasted itself', () => {
    expect(find('🍰')).toEqual(['🍰'])
    expect(find('\u2764')).toEqual(['\u2764\uFE0F'])
  })
})
