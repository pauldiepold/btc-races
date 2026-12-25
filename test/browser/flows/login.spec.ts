import { expect, loginLinkFromMail, PEOPLE, test, visit } from '../harness.ts'

test('Login per Link führt zur ursprünglich gewünschten Seite', async ({ openAs }) => {
  const page = await openAs('guest')
  await visit(page, '/anmeldungen')
  await expect(page).toHaveURL('/?redirect=/anmeldungen')
  await expect(page.getByText('Logge dich ein, dann geht es direkt weiter.')).toBeVisible()

  await page.getByRole('textbox', { name: /E-Mail-Adresse/ }).fill(PEOPLE.fatma.email)
  await page.getByRole('button', { name: 'Login-Link schicken' }).click()
  await expect(page.getByRole('heading', { name: 'Schau in dein Postfach' })).toBeVisible()

  await visit(page, await loginLinkFromMail('fatma'))
  await expect(page).toHaveURL('/anmeldungen')
  await expect(page.getByRole('heading', { name: 'Meine Anmeldungen' })).toBeVisible()
})
