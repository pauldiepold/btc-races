import { describe, expect, it } from 'vitest'
import { markdownToLine, renderMarkdown } from '../../../../shared/utils/markdown'

describe('renderMarkdown', () => {
  it('renders bold text', () => {
    expect(renderMarkdown('**fett**')).toContain('<strong>fett</strong>')
  })

  it('renders italic text', () => {
    expect(renderMarkdown('*kursiv*')).toContain('<em>kursiv</em>')
  })

  it('renders an unordered list', () => {
    const html = renderMarkdown('- eins\n- zwei')
    expect(html).toContain('<ul>')
    expect(html).toContain('<li>eins</li>')
    expect(html).toContain('<li>zwei</li>')
  })

  it('renders an ordered list', () => {
    const html = renderMarkdown('1. eins\n2. zwei')
    expect(html).toContain('<ol>')
    expect(html).toContain('<li>eins</li>')
  })

  it('renders a link with the visible text', () => {
    const html = renderMarkdown('[BTC](https://berlin-track-club.de)')
    expect(html).toContain('href="https://berlin-track-club.de"')
    expect(html).toContain('>BTC</a>')
  })

  it('opens links in a new tab safely', () => {
    const html = renderMarkdown('[BTC](https://berlin-track-club.de)')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  it('renders inline code', () => {
    expect(renderMarkdown('Nutze `pnpm dev`')).toContain('<code>pnpm dev</code>')
  })

  it('renders a fenced code block', () => {
    const html = renderMarkdown('```\nconst x = 1\n```')
    expect(html).toContain('<pre>')
    expect(html).toContain('<code>const x = 1\n</code>')
  })
})

describe('renderMarkdown — line breaks and pasted addresses', () => {
  it('shows a single line break as a new line', () => {
    expect(renderMarkdown('Erst einlaufen\ndann Bahn')).toContain('Erst einlaufen<br>\ndann Bahn')
  })

  it('links a pasted address with protocol and opens it in a new tab', () => {
    const html = renderMarkdown('Infos: https://example.com/lauf?x=1.')
    expect(html).toContain('<a href="https://example.com/lauf?x=1" target="_blank" rel="noopener noreferrer">https://example.com/lauf?x=1</a>.')
  })

  it.each([
    'gemacht.Am Montag',
    'Infos auf berlin-track-club.de',
    'Siehe www.example.com',
    'Datei unter //example.com/a',
    'Schreib an vorstand@example.com',
  ])('leaves "%s" as plain text', (text) => {
    expect(renderMarkdown(text)).not.toContain('<a ')
  })

  it('does not link a pasted javascript: address', () => {
    expect(renderMarkdown('javascript:alert(1)')).not.toContain('<a ')
  })
})

describe('renderMarkdown — XSS sanitization', () => {
  it('neutralizes a raw script tag', () => {
    const html = renderMarkdown('<script>alert(1)</script>')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('</script>')
  })

  it('does not turn a javascript: URL into a clickable link', () => {
    const html = renderMarkdown('[klick](javascript:alert(1))').toLowerCase()
    expect(html).not.toContain('<a ')
    expect(html).not.toContain('href="javascript:')
  })

  it('neutralizes an img tag with an onerror handler', () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)">')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('onerror="')
  })

  it('neutralizes an iframe tag', () => {
    const html = renderMarkdown('<iframe src="https://evil.example"></iframe>')
    expect(html).not.toContain('<iframe')
    expect(html).not.toContain('</iframe>')
  })

  it('neutralizes embedded style and event attributes on a raw tag', () => {
    const html = renderMarkdown(
      '<div style="position:fixed" onclick="alert(1)">text</div>',
    )
    expect(html).not.toContain('<div')
    expect(html).not.toContain('onclick="')
    expect(html).not.toContain('style="')
  })
})

describe('markdownToLine', () => {
  it('drops the formatting and keeps the text', () => {
    expect(markdownToLine('**Treffpunkt** ist _um_ `18:30` am [Stadion](https://example.com)'))
      .toBe('Treffpunkt ist um 18:30 am Stadion')
  })

  it('adds no spaces around formatted parts of a word', () => {
    expect(markdownToLine('Um **18:30**, nicht 19:00 (**wichtig**)')).toBe('Um 18:30, nicht 19:00 (wichtig)')
  })

  it('joins paragraphs, line breaks, headings and lists into one line', () => {
    expect(markdownToLine('# Plan\n\nErst\neinlaufen\n\n- 800 m\n- 1.500 m')).toBe('Plan Erst einlaufen 800 m 1.500 m')
  })

  it('shows pasted addresses as text on one line', () => {
    expect(markdownToLine('Anmeldung:\nhttps://example.com/lauf\nbis Freitag'))
      .toBe('Anmeldung: https://example.com/lauf bis Freitag')
  })

  it('keeps raw HTML and special characters as plain text', () => {
    expect(markdownToLine('a < b & <b>c</b>')).toBe('a < b & <b>c</b>')
  })

  it('keeps the text of code blocks', () => {
    expect(markdownToLine('```\neins\nzwei\n```')).toBe('eins zwei')
  })
})
