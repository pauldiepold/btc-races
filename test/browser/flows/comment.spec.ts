import { eventPath, expect, test, visit } from '../harness.ts'

test('Einen Kommentar schreiben, er steht im Chat', async ({ openAs }) => {
  const text = 'Ich bringe Kuchen mit.'
  const page = await openAs('cem')
  await visit(page, eventPath('training'))
  await page.getByRole('link', { name: /Kommentare/ }).click()

  const field = page.getByRole('textbox', { name: 'Kommentar' })
  await field.fill(text)
  await page.getByRole('button', { name: 'Kommentar senden' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: text })).toBeVisible()
  await expect(field).toHaveValue('')

  // Ein anderes Mitglied sieht ihn auch
  const other = await openAs('dana')
  await visit(other, `${eventPath('training')}/kommentare`)
  await expect(other.getByRole('listitem').filter({ hasText: text })).toBeVisible()
})
