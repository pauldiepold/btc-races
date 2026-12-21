import { describe, it, expect } from 'vitest'
import { commentActionMenuItems } from '~~/shared/utils/comment-actions'

describe('commentActionMenuItems', () => {
  it('behält Reihenfolge und liefert Label und Icon je Aktion', () => {
    const items = commentActionMenuItems([{ kind: 'edit' }, { kind: 'copy' }])
    expect(items.map(i => [i.kind, i.label, i.icon])).toEqual([
      ['edit', 'Bearbeiten', 'i-ph-pencil-simple'],
      ['copy', 'Text kopieren', 'i-ph-copy'],
    ])
  })

  it('markiert Löschen als error, Anheften/Lösen als primary-Icon', () => {
    const [pin, del] = commentActionMenuItems([{ kind: 'pin' }, { kind: 'delete' }])
    expect(del!.color).toBe('error')
    expect(pin!.color).toBeUndefined()
    expect(pin!.iconClass).toBe('text-primary')
  })

  it('deaktiviert Anheften mit Hinweis', () => {
    const [pin] = commentActionMenuItems([{ kind: 'pin', disabledHint: 'max. 3 angeheftet' }])
    expect(pin!.disabled).toBe(true)
    expect(pin!.hint).toBe('max. 3 angeheftet')
  })

  it('lässt aktive Aktionen aktiv', () => {
    expect(commentActionMenuItems([{ kind: 'copy' }])[0]!.disabled).toBe(false)
  })
})
