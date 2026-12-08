import { test, expect } from '@playwright/test'
import { login } from './helpers'
import { LEITOR_EMAIL } from '../../lib/fake-db-test'

// Sem a permissão "Ver relatórios" o item some do menu e do cartão do projeto; pelo endereço, só o aviso.

test('com a permissão, o menu e o cartão do projeto levam a Relatórios', async ({ page }) => {
  await login(page)
  await expect(page.locator('.sb').getByRole('link', { name: 'Relatórios' })).toBeVisible()
  await expect(async () => {
    await page.getByTitle('Mais ações').first().click()
    await expect(page.locator('.cm-opt', { hasText: 'Relatório' })).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 15_000 })
})

test('sem a permissão, Relatórios some do menu e do cartão do projeto', async ({ page }) => {
  await login(page, LEITOR_EMAIL)
  await expect(page.locator('.sb').getByRole('link', { name: 'Lista de RDOs' })).toBeVisible()
  await expect(page.locator('.sb').getByRole('link', { name: 'Relatórios' })).toHaveCount(0)
  await expect(async () => {
    await page.getByTitle('Mais ações').first().click()
    await expect(page.locator('.cm-opt', { hasText: 'Editar' })).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 15_000 })
  await expect(page.locator('.cm-opt', { hasText: 'Relatório' })).toHaveCount(0)

  await page.goto('/relatorios')
  await expect(page.getByText('Você não tem permissão para ver relatórios.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exportar PDF' })).toHaveCount(0)
})
