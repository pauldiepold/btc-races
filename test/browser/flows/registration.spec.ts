import { EVENTS, expect, test, visit } from '../harness.ts'

test('Bei einem Event anmelden und wieder abmelden', async ({ openAs }) => {
  const page = await openAs('bea')
  await visit(page, '/')
  await page.getByRole('link', { name: EVENTS.ladvEmpty.name }).click()
  await expect(page.getByRole('heading', { level: 1, name: EVENTS.ladvEmpty.name })).toBeVisible()

  const bar = page.getByRole('region', { name: 'Deine Anmeldung' })
  await bar.getByRole('button', { name: 'Anmelden' }).click()

  const register = page.getByRole('dialog', { name: 'Anmelden' })
  // Die Fläche der ganzen Zeile gehört dem Label und liegt über Checkbox und Text.
  await register.locator('label').filter({ hasText: '1.500 m' }).click()
  await expect(register.getByRole('checkbox', { name: '1.500 m' })).toBeChecked()
  await register.getByRole('button', { name: 'Anmelden' }).click()
  await expect(register).toBeHidden()
  await expect(bar).toContainText('Angemeldet · 1.500 m')

  // Auch nach dem Neuladen, also wirklich gespeichert
  await visit(page, page.url())
  await bar.getByRole('button', { name: 'Ändern' }).click()

  const change = page.getByRole('dialog', { name: 'Anmeldung ändern' })
  await change.getByRole('button', { name: 'Abmelden' }).click()
  await expect(change).toBeHidden()
  await expect(bar).toContainText('Abgemeldet')

  await visit(page, page.url())
  await expect(bar.getByRole('button', { name: 'Neu anmelden' })).toBeVisible()
})
