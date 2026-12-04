import { test, expect, type APIRequestContext } from '@playwright/test'
import { apiComo, login } from './helpers'
import { PROJETO_ID, RDO_ANTERIOR_ID, LEITOR_EMAIL } from '../../lib/fake-db-test'
import { custoDaLinha, horasNoturnas, limparCampoCadastro, mesmaFuncao, nomeComposto, normalizarTipoHora, pessoasDistintas } from '../../lib/homem-hora'
import { infoDoDia } from '../../lib/feriados'
import { calcMoHH } from '../../lib/rdo-display'
import { agruparPorRdo, agruparPorSemana, atalhosDePeriodo, celulaCsv, montarCsv, numeroCsv, semanaDoDia } from '../../lib/horas-relatorio'
import { filtroIdDeProjetos, projetosDaConsulta } from '../../lib/filtro-projetos'
import { readFileSync } from 'node:fs'

// Modalidade "por homem-hora" (H/H): o projeto é medido por horas trabalhadas, e não por % das atividades.
// Cada linha de mão de obra tem hora normal ou extra (com o % de acréscimo: domingo/feriado 100%, sábado
// 75%...), a função pode ter valor da hora, o projeto pode ter um saldo de horas contratadas (abatido pelos
// RDOs APROVADOS; sem saldo, só soma) e o relatório "Horas por dia" mostra sábados, domingos e feriados.
// Não há cadastro de feriados: um dia de semana com hora extra de 100% é tratado como feriado.
// Ver lib/homem-hora.ts, lib/feriados.ts, o resumo do projeto e app/api/app/relatorios/horas/route.ts.
//
// Estes testes trocam o projeto de teste (p1) de modalidade durante a execução e o devolvem ao fim.

// ── regras puras ─────────────────────────────────────────────────────────────
test.describe('regras de hora normal/extra e custo (funções puras)', () => {
  test('vários RDOs no dia: cada descrição fica com a mão de obra do próprio RDO', () => {
    const l = (rdoId: string, quem: string) => ({ rdoId, rdo: Number(rdoId), projeto: 'P', quem })
    const g = agruparPorRdo([l('1', 'a'), l('2', 'b'), l('1', 'c')], [{ rdoId: '2', texto: 'pisos' }])
    expect(g.map(x => [x.rdo, x.texto, x.linhas.map(i => i.quem)])).toEqual([[1, '', ['a', 'c']], [2, 'pisos', ['b']]])
  })

  test('planilha: números com vírgula decimal (o Excel brasileiro lê "688.5" como 6885 e "8.5" como data)', () => {
    expect(numeroCsv(8.5)).toBe('8,5')
    expect(numeroCsv(688.5)).toBe('688,5')
    expect(numeroCsv(1234.567)).toBe('1234,57')
    expect(numeroCsv(301)).toBe('301')
    expect(numeroCsv(null)).toBe('')
    expect(celulaCsv(2.25)).toBe('2,25')
    expect(celulaCsv('a;b')).toBe('"a;b"')
    expect(celulaCsv('- montagem')).toBe(' - montagem')   // não vira fórmula no Excel
    expect(celulaCsv('=1+1')).toBe(' =1+1')
    expect(celulaCsv('-5,5')).toBe('-5,5')
    expect(montarCsv([['Horas', 7.5], ['x', null]])).toBe('\uFEFFHoras;7,5\r\nx;')
  })

  test('cadastro H/H: nome e função separados formam o texto "NOME - FUNÇÃO"', () => {
    expect(nomeComposto('FABIO OLIVEIRA', 'SOLDADOR')).toBe('FABIO OLIVEIRA - SOLDADOR')
    expect(limparCampoCadastro('  Fabio   Oliveira ')).toBe('Fabio Oliveira')
    expect(limparCampoCadastro('Op. - Munck')).toBe('Op. Munck')   // o hífen com espaços é o separador: não pode aparecer dentro de um campo
    expect(mesmaFuncao('Soldador', ' soldador ')).toBe(true)
    expect(mesmaFuncao('Soldador', 'Caldeireiro')).toBe(false)
    expect(mesmaFuncao(null, 'Soldador')).toBe(false)
  })

  test('semanas de segunda a domingo, subtotal por semana e atalhos de período', () => {
    expect(semanaDoDia('2027-11-07')).toEqual({ inicio: '2027-11-01', fim: '2027-11-07' })   // domingo fecha a semana
    expect(semanaDoDia('2027-11-08')).toEqual({ inicio: '2027-11-08', fim: '2027-11-14' })   // segunda abre outra
    const dia = (data: string, normais: number, extras: number, valor: number | null) => ({ data, normais, extras, noturnas: 0, total: normais + extras, valor })
    const semanas = agruparPorSemana([dia('2027-11-05', 8, 0, 100), dia('2027-11-07', 0, 4, null), dia('2027-11-09', 8, 2, 50.5)])
    expect(semanas).toHaveLength(2)
    expect(semanas[0]).toMatchObject({ inicio: '2027-11-01', fim: '2027-11-07', normais: 8, extras: 4, total: 12, valor: 100 })
    expect(semanas[1]).toMatchObject({ inicio: '2027-11-08', total: 10, valor: 50.5 })
    const a = Object.fromEntries(atalhosDePeriodo('2027-03-15').map(x => [x.id, x]))
    expect(a['este-mes']).toMatchObject({ inicio: '2027-03-01', fim: '2027-03-15' })
    expect(a['mes-passado']).toMatchObject({ inicio: '2027-02-01', fim: '2027-02-28' })
    expect(a['7-dias']).toMatchObject({ inicio: '2027-03-09', fim: '2027-03-15' })
    expect(a['30-dias']).toMatchObject({ inicio: '2027-02-14', fim: '2027-03-15' })
  })

  test('hora extra sem percentual válido vira 50%; normal não tem percentual', () => {
    expect(normalizarTipoHora('NORMAL', 100)).toEqual({ tipoHora: 'NORMAL', percentualExtra: null })
    expect(normalizarTipoHora(undefined, 50)).toEqual({ tipoHora: 'NORMAL', percentualExtra: null })
    expect(normalizarTipoHora('EXTRA', 100)).toEqual({ tipoHora: 'EXTRA', percentualExtra: 100 })
    expect(normalizarTipoHora('EXTRA', null)).toEqual({ tipoHora: 'EXTRA', percentualExtra: 50 })
    expect(normalizarTipoHora('EXTRA', 0)).toEqual({ tipoHora: 'EXTRA', percentualExtra: 50 })
    expect(normalizarTipoHora('EXTRA', 900)).toEqual({ tipoHora: 'EXTRA', percentualExtra: 50 })
  })

  test('intervalo só é descontado da linha que atravessa o meio-dia (sexta dividida às 16h)', () => {
    expect(calcMoHH('07:00', '17:00', 1, 1, true)).toBe(9)   // dia inteiro, como sempre
    expect(calcMoHH('07:00', '16:00', 1, 1, true)).toBe(8)   // parte normal da sexta
    expect(calcMoHH('16:00', '17:00', 1, 2, true)).toBe(2)   // parte extra: 1h × 2 pessoas, sem intervalo
    expect(calcMoHH('16:00', '17:00', 1, 1)).toBe(0)  // regra antiga (avanço) não muda: sempre desconta
  })

  test('adicional noturno: horas entre 22h e 05h pela entrada e saída (vira o dia, por pessoa)', () => {
    expect(horasNoturnas('07:00', '17:00')).toBe(0)
    expect(horasNoturnas('17:00', '22:00')).toBe(0)
    expect(horasNoturnas('17:00', '23:30')).toBe(1.5)
    expect(horasNoturnas('22:00', '05:00')).toBe(7)
    expect(horasNoturnas('20:00', '06:00')).toBe(7)        // 22h–24h + 00h–05h
    expect(horasNoturnas('20:00', '06:00', 3)).toBe(21)    // × pessoas
    expect(horasNoturnas('00:00', '04:00')).toBe(4)
    expect(horasNoturnas('04:00', '07:00')).toBe(1)
    expect(horasNoturnas('19:00', '19:00')).toBe(0)
  })

  test('pessoas distintas: quem tem hora normal e extra no mesmo dia conta uma vez', () => {
    expect(pessoasDistintas([{ funcaoNome: 'A - SOLDADOR', quantidade: 1 }, { funcaoNome: 'A - SOLDADOR', quantidade: 1 }])).toBe(1)
    expect(pessoasDistintas([{ funcaoNome: 'A - SOLDADOR', quantidade: 1 }, { funcaoNome: 'B - AJUDANTE', quantidade: 1 }])).toBe(2)
    expect(pessoasDistintas([{ funcaoNome: 'SOLDADOR', quantidade: 3 }, { funcaoNome: 'SOLDADOR', quantidade: 2 }])).toBe(3)
    expect(pessoasDistintas([])).toBe(0)
  })

  test('custo = horas × valor da hora × (1 + acréscimo da extra); sem valor da hora, não há custo', () => {
    expect(custoDaLinha(8, 50, 'NORMAL', null)).toBe(400)
    expect(custoDaLinha(8, 50, 'EXTRA', 100)).toBe(800)
    expect(custoDaLinha(4, 50, 'EXTRA', 50)).toBe(300)
    expect(custoDaLinha(8, null, 'NORMAL', null)).toBeNull()
    // adicional noturno de 20% só sobre as horas noturnas; na hora extra, sobre o valor já com o acréscimo
    expect(custoDaLinha(8, 50, 'NORMAL', null, 4)).toBe(440)      // 400 + 4h × 50 × 20%
    expect(custoDaLinha(8, 50, 'EXTRA', 100, 4)).toBe(880)        // 800 + 4h × 50 × 2 × 20%
  })

  test('calendário: o sistema só distingue sábado e domingo (tipo da hora e % da extra são de quem preenche)', () => {
    expect(infoDoDia('2027-10-17').tipo).toBe('DOMINGO')
    expect(infoDoDia('2027-10-16').tipo).toBe('SABADO')
    expect(infoDoDia('2027-10-19').tipo).toBe('UTIL')
  })
})

// ── utilitários dos testes de API ────────────────────────────────────────────
type Linha = { funcaoNome: string; funcaoCadastroId?: string; quantidade: number; horaEntrada: string; horaSaida: string; totalHH: number; tipoHora?: string; percentualExtra?: number | null }
const linha = (totalHH: number, extra: Partial<Linha> = {}): Linha => ({ funcaoNome: 'Soldador HH', quantidade: 1, horaEntrada: '07:00', horaSaida: '17:00', totalHH, ...extra })

async function configurarProjeto(admin: APIRequestContext, dados: object) {
  expect((await admin.patch(`/api/app/projetos/${PROJETO_ID}`, { data: dados })).status()).toBe(200)
}
async function configurarAssinaturas(admin: APIRequestContext, dados: object) {
  expect((await admin.patch(`/api/app/projetos/${PROJETO_ID}/assinaturas`, { data: dados })).status()).toBe(200)
}
async function criarRdo(admin: APIRequestContext, data: string, linhas: Linha[]) {
  const criado = await admin.post('/api/app/rdos', { data: { projetoId: PROJETO_ID, data, copiarAnterior: false } })
  expect(criado.status()).toBe(201)
  const { id } = await criado.json()
  expect((await admin.patch(`/api/app/rdos/${id}`, { data: { maoDeObra: linhas } })).status()).toBe(200)
  return id as string
}
async function aprovar(admin: APIRequestContext, id: string) {
  expect((await admin.post(`/api/app/rdos/${id}/enviar`, { data: {} })).status()).toBe(200)
  const r = await admin.post(`/api/app/rdos/${id}/aprovar`, { data: { aprovado: true } })
  expect(r.status()).toBe(200)
  expect((await r.json()).todosAssinaram).toBe(true)
}
const resumoHH = async (api: APIRequestContext) => (await (await api.get(`/api/app/projetos/${PROJETO_ID}/resumo`)).json()).hh as Record<string, number | null>

async function voltarParaAvanco(admin: APIRequestContext) {
  await admin.patch(`/api/app/projetos/${PROJETO_ID}`, { data: { modalidade: 'AVANCO', hhContratado: null } })
  await admin.patch(`/api/app/projetos/${PROJETO_ID}/assinaturas`, { data: { assinaturaModo: 'ABERTA', assinante1Id: null, assinante2Id: null, assinante3Id: null } })
}

// ── fluxo completo pela API ──────────────────────────────────────────────────
test('horas normais/extras, valor da hora, saldo do contrato e relatório por dia (só aprovados)', async ({ playwright }) => {
  const admin = await apiComo(playwright)
  const leitor = await apiComo(playwright, LEITOR_EMAIL)
  try {
    await configurarAssinaturas(admin, { assinaturaModo: 'DEFINIDA', assinante1Id: 'admin1', assinante2Id: null, assinante3Id: null })
    await configurarProjeto(admin, { modalidade: 'HOMEM_HORA', hhContratado: 100 })

    // valor da hora da função: quem gerencia projetos define e vê; quem não, nem recebe o campo
    const nova = await admin.post('/api/app/funcoes', { data: { nome: 'Soldador HH', categoria: 'DIRETA', valorHora: 50 } })
    expect([200, 201]).toContain(nova.status())
    const funcaoId = (await nova.json()).id as string
    const doAdmin = (await (await admin.get('/api/app/funcoes')).json()).find((f: { nome: string }) => f.nome === 'Soldador HH')
    expect(doAdmin.valorHora).toBe(50)
    const doLeitor = (await (await leitor.get('/api/app/funcoes')).json()).find((f: { nome: string }) => f.nome === 'Soldador HH')
    expect(doLeitor).toBeTruthy()
    expect(doLeitor.valorHora).toBeUndefined()

    const antes = await resumoHH(admin)
    expect(antes.contratado).toBe(100)

    // RDO de DOMINGO: 16h normais + 8h extras 100% + 4h extras sem % informado (vira 50%)
    const domingo = await criarRdo(admin, '2027-10-17', [
      linha(16, { funcaoCadastroId: funcaoId, tipoHora: 'NORMAL' }),
      linha(8, { funcaoCadastroId: funcaoId, tipoHora: 'EXTRA', percentualExtra: 100 }),
      linha(4, { funcaoCadastroId: funcaoId, tipoHora: 'EXTRA', percentualExtra: null }),
    ])
    const lido = await (await admin.get(`/api/app/rdos/${domingo}`)).json()
    expect(lido.projeto.modalidade).toBe('HOMEM_HORA')
    expect(lido.maoDeObra.map((m: { tipoHora: string; percentualExtra: number | null }) => [m.tipoHora, m.percentualExtra]))
      .toEqual([['NORMAL', null], ['EXTRA', 100], ['EXTRA', 50]])
    // o RDO não traz o valor da hora da função (informação financeira)
    expect(JSON.stringify(lido.maoDeObra)).not.toContain('valorHora"')

    // RDO de TERÇA com 10h de hora extra 100% (feriado) e 8h normais
    const feriado = await criarRdo(admin, '2027-10-19', [
      linha(8, { funcaoCadastroId: funcaoId, tipoHora: 'NORMAL' }),
      linha(10, { funcaoCadastroId: funcaoId, tipoHora: 'EXTRA', percentualExtra: 100 }),
    ])

    // enquanto não aprovados, não entram na medição (relatório padrão) nem abatem o saldo
    const dia = (r: { dias: Array<{ data: string }> }, d: string) => r.dias.find(x => x.data === d)
    const periodo = 'dataInicio=2027-10-01&dataFim=2027-10-31'
    const pendente = await (await admin.get(`/api/app/relatorios/horas?projetoId=${PROJETO_ID}&${periodo}`)).json()
    expect(dia(pendente, '2027-10-17')).toBeUndefined()
    expect(dia(pendente, '2027-10-19')).toBeUndefined()
    const todos = await (await admin.get(`/api/app/relatorios/horas?projetoId=${PROJETO_ID}&${periodo}&status=TODOS`)).json()
    expect(dia(todos, '2027-10-17')).toBeTruthy()
    expect((await resumoHH(admin)).aprovadas).toBe(antes.aprovadas)

    await aprovar(admin, domingo)
    await aprovar(admin, feriado)

    // saldo: abate as horas aprovadas (28 + 18 = 46); sem contrato cadastrado só somaria
    const depois = await resumoHH(admin)
    expect(depois.contratado).toBe(100)
    expect(Number(depois.aprovadas) - Number(antes.aprovadas)).toBe(46)
    expect(Number(depois.extras) - Number(antes.extras)).toBe(22)
    expect(Number(depois.normais) - Number(antes.normais)).toBe(24)
    expect(depois.saldo).toBe(100 - Number(depois.aprovadas))
    // custo: 16×50 + 8×50×2 + 4×50×1,5 + 8×50 + 10×50×2 = 3.300 (a 50/h)
    expect(Number(depois.valor ?? 0) - Number(antes.valor ?? 0)).toBe(3300)
    // quem não gerencia projetos nem vê relatórios não recebe valores
    expect((await resumoHH(leitor)).valor).toBeNull()
    expect((await leitor.get(`/api/app/relatorios/horas?projetoId=${PROJETO_ID}&${periodo}`)).status()).toBe(403)

    // relatório por dia
    const rel = await (await admin.get(`/api/app/relatorios/horas?projetoId=${PROJETO_ID}&${periodo}`)).json()
    const d17 = dia(rel, '2027-10-17') as unknown as { tipoDia: string; normais: number; extras: number; total: number; valor: number; linhas: unknown[] }
    expect(d17).toMatchObject({ tipoDia: 'DOMINGO', normais: 16, extras: 12, total: 28, valor: 1900 })
    expect(d17.linhas).toHaveLength(3)
    const d19 = dia(rel, '2027-10-19') as unknown as { tipoDia: string; normais: number; extras: number; total: number; valor: number }
    expect(d19).toMatchObject({ tipoDia: 'FERIADO', normais: 8, extras: 10, total: 18, valor: 1400 })
    expect(rel.totais.domingos).toBeGreaterThanOrEqual(28)
    expect(rel.totais.feriados).toBeGreaterThanOrEqual(18)

    // a lista de projetos mostra as horas aprovadas no lugar do avanço
    const lista = (await (await admin.get('/api/app/projetos')).json()) as Array<{ id: string; modalidade: string; hhContratado: number; hhConsumido: number }>
    const p1 = lista.find(p => p.id === PROJETO_ID)!
    expect(p1).toMatchObject({ modalidade: 'HOMEM_HORA', hhContratado: 100 })
    expect(p1.hhConsumido).toBe(Number(depois.aprovadas))
  } finally {
    await voltarParaAvanco(admin)
  }
  await leitor.dispose(); await admin.dispose()
})

test('projeto sem horas contratadas: só soma, sem saldo', async ({ playwright }) => {
  const admin = await apiComo(playwright)
  try {
    await configurarProjeto(admin, { modalidade: 'HOMEM_HORA', hhContratado: null })
    const hh = await resumoHH(admin)
    expect(hh.contratado).toBeNull()
    expect(hh.saldo).toBeNull()
    expect(typeof hh.aprovadas).toBe('number')
  } finally {
    await voltarParaAvanco(admin)
  }
  await admin.dispose()
})

test('projeto por avanço não traz o bloco de homem-hora e valida a modalidade', async ({ playwright }) => {
  const admin = await apiComo(playwright)
  const r = await (await admin.get(`/api/app/projetos/${PROJETO_ID}/resumo`)).json()
  expect(r.hh).toBeUndefined()
  expect(r.projeto.modalidade).toBe('AVANCO')
  expect((await admin.patch(`/api/app/projetos/${PROJETO_ID}`, { data: { modalidade: 'OUTRA' } })).status()).toBe(400)
  expect((await admin.patch(`/api/app/projetos/${PROJETO_ID}`, { data: { hhContratado: -5 } })).status()).toBe(400)
  await admin.dispose()
})

// ── telas ────────────────────────────────────────────────────────────────────
test('RDO de projeto por homem-hora: tipo de hora por linha, sem % de atividades, aviso de fim de semana', async ({ page, playwright }) => {
  const admin = await apiComo(playwright)
  try {
    await configurarProjeto(admin, { modalidade: 'HOMEM_HORA' })
    const domingo = await criarRdo(admin, '2027-10-24', [linha(9, { tipoHora: 'EXTRA', percentualExtra: 100 })]) // domingo

    await login(page)
    await page.goto(`/rdos/${domingo}`)
    const tipo = page.getByLabel('Tipo de hora').first()
    await expect(tipo).toBeVisible()
    await expect(tipo).toHaveValue('100')
    await expect(page.getByRole('button', { name: 'Adicionar atividade' })).toHaveCount(0)
    await expect(page.getByText('Atividades executadas (observações)')).toBeVisible()
    await expect(page.getByTestId('aviso-dia-hh')).toContainText('domingo')

    // trocar para hora normal / outro percentual
    await tipo.selectOption('NORMAL')
    await expect(tipo).toHaveValue('NORMAL')
    await tipo.selectOption('75')
    await expect(tipo).toHaveValue('75')
    await expect(page.getByLabel('Percentual da hora extra')).toHaveCount(0)
    await tipo.selectOption('OUTRO')
    const livre = page.getByLabel('Percentual da hora extra')
    await expect(livre).toBeVisible()
    // qualquer valor, inclusive os que coincidem com as opções prontas: o campo não some ao digitar
    await livre.fill('75')
    await expect(livre).toBeVisible()
    await livre.fill('120')
    await expect(livre).toHaveValue('120')
    await expect(tipo).toHaveValue('OUTRO')
  } finally {
    await voltarParaAvanco(admin)
    await admin.dispose()
  }
})

test('adicional noturno: aparece no RDO, no relatório por dia e na pasta do projeto', async ({ page, playwright }) => {
  const admin = await apiComo(playwright)
  try {
    await configurarProjeto(admin, { modalidade: 'HOMEM_HORA' })
    // terça-feira, turno da noite: 20:00 às 06:00 = 7 h entre 22h e 05h
    const noite = await criarRdo(admin, '2027-11-09', [linha(10, { horaEntrada: '20:00', horaSaida: '06:00', tipoHora: 'EXTRA', percentualExtra: 75 })])

    const rel = await (await admin.get('/api/app/relatorios/horas?projetoId=' + PROJETO_ID + '&dataInicio=2027-11-09&dataFim=2027-11-09&status=TODOS')).json()
    expect(rel.totais.noturnas).toBe(7)
    expect(rel.dias[0].noturnas).toBe(7)
    expect(rel.dias[0].linhas[0].noturnas).toBe(7)

    await login(page)
    await page.goto(`/rdos/${noite}`)
    await expect(page.getByTestId('selo-noturno')).toContainText('7')
    await expect(page.getByTestId('pill-noturno')).toContainText('7')

    // RDO sem hora na faixa da noite não mostra o selo
    // a mesma pessoa com linha normal e linha extra no dia conta como 1 pessoa no relatório
    const dia = await criarRdo(admin, '2027-11-10', [linha(8), linha(1, { horaEntrada: '17:00', horaSaida: '18:00', tipoHora: 'EXTRA', percentualExtra: 75 })])
    const relDia = await (await admin.get('/api/app/relatorios/horas?projetoId=' + PROJETO_ID + '&dataInicio=2027-11-10&dataFim=2027-11-10&status=TODOS')).json()
    expect(relDia.dias[0].pessoas).toBe(1)
    expect(relDia.dias[0].normais).toBe(8)
    expect(relDia.dias[0].extras).toBe(1)
    await page.goto(`/rdos/${dia}`)
    await expect(page.getByLabel('Tipo de hora').first()).toBeVisible()
    await expect(page.getByTestId('selo-noturno')).toHaveCount(0)
  } finally {
    await voltarParaAvanco(admin)
    await admin.dispose()
  }
})

test('cadastro de mão de obra: Nome e Função separados e valor da hora só em projetos H/H; valor vale para a função', async ({ page, playwright }) => {
  const admin = await apiComo(playwright)
  try {
    // API: nome + função formam o texto exibido; só um dos dois é recusado
    const a = await admin.post('/api/app/funcoes', { data: { pessoa: 'Fabio Teste', funcao: 'Soldador Teste', categoria: 'TERCEIRIZADO', valorHora: 90 } })
    expect(a.status()).toBe(201)
    expect(await a.json()).toMatchObject({ nome: 'Fabio Teste - Soldador Teste', pessoa: 'Fabio Teste', funcao: 'Soldador Teste' })
    const b = await admin.post('/api/app/funcoes', { data: { pessoa: 'Luiz Teste', funcao: 'soldador teste', categoria: 'TERCEIRIZADO' } })
    expect(b.status()).toBe(201)
    expect((await admin.post('/api/app/funcoes', { data: { pessoa: 'Sem Funcao', categoria: 'TERCEIRIZADO' } })).status()).toBe(400)
    const lista = async () => (await (await admin.get('/api/app/funcoes')).json()) as Array<{ id: string; nome: string; pessoa: string | null; valorHora?: number | null }>
    // quem entra numa função que já tem valor herda o valor
    expect((await lista()).find(x => x.nome === 'Luiz Teste - soldador teste')?.valorHora).toBe(90)
    // mudar o valor de um muda para todos da mesma função
    const idA = (await a.json()).id as string
    expect((await admin.patch('/api/app/funcoes/' + idA, { data: { valorHora: 95 } })).status()).toBe(200)
    const aposMudar = (await lista()).filter(x => x.pessoa === 'Fabio Teste' || x.pessoa === 'Luiz Teste')
    expect(aposMudar.map(x => x.valorHora)).toEqual([95, 95])
    // editar nome e função recompõe o texto
    const ed = await admin.patch('/api/app/funcoes/' + idA, { data: { pessoa: 'Fabio T.', funcao: 'Caldeireiro Teste' } })
    expect((await ed.json()).nome).toBe('Fabio T. - Caldeireiro Teste')

    // tela: projeto por H/H mostra Nome + Função e o valor da hora; projeto por avanço, só a função e sem valor
    await configurarProjeto(admin, { modalidade: 'HOMEM_HORA' })
    const rdo = await criarRdo(admin, '2027-11-23', [linha(8)])
    await login(page)
    await page.goto('/rdos/' + rdo)
    await page.getByRole('button', { name: /Adicionar mão de obra/ }).click()
    await expect(page.getByLabel('Nome', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Função', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Valor da hora da nova função')).toBeVisible()
    await expect(page.locator('.modal')).toContainText('Luiz Teste')
    await voltarParaAvanco(admin)
    await page.goto('/rdos/' + RDO_ANTERIOR_ID)
    await page.getByRole('button', { name: /Adicionar mão de obra/ }).click()
    await expect(page.getByPlaceholder('Nova função...')).toBeVisible()
    await expect(page.getByLabel('Nome', { exact: true })).toHaveCount(0)
    await expect(page.getByLabel('Valor da hora da nova função')).toHaveCount(0)
    await expect(page.locator('.modal')).not.toContainText('Luiz Teste')
  } finally {
    await voltarParaAvanco(admin)
    await admin.dispose()
  }
})

test('exportação com vários RDOs no dia: cada descrição vem em cima da mão de obra do seu RDO', async ({ page, playwright }) => {
  const admin = await apiComo(playwright)
  try {
    await configurarProjeto(admin, { modalidade: 'HOMEM_HORA' })
    const descrever = async (id: string, texto: string) => expect((await admin.patch('/api/app/rdos/' + id, { data: { observacoes: texto } })).status()).toBe(200)
    const a = await criarRdo(admin, '2028-03-07', [linha(8, { funcaoNome: 'Ana - Soldadora' })])
    const b = await criarRdo(admin, '2028-03-07', [linha(6, { funcaoNome: 'Bruno - Caldeireiro' })])
    await descrever(a, 'Servico do patamar')
    await descrever(b, 'Servico dos guarda corpos')

    await login(page)
    await page.goto('/relatorios')
    const aba = page.getByRole('button', { name: /Horas por dia/ })
    await expect(async () => {
      await aba.click()
      await expect(page.getByTestId('relatorio-horas')).toBeVisible({ timeout: 1500 })
    }).toPass({ timeout: 20_000 })
    await page.getByLabel('Data inicial').fill('2028-03-07')
    await page.getByLabel('Data final').fill('2028-03-07')
    await page.locator('select').filter({ has: page.locator('option[value="TODOS"]') }).selectOption('TODOS')
    await expect(page.getByTestId('tabela-horas')).toContainText('07/03/2028')
    // na tela, ao abrir o dia: a descrição de cada RDO vem em cima da própria mão de obra
    await page.getByTestId('tabela-horas').locator('tr[data-tipo-dia]', { hasText: '07/03/2028' }).click()
    await expect(page.getByTestId('faixa-rdo')).toHaveCount(2)
    const naOrdem = /Servico do patamar[\s\S]*Ana[\s\S]*Servico dos guarda corpos[\s\S]*Bruno/
    await expect(page.getByTestId('tabela-horas')).toContainText(naOrdem)
    await page.setViewportSize({ width: 390, height: 800 })
    await expect(page.getByTestId('cartoes-horas')).toContainText(naOrdem)
    await page.setViewportSize({ width: 1280, height: 800 })

    const [planilha] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar planilha' }).click()])
    const csv = readFileSync(await planilha.path(), 'utf8').replace(/^\uFEFF/, '').split('\r\n').map(l => l.split(';'))
    const nome = csv[0].indexOf('Nome')
    // ordem: descrição do 1º RDO, sua mão de obra, descrição do 2º RDO, sua mão de obra
    expect(csv.slice(1, 5).map(l => l[nome])).toEqual(['Atividades executadas: Servico do patamar', 'Ana', 'Atividades executadas: Servico dos guarda corpos', 'Bruno'])
    const rdo = csv[0].indexOf('RDO')
    expect(csv[1][rdo]).toBe(csv[2][rdo])
    expect(csv[3][rdo]).toBe(csv[4][rdo])
    expect(csv[1][rdo]).not.toBe(csv[3][rdo])
    expect(csv[5][0]).toBe('TOTAL')
    expect(csv[5][csv[0].indexOf('Horas')]).toBe('14')

    const [pdfBaixado] = await Promise.all([page.waitForEvent('download'), page.getByTestId('exportar-pdf-horas').click()])
    const pdf = readFileSync(await pdfBaixado.path(), 'latin1')
    // (os nomes também aparecem no aviso de funções sem valor, antes da tabela: olha o trecho entre as descrições)
    // com a aba "Por pessoa" aberta, o PDF é o relatório por pessoa
    await page.getByTestId('visao-pessoa').click()
    // na tela: abrir a pessoa mostra os dias dela com as atividades do RDO em que trabalhou (e só dele)
    await page.getByTestId('tabela-pessoas').locator('tbody tr', { hasText: 'Ana' }).click()
    await expect(page.getByTestId('detalhe-pessoa')).toContainText('Servico do patamar')
    await expect(page.getByTestId('detalhe-pessoa')).not.toContainText('Servico dos guarda corpos')
    await page.getByTestId('alternar-pessoas').click()
    await expect(page.getByTestId('detalhe-pessoa')).toHaveCount(2)
    // planilha por pessoa: um bloco separado para cada uma, com as atividades e o total
    const [planilhaPessoas] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar planilha' }).click()])
    const csvPessoas = readFileSync(await planilhaPessoas.path(), 'utf8')
    expect(csvPessoas).toMatch(/Ana;Soldadora;07\/03\/2028[^\n]*Atividades executadas: Servico do patamar[\s\S]*TOTAL Ana;[\s\S]*Atividades executadas: Servico dos guarda corpos[\s\S]*TOTAL Bruno;/)
    const [porPessoa] = await Promise.all([page.waitForEvent('download'), page.getByTestId('exportar-pdf-horas').click()])
    expect(porPessoa.suggestedFilename()).toBe('Horas-por-pessoa_2028-03-07_2028-03-07.pdf')
    const pdfPessoas = readFileSync(await porPessoa.path(), 'latin1')
    expect(pdfPessoas).toContain('Resumo por pessoa')
    // depois do resumo, cada pessoa em sua página, só com as atividades dos RDOs dela
    const daAna = pdfPessoas.lastIndexOf('Ana - Soldadora'), doBruno = pdfPessoas.lastIndexOf('Bruno - Caldeireiro')
    expect(doBruno).toBeGreaterThan(daAna)
    expect(pdfPessoas.slice(daAna, doBruno)).toContain('Servico do patamar')
    expect(pdfPessoas.slice(daAna, doBruno)).not.toContain('Servico dos guarda corpos')
    expect(pdfPessoas.slice(doBruno)).toContain('Servico dos guarda corpos')

    const primeiro = pdf.indexOf('Servico do patamar'), segundo = pdf.indexOf('Servico dos guarda corpos')
    expect(primeiro).toBeGreaterThan(0)
    expect(segundo).toBeGreaterThan(primeiro)
    expect(pdf.slice(primeiro, segundo)).toContain('Ana - Soldadora')
    expect(pdf.slice(primeiro, segundo)).not.toContain('Bruno - Caldeireiro')
    expect(pdf.slice(segundo)).toContain('Bruno - Caldeireiro')
  } finally {
    await voltarParaAvanco(admin)
    await admin.dispose()
  }
})

test('RDO de projeto por avanço continua com atividades e sem tipo de hora', async ({ page }) => {
  await login(page)
  await page.goto(`/rdos/${RDO_ANTERIOR_ID}`)
  await expect(page.getByRole('button', { name: 'Adicionar atividade' })).toBeVisible()
  await expect(page.getByLabel('Tipo de hora')).toHaveCount(0)
})

test('editar projeto: escolher a modalidade por homem-hora mostra as horas contratadas', async ({ page }) => {
  await login(page)
  await page.goto(`/projetos/${PROJETO_ID}`)
  const editar = page.getByRole('button', { name: 'Editar' })
  await expect(async () => {
    await editar.click()
    await expect(page.getByText('Modalidade de medição')).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 20_000 })
  await expect(page.getByText('Horas contratadas (H/H)')).toHaveCount(0)
  await page.locator('.modal select').filter({ has: page.locator('option', { hasText: 'Por homem-hora' }) }).selectOption('HOMEM_HORA')
  await expect(page.getByText('Horas contratadas (H/H)')).toBeVisible()
})

test('Relatórios: aba "Horas por dia" destaca domingo e feriado; painel e pasta mostram as horas', async ({ page, playwright }) => {
  const admin = await apiComo(playwright)
  try {
    await configurarAssinaturas(admin, { assinaturaModo: 'DEFINIDA', assinante1Id: 'admin1', assinante2Id: null, assinante3Id: null })
    await configurarProjeto(admin, { modalidade: 'HOMEM_HORA', hhContratado: 500 })
    const domingo = await criarRdo(admin, '2027-11-07', [linha(8, { tipoHora: 'EXTRA', percentualExtra: 100 })])   // domingo
    const feriado = await criarRdo(admin, '2027-11-09', [linha(6, { tipoHora: 'EXTRA', percentualExtra: 100 })])   // terça (feriado marcado)
    const domingoNormal = await criarRdo(admin, '2027-11-14', [linha(8, { tipoHora: 'NORMAL' })])                     // domingo com hora normal
    expect((await admin.patch(`/api/app/rdos/${domingo}`, { data: { observacoes: '- Montagem da tubulacao\nSolda no galpao' } })).status()).toBe(200)
    await aprovar(admin, domingo)
    await aprovar(admin, feriado)
    await aprovar(admin, domingoNormal)

    await login(page)
    await page.goto('/relatorios')
    const aba = page.getByRole('button', { name: /Horas por dia/ })
    await expect(async () => {
      await aba.click()
      await expect(page.getByTestId('relatorio-horas')).toBeVisible({ timeout: 1500 })
    }).toPass({ timeout: 20_000 })
    await page.getByLabel('Data inicial').fill('2027-11-01')
    await page.getByLabel('Data final').fill('2027-11-30')

    const tabela = page.getByTestId('tabela-horas')
    const linhaDomingo = tabela.locator('tr[data-tipo-dia="DOMINGO"]', { hasText: '07/11/2027' })
    const linhaFeriado = tabela.locator('tr[data-tipo-dia="FERIADO"]', { hasText: '09/11/2027' })
    await expect(linhaDomingo).toContainText('Domingo')
    await expect(linhaFeriado).toContainText('Feriado')
    // domingo com horas normais: alerta para conferir (talvez fossem extras); domingo só com extra: sem alerta
    await expect(tabela.locator('tr[data-tipo-dia="DOMINGO"]', { hasText: '14/11/2027' }).getByTestId('alerta-normal-fim-semana')).toBeVisible()
    await expect(linhaDomingo.getByTestId('alerta-normal-fim-semana')).toHaveCount(0)
    // o período filtra: os RDOs de outubro (de outros testes) não aparecem em novembro
    await expect(tabela).not.toContainText('17/10/2027')
    // clicar na data mostra as funções do dia
    await linhaDomingo.click()
    await expect(tabela).toContainText('Soldador HH')
    await expect(tabela).toContainText('Extra 100%')
    // expandir/recolher tudo
    await page.getByTestId('alternar-todos').click()
    await expect(page.getByTestId('alternar-todos')).toContainText('Recolher tudo')
    await page.getByTestId('alternar-todos').click()
    await expect(page.getByTestId('alternar-todos')).toContainText('Expandir tudo')

    // subtotal por semana (segunda a domingo): 01–07/11 e 08–14/11
    await expect(tabela.getByTestId('subtotal-semana')).toHaveCount(2)
    await expect(tabela.getByTestId('subtotal-semana').first()).toContainText('Semana 01/11 a 07/11')
    // a coluna Qtd. some quando toda linha é de 1 pessoa
    await linhaDomingo.click()
    await expect(tabela.getByText('Qtd.')).toHaveCount(0)
    // atalho de período preenche as datas
    await page.getByTestId('atalhos-periodo').getByRole('button', { name: 'Este mês' }).click()
    await expect(page.getByLabel('Data inicial')).toHaveValue(/-01$/)
    await page.getByLabel('Data inicial').fill('2027-11-01')
    await page.getByLabel('Data final').fill('2027-11-30')
    await expect(tabela).toContainText('07/11/2027')
    // planilha: a linha de TOTAL bate com o total mostrado na tela (22 H/H) e os números saem com vírgula
    const [planilha] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Exportar planilha' }).click(),
    ])
    const csv = readFileSync(await planilha.path(), 'utf8').replace(/^\uFEFF/, '').split('\r\n')
    const cab = csv[0].split(';')
    const total = csv[csv.length - 1].split(';')
    expect(total[0]).toBe('TOTAL')
    expect(total[cab.indexOf('Horas')]).toBe('22')
    // as observações do RDO (atividades executadas) saem na planilha
    const atividade = csv.find(l => l.includes('Atividades executadas:'))!.split(';')
    expect(atividade[0]).toBe('07/11/2027')
    expect(atividade[cab.indexOf('Nome')]).toBe('Atividades executadas: - Montagem da tubulacao / Solda no galpao')
    expect(atividade[cab.indexOf('Horas')]).toBe('')   // não soma no total
    await expect(page.getByTestId('resumo-horas')).toContainText('22')
    // visão por pessoa
    await page.getByTestId('visao-pessoa').click()
    await expect(page.getByTestId('tabela-pessoas')).toContainText('Soldador')
    await page.getByTestId('visao-dia').click()
    // exportar PDF
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('exportar-pdf-horas').click(),
    ])
    expect(download.suggestedFilename()).toBe('Horas-por-dia_2027-11-01_2027-11-30.pdf')
    const pdf = readFileSync(await download.path(), 'latin1')
    expect(pdf).toContain('Atividades executadas')
    expect(pdf).toContain('Solda no galpao')
    // celular: a tabela vira cartões, com o subtotal da semana
    await page.setViewportSize({ width: 390, height: 800 })
    await expect(page.getByTestId('cartoes-horas')).toBeVisible()
    await expect(page.getByTestId('tabela-horas')).toHaveCount(0)
    await expect(page.getByTestId('cartoes-horas').getByTestId('subtotal-semana').first()).toContainText('Semana')
    await page.setViewportSize({ width: 1280, height: 800 })

    // painel: horas aprovadas em vez do % de avanço; pasta: bloco Homem-hora com o saldo
    await page.goto('/painel')
    await expect(page.getByText(/de 500 H\/H/).first()).toBeVisible()
    await page.goto(`/projetos/${PROJETO_ID}`)
    await expect(page.getByTestId('painel-hh')).toContainText('Saldo')
    await expect(page.getByTestId('painel-hh')).toContainText('Contratadas')
  } finally {
    await voltarParaAvanco(admin)
    await admin.dispose()
  }
})

test('seleção de projetos dos relatórios: um, vários ou todos, sem passar dos que a pessoa não pode ver', () => {
  expect(projetosDaConsulta(new URLSearchParams('projetoId=a&projetoIds=b,a,'))).toEqual(['a', 'b'])
  expect(projetosDaConsulta(new URLSearchParams(''))).toEqual([])
  expect(filtroIdDeProjetos([], [])).toEqual({})
  expect(filtroIdDeProjetos([], ['x'])).toEqual({ id: { notIn: ['x'] } })
  expect(filtroIdDeProjetos(['a', 'b'], [])).toEqual({ id: { in: ['a', 'b'] } })
  expect(filtroIdDeProjetos(['a', 'x'], ['x'])).toEqual({ id: 'a' })
  expect(filtroIdDeProjetos(['x'], ['x'])).toEqual({ id: { in: [] } })   // só o restrito: não traz nada
})

test('Relatórios: marcar vários projetos filtra a tela, a consulta e o PDF', async ({ page, playwright }) => {
  const admin = await apiComo(playwright)
  try {
    await configurarProjeto(admin, { modalidade: 'HOMEM_HORA' })
    await criarRdo(admin, '2028-06-06', [linha(8, { funcaoNome: 'Carla - Pintora' })])
    const consulta = async (ids: string) => (await (await admin.get(`/api/app/relatorios/horas?projetoIds=${ids}&dataInicio=2028-06-06&dataFim=2028-06-06&status=TODOS`)).json()).dias.length
    expect(await consulta(`${PROJETO_ID},p-extra`)).toBe(1)
    expect(await consulta('p-extra,p-outro')).toBe(0)

    // um segundo projeto por H/H na lista, para haver o que marcar
    await page.route(/\/api\/app\/projetos(\?.*)?$/, async route => {
      if (route.request().method() !== 'GET') return route.continue()
      const resposta = await route.fetch()
      const lista = await resposta.json()
      await route.fulfill({ response: resposta, json: [...lista, { ...lista[0], id: 'p-extra', nome: 'Obra Extra HH', modalidade: 'HOMEM_HORA' }] })
    })
    await login(page)
    await page.goto('/relatorios')
    const aba = page.getByRole('button', { name: /Horas por dia/ })
    await expect(async () => {
      await aba.click()
      await expect(page.getByTestId('relatorio-horas')).toBeVisible({ timeout: 1500 })
    }).toPass({ timeout: 20_000 })
    await page.getByLabel('Data inicial').fill('2028-06-06')
    await page.getByLabel('Data final').fill('2028-06-06')
    await page.locator('select').filter({ has: page.locator('option[value="TODOS"]') }).selectOption('TODOS')

    const seletor = page.getByTestId('seletor-projetos')
    await expect(seletor).toHaveValue('Todos os projetos por homem-hora')
    await seletor.click()
    const lista = page.getByRole('listbox', { name: 'Escolher projetos' })
    const opcao = (nome: string) => lista.getByRole('option', { name: nome })
    // digitar no próprio campo filtra a lista
    await seletor.fill('extra')
    await expect(lista.getByRole('option')).toHaveCount(1)
    await opcao('Obra Extra HH').click()
    await expect(opcao('Obra Extra HH')).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByTestId('relatorio-horas')).not.toContainText('06/06/2028')
    // apagar a busca (inclusive tecla por tecla) e procurar outro não desmarca o que já estava marcado
    await seletor.fill('teste')
    for (let i = 0; i < 8; i++) await seletor.press('Backspace')
    await expect(opcao('Obra Extra HH')).toHaveAttribute('aria-selected', 'true')
    await seletor.fill('teste')
    const pedido = page.waitForRequest(r => r.url().includes('/relatorios/horas') && new URL(r.url()).searchParams.get('projetoIds') === `p-extra,${PROJETO_ID}`)
    await seletor.press('Enter')   // um único encontrado: Enter marca
    await pedido
    await seletor.fill('')
    await expect(opcao('Obra Extra HH')).toHaveAttribute('aria-selected', 'true')
    await expect(opcao('Obra Teste E2E')).toHaveAttribute('aria-selected', 'true')
    await seletor.press('Escape')
    await expect(lista).toHaveCount(0)
    await expect(seletor).toHaveValue('2 projetos selecionados')
    await expect(page.getByTestId('tabela-horas')).toContainText('06/06/2028')

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('exportar-pdf-horas').click()])
    const pdf = readFileSync(await download.path(), 'latin1')
    expect(pdf).toContain('2 projetos selecionados')
    expect(pdf).toContain('Projetos: Obra Extra HH, Obra Teste E2E')

    // visão geral: o mesmo filtro de vários projetos
    await page.getByRole('button', { name: /Visão geral/ }).click()
    await seletor.click()
    await opcao('Obra Extra HH').click()
    const geral = page.waitForRequest(r => /\/api\/app\/relatorios\?/.test(r.url()) &&new URL(r.url()).searchParams.get('projetoIds') === `p-extra,${PROJETO_ID}`)
    await opcao('Obra Teste E2E').click()
    await geral
    await page.getByText('Análise de desempenho').click()   // clicar fora fecha a lista
    await expect(lista).toHaveCount(0)
    await expect(seletor).toHaveValue('2 projetos selecionados')
    await page.getByRole('button', { name: 'Limpar seleção' }).click()
    await expect(seletor).toHaveValue('Todos os projetos')
  } finally {
    await voltarParaAvanco(admin)
    await admin.dispose()
  }
})
