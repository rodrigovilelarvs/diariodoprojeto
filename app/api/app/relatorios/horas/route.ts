// src/api/app/relatorios/horas/route.ts
// GET /api/app/relatorios/horas?projetoIds=a,b&dataInicio=AAAA-MM-DD&dataFim=AAAA-MM-DD&status=APROVADO|TODOS
//
// Horas por dia dos projetos por HOMEM-HORA: para cada data, o tipo do dia (útil, sábado, domingo ou
// feriado), as horas normais e extras e, quando as funções têm valor da hora, o custo. Não há cadastro
// de feriados: um dia de semana com hora extra de 100% marcada no H/H é tratado como feriado. O período é pela
// DATA DO RDO (o dia trabalhado), e por padrão só entram RDOs aprovados — a base da medição.

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth, podeVerRelatorios, projetosSemAcesso, soVeRdosEnviados, STATUS_RDO_VISIVEIS_AO_VISUALIZADOR } from '@/lib/auth'
import { arredonda2, custoDaLinha, horasNoturnas, numeroOuNull } from '@/lib/homem-hora'
import { infoDoDia } from '@/lib/feriados'
import { filtroIdDeProjetos, projetosDaConsulta } from '@/lib/filtro-projetos'

type RdoHoras = {
  id: string
  numero: number
  data: Date
  observacoes: string | null
  projeto: { id: string; nome: string }
  maoDeObra: Array<{
    funcaoNome: string; quantidade: number; horaEntrada: string; horaSaida: string; totalHH: unknown; tipoHora: string; percentualExtra: number | null
    funcaoCadastro: { valorHora: unknown } | null
  }>
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req)
  if ('error' in auth) return auth.error
  if (!podeVerRelatorios(auth.ctx)) {
    return NextResponse.json({ erro: 'Sem permissão para ver relatórios.' }, { status: 403 })
  }
  const { tenantId } = auth.ctx
  const q = req.nextUrl.searchParams

  const hoje = new Date()
  const padraoInicio = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1)).toISOString().slice(0, 10)
  const padraoFim = hoje.toISOString().slice(0, 10)
  const dataInicio = /^\d{4}-\d{2}-\d{2}$/.test(q.get('dataInicio') ?? '') ? q.get('dataInicio')! : padraoInicio
  const dataFim = /^\d{4}-\d{2}-\d{2}$/.test(q.get('dataFim') ?? '') ? q.get('dataFim')! : padraoFim
  const pedidos = projetosDaConsulta(q) // um ou mais projetos; vazio = todos
  const todos = q.get('status') === 'TODOS'

  const ocultos = await projetosSemAcesso(tenantId, auth.ctx)
  if (pedidos.length > 0 && pedidos.every(id => ocultos.includes(id))) {
    return NextResponse.json({ erro: 'Projeto não encontrado.' }, { status: 404 })
  }

  // Aprovados (padrão: medição) ou todos os RDOs; o visualizador só enxerga enviados/aprovados de qualquer forma
  const filtroStatus = todos
    ? (soVeRdosEnviados(auth.ctx) ? { status: { in: STATUS_RDO_VISIVEIS_AO_VISUALIZADOR } } : {})
    : { status: 'APROVADO' }

  const rdos: RdoHoras[] = await prisma.rdo.findMany({
    where: {
      ...filtroStatus,
      projeto: {
        tenantId, modalidade: 'HOMEM_HORA',
        ...filtroIdDeProjetos(pedidos, ocultos),
      },
      data: { gte: new Date(dataInicio), lte: new Date(dataFim) },
    },
    select: {
      id: true,
      numero: true,
      data: true,
      observacoes: true,
      projeto: { select: { id: true, nome: true } },
      maoDeObra: {
        select: {
          funcaoNome: true, quantidade: true, horaEntrada: true, horaSaida: true, totalHH: true, tipoHora: true, percentualExtra: true,
          funcaoCadastro: { select: { valorHora: true } },
        },
      },
    },
    orderBy: { data: 'asc' },
  })
  // dentro do dia: por projeto e número do RDO (um dia pode ter vários RDOs, um por serviço)
  rdos.sort((a, b) => a.data.getTime() - b.data.getTime() || a.projeto.nome.localeCompare(b.projeto.nome) || a.numero - b.numero)

  const semValor = new Set<string>()

  // Resumo por pessoa (a função do cadastro é "PESSOA - FUNÇÃO"): dias trabalhados, horas e custo no período
  type AcumuladoPessoa = { projetos: Set<string>; dias: Set<string>; normais: number; extras: number; noturnas: number; valor: number; temValor: boolean; extrasPorPercentual: Map<number, number> }
  const porPessoa = new Map<string, AcumuladoPessoa>()

  type Linha = { rdoId: string; rdo: number; funcao: string; projeto: string; quantidade: number; horaEntrada: string; horaSaida: string; tipoHora: string; percentualExtra: number | null; horas: number; noturnas: number; valor: number | null }
  const porDia = new Map<string, { normais: number; extras: number; noturnas: number; pessoasPorChave: Map<string, number>; valor: number; temValor: boolean; linhas: Linha[]; atividades: Array<{ rdoId: string; rdo: number; projeto: string; texto: string }> }>()

  for (const r of rdos) {
    const dia = r.data.toISOString().slice(0, 10)
    if (r.maoDeObra.length === 0) continue // RDO sem mão de obra não tem horas: não vira linha do relatório
    const acc = porDia.get(dia) ?? { normais: 0, extras: 0, noturnas: 0, pessoasPorChave: new Map<string, number>(), valor: 0, temValor: false, linhas: [], atividades: [] }
    // Atividades executadas: o texto das observações do RDO (vai nas exportações)
    const texto = (r.observacoes ?? '').replace(/\r\n?/g, '\n').trim()
    if (texto) acc.atividades.push({ rdoId: r.id, rdo: r.numero, projeto: r.projeto.nome, texto })
    for (const mo of r.maoDeObra) {
      const horas = Number(mo.totalHH)
      const noturnas = horasNoturnas(mo.horaEntrada, mo.horaSaida, mo.quantidade)
      const valor = custoDaLinha(horas, numeroOuNull(mo.funcaoCadastro?.valorHora), mo.tipoHora, mo.percentualExtra, noturnas)
      if (mo.tipoHora === 'EXTRA') acc.extras += horas; else acc.normais += horas
      acc.noturnas += noturnas
      const pessoa = porPessoa.get(mo.funcaoNome) ?? { projetos: new Set<string>(), dias: new Set<string>(), normais: 0, extras: 0, noturnas: 0, valor: 0, temValor: false, extrasPorPercentual: new Map<number, number>() }
      pessoa.projetos.add(r.projeto.nome)
      pessoa.dias.add(dia)
      if (mo.tipoHora === 'EXTRA') {
        pessoa.extras += horas
        const pct = mo.percentualExtra ?? 50
        pessoa.extrasPorPercentual.set(pct, (pessoa.extrasPorPercentual.get(pct) ?? 0) + horas)
      } else pessoa.normais += horas
      pessoa.noturnas += noturnas
      if (valor != null) { pessoa.valor += valor; pessoa.temValor = true }
      porPessoa.set(mo.funcaoNome, pessoa)
      // pessoas diferentes: a mesma função com linha normal e extra no dia conta uma vez (maior quantidade)
      const chavePessoa = r.projeto.id + '|' + mo.funcaoNome
      acc.pessoasPorChave.set(chavePessoa, Math.max(acc.pessoasPorChave.get(chavePessoa) ?? 0, mo.quantidade))
      if (valor == null) semValor.add(mo.funcaoNome); else { acc.valor += valor; acc.temValor = true }
      acc.linhas.push({ rdoId: r.id, rdo: r.numero, funcao: mo.funcaoNome, projeto: r.projeto.nome, quantidade: mo.quantidade, horaEntrada: mo.horaEntrada, horaSaida: mo.horaSaida, tipoHora: mo.tipoHora, percentualExtra: mo.percentualExtra, horas: arredonda2(horas), noturnas: arredonda2(noturnas), valor })
    }
    porDia.set(dia, acc)
  }

  const dias = Array.from(porDia.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([data, a]) => {
    const info = infoDoDia(data)
    // dia de semana com hora extra de 100% (ou mais) = feriado, conforme marcado por quem preencheu o RDO
    const feriado = info.tipo === 'UTIL' && a.linhas.some((l) => l.tipoHora === 'EXTRA' && (l.percentualExtra ?? 0) >= 100)
    return {
      data, diaSemana: info.diaSemana, tipoDia: feriado ? 'FERIADO' : info.tipo,
      pessoas: Array.from(a.pessoasPorChave.values()).reduce((s, q) => s + q, 0), normais: arredonda2(a.normais), extras: arredonda2(a.extras), noturnas: arredonda2(a.noturnas), total: arredonda2(a.normais + a.extras),
      valor: a.temValor ? arredonda2(a.valor) : null, linhas: a.linhas, atividades: a.atividades,
    }
  })

  const soma = (f: (d: (typeof dias)[number]) => number) => arredonda2(dias.reduce((s, d) => s + f(d), 0))
  const doTipo = (tipo: string) => dias.filter((d) => d.tipoDia === tipo)
  const horasDe = (lista: typeof dias) => arredonda2(lista.reduce((s, d) => s + d.total, 0))

  return NextResponse.json({
    periodo: { dataInicio, dataFim }, status: todos ? 'TODOS' : 'APROVADO',
    dias,
    totais: {
      dias: dias.length, normais: soma(d => d.normais), extras: soma(d => d.extras), noturnas: soma(d => d.noturnas), total: soma(d => d.total),
      sabados: horasDe(doTipo('SABADO')), domingos: horasDe(doTipo('DOMINGO')), feriados: horasDe(doTipo('FERIADO')),
      valor: dias.some(d => d.valor != null) ? soma(d => d.valor ?? 0) : null,
    },
    pessoas: Array.from(porPessoa.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([funcao, p]) => ({
      funcao, projetos: Array.from(p.projetos).sort(), dias: p.dias.size,
      normais: arredonda2(p.normais), extras: arredonda2(p.extras), noturnas: arredonda2(p.noturnas), total: arredonda2(p.normais + p.extras),
      valor: p.temValor ? arredonda2(p.valor) : null,
      extrasPorPercentual: Array.from(p.extrasPorPercentual.entries()).sort((a, b) => a[0] - b[0]).map(([percentual, horas]) => ({ percentual, horas: arredonda2(horas) })),
    })),
    funcoesSemValor: Array.from(semValor).sort(),
  })
}
