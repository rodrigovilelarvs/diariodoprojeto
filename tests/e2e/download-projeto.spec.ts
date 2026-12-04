import { test, expect, type Page, type Download } from '@playwright/test'
import JSZip from 'jszip'
import { readFileSync } from 'fs'
import { login } from './helpers'
import { PROJETO_ID, PROJETO_CONCLUIDO_ID, PROJETO_GRANDE_ID, STORAGE_FAKE } from '../../lib/fake-db-test'

// PNG 1x1 válido — serve de "foto" pro PDF e pro ZIP de mídias
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

// As mídias do banco falso apontam pra um host inexistente; aqui ele passa a
// existir: foto e arquivo respondem normalmente, o vídeo responde 404 (pra
// exercitar o caminho "um arquivo falhou, o pacote sai mesmo assim").
async function simularStorage(page: Page) {
  await page.route(`${STORAGE_FAKE}/**`, (route) => {
    const nome = route.request().url().split('/').pop()
    const cors = { 'access-control-allow-origin': '*' }
    if (nome?.endsWith('.png')) return route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1, headers: cors })
    if (nome === 'laudo.txt') return route.fulfill({ status: 200, contentType: 'text/plain', body: 'laudo', headers: cors })
    return route.fulfill({ status: 404, body: 'nao encontrado', headers: cors })
  })
}

async function baixarZip(page: Page, nomeBotao: RegExp) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByRole('button', { name: nomeBotao }).click(),
  ])
  const caminho = await download.path()
  const zip = await JSZip.loadAsync(readFileSync(caminho))
  return { nomeArq: download.suggestedFilename(), zip, entradas: Object.keys(zip.files).filter(n => !zip.files[n].dir).sort() }
}

test('projeto ativo não oferece os downloads em massa', async ({ page }) => {
  await login(page)
  await page.goto(`/projetos/${PROJETO_ID}`)
  await expect(page.getByRole('button', { name: /Lista de tarefas/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Baixar RDOs/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Baixar fotos, vídeos e arquivos/ })).toHaveCount(0)
})

test('projeto concluído baixa todos os RDOs em PDF (rascunho marcado no nome)', async ({ page }) => {
  await login(page)
  await simularStorage(page)
  await page.goto(`/projetos/${PROJETO_CONCLUIDO_ID}`)

  const { nomeArq, zip, entradas } = await baixarZip(page, /Baixar RDOs/)

  expect(nomeArq).toBe('RDOs_Obra-Concluida-E2E.zip')
  expect(entradas).toEqual([
    'RDO_0001_Obra-Concluida-E2E.pdf',
    'RDO_0002_Obra-Concluida-E2E.pdf',
    'RDO_0003_Obra-Concluida-E2E_RASCUNHO.pdf',
  ])
  // Cada arquivo é um PDF de verdade
  for (const nome of entradas) {
    const cabecalho = (await zip.files[nome].async('string')).slice(0, 5)
    expect(cabecalho).toBe('%PDF-')
  }
  await expect(page.getByText('3 RDO(s) baixados em .zip!')).toBeVisible()
})

test('lista de RDOs: baixa em .zip os RDOs do projeto no período escolhido; sem projeto o lote fica desligado', async ({ page }) => {
  await login(page)
  await simularStorage(page)
  await page.goto('/rdos')
  await expect(page.getByTestId('baixar-lote')).toBeDisabled()

  await page.goto(`/rdos?projetoId=${PROJETO_CONCLUIDO_ID}`)
  const botao = page.getByTestId('baixar-lote')
  await expect(botao).toContainText('· 3')
  await expect(async () => {
    await page.getByLabel('Período: de').fill('2026-08-11')
    await page.getByLabel('Período: até').fill('2026-08-12')
    await expect(botao).toContainText('· 2', { timeout: 1500 })
  }).toPass({ timeout: 20_000 })
  page.once('dialog', d => d.accept())
  const { nomeArq, entradas } = await baixarZip(page, /Baixar RDOs \(ZIP\)/)
  expect(nomeArq).toBe('RDOs_Obra-Concluida-E2E_2026-08-11_a_2026-08-12.zip')
  expect(entradas).toEqual(['RDO_0002_Obra-Concluida-E2E.pdf', 'RDO_0003_Obra-Concluida-E2E_RASCUNHO.pdf'])

  // o status também vale: só os aprovados
  await page.locator('select').filter({ has: page.locator('option[value="APROVADO"]') }).selectOption('APROVADO')
  await expect(botao).toContainText('· 1')
  // o download individual continua na linha
  await expect(page.getByRole('button', { name: /PDF/ }).first()).toBeVisible()
})

test('lista de RDOs com vários projetos marcados: soma os RDOs e baixa um .zip com uma pasta por projeto', async ({ page }) => {
  await login(page)
  await simularStorage(page)
  await page.goto(`/rdos?projetoIds=${PROJETO_CONCLUIDO_ID},${PROJETO_GRANDE_ID}`)
  const botao = page.getByTestId('baixar-lote')
  await expect(botao).toContainText('· 4')   // 3 de um projeto + 1 do outro
  const campo = page.getByTestId('seletor-projetos')
  await expect(campo).toHaveValue('2 projetos selecionados')
  await expect(page.getByText('Filtrado por: 2 projetos')).toBeVisible()

  let pergunta = ''
  page.once('dialog', d => { pergunta = d.message(); return d.accept() })
  const { nomeArq, entradas } = await baixarZip(page, /Baixar RDOs \(ZIP\)/)
  expect(pergunta).toContain('4 RDO(s) de 2 projetos')
  expect(nomeArq).toBe('RDOs_2-projetos.zip')
  expect(entradas).toEqual([
    'Obra-Concluida-E2E/RDO_0001_Obra-Concluida-E2E.pdf',
    'Obra-Concluida-E2E/RDO_0002_Obra-Concluida-E2E.pdf',
    'Obra-Concluida-E2E/RDO_0003_Obra-Concluida-E2E_RASCUNHO.pdf',
    'Obra-Grande-E2E/RDO_0001_Obra-Grande-E2E.pdf',
  ])

  // desmarcar um deixa só o outro
  await campo.click()
  await page.getByRole('option', { name: 'Obra Grande E2E' }).click()
  await campo.press('Escape')
  await expect(botao).toContainText('· 3')
  // limpar o filtro volta para todos os projetos (e o lote fica desligado)
  await page.getByRole('button', { name: 'Limpar filtro de projeto' }).click()
  await expect(campo).toHaveValue('Todos os projetos')
  await expect(botao).toBeDisabled()
})

test('projeto concluído baixa fotos, vídeos e arquivos em pastas por dia, avisando o que falhou', async ({ page }) => {
  await login(page)
  await simularStorage(page)
  await page.goto(`/projetos/${PROJETO_CONCLUIDO_ID}`)

  const { nomeArq, zip, entradas } = await baixarZip(page, /Baixar fotos, vídeos e arquivos/)

  expect(nomeArq).toBe('Midias_Obra-Concluida-E2E.zip')
  // Mesmo nome (foto.png) em dois dias — cada um na sua pasta, sem sobrescrever
  expect(entradas).toEqual([
    '2026-08-10/foto.png',
    '2026-08-10/laudo.txt',
    '2026-08-11/foto.png',
    'ARQUIVOS_NAO_BAIXADOS.txt',
  ])
  // O vídeo que deu 404 não entra, mas fica registrado no relatório de falhas
  const relatorio = await zip.files['ARQUIVOS_NAO_BAIXADOS.txt'].async('string')
  expect(relatorio).toContain('quebrado.mp4')
  expect(relatorio).toContain('HTTP 404')
  // E o usuário é avisado (não recebe um "sucesso" enganoso)
  await expect(page.getByText(/3 arquivo\(s\) baixados, mas 1 não puderam ser baixados/)).toBeVisible()
})

test('projeto com muitas mídias é dividido em partes .zip (a pasta do dia se repete nas partes)', async ({ page }) => {
  await login(page)
  await simularStorage(page)
  await page.goto(`/projetos/${PROJETO_GRANDE_ID}`)

  // Limite de ~20 bytes por parte (ver playwright.config.ts): as 7 fotos vêm em
  // duas ondas de download (5 + 2) e a primeira já enche a parte 1.
  const baixados: Download[] = []
  page.on('download', d => baixados.push(d))
  await page.getByRole('button', { name: /Baixar fotos, vídeos e arquivos/ }).click()
  await expect.poll(() => baixados.length, { timeout: 60_000 }).toBe(2)

  const partes = await Promise.all(baixados.map(async (d) => {
    const zip = await JSZip.loadAsync(readFileSync(await d.path()))
    return { nome: d.suggestedFilename(), entradas: Object.keys(zip.files).filter(n => !zip.files[n].dir).sort() }
  }))
  partes.sort((a, b) => a.nome.localeCompare(b.nome))

  expect(partes.map(p => p.nome)).toEqual([
    'Midias_Obra-Grande-E2E_parte-01.zip',
    'Midias_Obra-Grande-E2E_parte-02.zip',
  ])
  expect(partes[0].entradas).toEqual(['1', '2', '3', '4', '5'].map(n => `2026-08-20/f${n}.png`))
  expect(partes[1].entradas).toEqual(['6', '7'].map(n => `2026-08-20/f${n}.png`))
  await expect(page.getByText(/Divididos em 2 arquivos .zip/)).toBeVisible()
})

// Na janela "Conteúdo do projeto" dá para escolher o que baixar (qualquer projeto, não só os
// concluídos): marcar item a item ou "Selecionar tudo", e baixar só o marcado.
async function abrirConteudo(page: Page, cartao: string) {
  const card = page.getByText(cartao, { exact: true }).first()
  await expect(async () => {
    await card.click()
    await expect(page.getByText('Conteúdo do projeto')).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 20_000 })
}

test('nas fotos, baixa só as marcadas ou tudo com "Selecionar tudo"', async ({ page }) => {
  await login(page)
  await simularStorage(page)
  await page.goto(`/projetos/${PROJETO_CONCLUIDO_ID}`)
  await abrirConteudo(page, 'Fotos')

  const baixar = page.getByRole('button', { name: /Baixar selecionados/ })
  await expect(baixar).toBeDisabled()

  // só uma foto marcada
  await page.getByLabel(/Selecionar foto.png \(RDO #0002\)/).check()
  await expect(page.getByText('1 item selecionado')).toBeVisible()
  let r = await baixarZip(page, /Baixar selecionados \(1\)/)
  expect(r.entradas).toEqual(['2026-08-11/foto.png'])

  // selecionar tudo: as duas fotos
  await page.getByRole('button', { name: /Selecionar tudo \(2\)/ }).click()
  await expect(page.getByText('2 itens selecionados')).toBeVisible()
  r = await baixarZip(page, /Baixar selecionados \(2\)/)
  expect(r.entradas).toEqual(['2026-08-10/foto.png', '2026-08-11/foto.png'])

  // limpar seleção volta ao começo
  await page.getByRole('button', { name: 'Limpar seleção' }).click()
  await expect(baixar).toBeDisabled()
})

test('nos vídeos também dá para selecionar e baixar', async ({ page }) => {
  await login(page)
  await simularStorage(page)
  await page.goto(`/projetos/${PROJETO_CONCLUIDO_ID}`)
  await abrirConteudo(page, 'Vídeos')
  await expect(page.getByRole('button', { name: /Selecionar tudo \(1\)/ })).toBeVisible()
  await page.getByRole('button', { name: /Selecionar tudo \(1\)/ }).click()
  await expect(page.getByRole('button', { name: /Baixar selecionados \(1\)/ })).toBeEnabled()
})
