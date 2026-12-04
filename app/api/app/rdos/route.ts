// src/api/app/rdos/route.ts
// GET  /api/app/rdos  — listar RDOs do tenant
// POST /api/app/rdos  — criar novo RDO

import { filtroBuscaRdo } from '@/lib/busca-rdo'
import { filtroIdDeProjetos, projetosDaConsulta } from '@/lib/filtro-projetos'
import type { Prisma } from '@prisma/client'
import { AtividadeStatus, LogCategoria, LogNivel, MaoDeObraCategoria, RdoStatus } from '@/lib/prisma-enums'

import { NextRequest, NextResponse } from 'next/server'
import { prisma, registrarLog, getRequestMeta } from '@/lib/prisma'
import { requireAuth, podeEmitirRdo, projetosSemAcesso, resolverAcessoProjeto, podeEditarProjetoConteudo, soVeRdosEnviados, STATUS_RDO_VISIVEIS_AO_VISUALIZADOR } from '@/lib/auth'

// `prisma` não carrega os tipos gerados do Prisma Client neste projeto (ver
// lib/prisma.ts) — anotado aqui localmente com a forma do `include` usado
// na busca do RDO anterior (pra cópia de atividades/mão de obra/equipamentos).
type RdoAnterior = {
  horaInicio: string | null; horaTermino: string | null
  intervaloHoras: number | null; totalHoras: number | null
  atividadeRegistros: Array<{
    atividadeId: string | null; pctAtual: number; avulsa: boolean
    avulsaEtapa: string | null; avulsaNome: string | null
    atividade: { status: string } | null
  }>
  maoDeObra: Array<{
    funcaoCadastroId: string | null; funcaoNome: string; categoria: MaoDeObraCategoria
    quantidade: number; horaEntrada: string; horaSaida: string; totalHH: number
  }>
  equipamentos: Array<{
    equipamentoCadastroId: string | null; equipamentoNome: string
    quantidade: number; observacao: string | null
  }>
}

// ── GET — lista RDOs ─────────────────────────────────────────
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req)
  if ('error' in auth) return auth.error

  const { tenantId } = auth.ctx
  const { searchParams } = new URL(req.url)

  const pedidos   = projetosDaConsulta(searchParams) // um ou mais projetos; vazio = todos
  const status    = searchParams.get('status')    as RdoStatus | null
  const pagina    = Number(searchParams.get('pagina')  ?? 1)
  const por       = Number(searchParams.get('por')     ?? 20)
  const sortBy    = searchParams.get('sortBy')  ?? 'numero'
  const sortDir   = searchParams.get('sortDir') === 'asc' ? 'asc' : 'desc'
  const dataParam = searchParams.get('data') ?? undefined
  // período pela data do RDO (o dia trabalhado)
  const dataValida = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? new Date(v) : undefined)
  const dataInicio = dataValida(searchParams.get('dataInicio'))
  const dataFim = dataValida(searchParams.get('dataFim'))
  const grupo     = searchParams.get('grupo')  ?? undefined
  const busca     = filtroBuscaRdo(searchParams.get('busca'))

  const orderBy: Record<string, unknown>[] =
    sortBy === 'projeto' ? [{ projeto: { nome: sortDir } }] :
    sortBy === 'grupo'   ? [{ projeto: { grupo: sortDir } }, { numero: 'desc' }] :
    sortBy === 'gestor'  ? [{ projeto: { gestor: { nome: sortDir } } }, { numero: 'desc' }] :
    sortBy === 'status'  ? [{ status: sortDir }, { data: 'desc' }] :
    sortBy === 'data'    ? [{ data: sortDir }, { numero: sortDir }] :
    // padrão (e clique em "#"): número do RDO, com a data como desempate
    [{ numero: sortDir }, { data: sortDir }]

  // Projetos com acesso restrito que este usuário não integra ficam de fora
  const projetosExcluidos: string[] = await projetosSemAcesso(tenantId, auth.ctx)

  if (pedidos.length > 0 && pedidos.every(id => projetosExcluidos.includes(id))) {
    return NextResponse.json({ rdos: [], total: 0, pagina, por })
  }

  // Visualizador: só os já enviados para aprovação ou aprovados
  const soEnviados = soVeRdosEnviados(auth.ctx)
  if (soEnviados && status && !STATUS_RDO_VISIVEIS_AO_VISUALIZADOR.includes(status)) {
    return NextResponse.json({ rdos: [], total: 0, pagina, por })
  }

  const idProjeto = filtroIdDeProjetos(pedidos, projetosExcluidos).id

  // Tudo menos o filtro de status: serve também para as contagens dos cartões (ver porStatus)
  const whereSemStatus = {
    projeto: { tenantId, ...(grupo ? { grupo } : {}) },
    ...(idProjeto !== undefined ? { projetoId: idProjeto } : {}),
    ...(dataParam ? { data: new Date(dataParam) } : dataInicio || dataFim ? { data: { ...(dataInicio ? { gte: dataInicio } : {}), ...(dataFim ? { lte: dataFim } : {}) } } : {}),
    ...(busca     ? { OR: busca } : {}),
  }
  const filtroVisualizador = soEnviados ? { status: { in: STATUS_RDO_VISIVEIS_AO_VISUALIZADOR } } : {}
  const whereBase = { ...whereSemStatus, ...(status ? { status } : filtroVisualizador) }

  const rdos = await prisma.rdo.findMany({
    where: whereBase,
    include: {
      projeto:  { select: { id: true, nome: true, grupo: true, gestor: { select: { id: true, nome: true } } } },
      emissor:  { select: { id: true, nome: true } },
      assinaturas: { select: { status: true } },
      _count:   { select: { midias: true, comentarios: true, ocorrencias: true } },
    },
    orderBy,
    skip:  (pagina - 1) * por,
    take:  por,
  })

  const total = await prisma.rdo.count({ where: whereBase })

  // Contagem por status de TODOS os RDOs do recorte (projeto, grupo, busca...), não só da página
  // mostrada — alimenta os cartões da lista. Ignora o filtro de status para os cartões não zerarem
  // quando a pessoa filtra por um status.
  let porStatus: Record<string, number> | undefined
  if (searchParams.get('contagens') === '1') {
    const grupos: Array<{ status: string; _count: number }> = await prisma.rdo.groupBy({
      by: ['status'], where: { ...whereSemStatus, ...filtroVisualizador }, _count: true,
    })
    porStatus = Object.fromEntries(grupos.map((g) => [g.status, g._count]))
  }

  return NextResponse.json({ rdos, total, pagina, por, ...(porStatus ? { porStatus } : {}) })
}

// ── POST — criar RDO ─────────────────────────────────────────
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req)
  if ('error' in auth) return auth.error

  const { tenantId, usuarioId } = auth.ctx
  const { ipAddress, userAgent } = getRequestMeta(req)

  if (!podeEmitirRdo(auth.ctx)) {
    return NextResponse.json(
      { erro: 'Sem permissão para criar RDOs.' },
      { status: 403 },
    )
  }

  let body: {
    projetoId: string
    data:      string
    copiarAnterior?: boolean
  }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ erro: 'JSON inválido.' }, { status: 400 })
  }

  const { projetoId, data, copiarAnterior = true } = body

  if (!projetoId || !data) {
    return NextResponse.json(
      { erro: 'projetoId e data são obrigatórios.' },
      { status: 400 },
    )
  }

  // Verifica se o projeto pertence ao tenant
  const projeto = await prisma.projeto.findFirst({
    where: { id: projetoId, tenantId },
  })

  if (!projeto) {
    return NextResponse.json(
      { erro: 'Projeto não encontrado.' },
      { status: 404 },
    )
  }

  const acessoProjeto = await resolverAcessoProjeto(projetoId, auth.ctx)
  if (!podeEditarProjetoConteudo(acessoProjeto)) {
    return NextResponse.json(
      { erro: 'Você não tem permissão de edição neste projeto.' },
      { status: 403 },
    )
  }

  // Verifica limite mensal de RDOs
  const tenant = await prisma.tenant.findUnique({
    where:  { id: tenantId },
    select: { limiteRdosMes: true },
  })

  if (tenant && tenant.limiteRdosMes > 0) {
    const inicio = new Date()
    inicio.setDate(1)
    inicio.setHours(0, 0, 0, 0)

    const rdosNoMes = await prisma.rdo.count({
      where: {
        projeto: { tenantId },
        criadoEm: { gte: inicio },
      },
    })

    if (rdosNoMes >= tenant.limiteRdosMes) {
      await registrarLog({
        tenantId,
        usuarioId,
        nivel:     LogNivel.AVISO,
        categoria: LogCategoria.RDO,
        mensagem:  `Limite de RDOs atingido (${rdosNoMes}/${tenant.limiteRdosMes})`,
        detalhe:   { projetoId },
        ipAddress,
        userAgent,
      })

      return NextResponse.json(
        {
          erro: `Limite mensal de ${tenant.limiteRdosMes} RDOs atingido. Faça upgrade do plano.`,
          codigo: 'LIMITE_RDO',
        },
        { status: 402 },
      )
    }
  }

  // Próximo número sequencial
  const ultimo = await prisma.rdo.findFirst({
    where:   { projetoId },
    orderBy: { numero: 'desc' },
    select:  { numero: true },
  })
  const numero = (ultimo?.numero ?? 0) + 1

  // Busca RDO anterior para cópia — o mais recente do projeto, qualquer que
  // seja o status. Bug real: antes só considerava APROVADO/PENDENTE_APROVACAO,
  // então se o último RDO ainda estivesse em RASCUNHO (o caso mais comum —
  // o de ontem sem ter sido enviado pra aprovação) ou REJEITADO, a busca não
  // achava nada e a cópia ficava sempre vazia, mesmo com a opção marcada.
  const rdoAnterior: RdoAnterior | null = copiarAnterior
    ? await prisma.rdo.findFirst({
        where:   { projetoId },
        orderBy: { numero: 'desc' },
        include: {
          atividadeRegistros: {
            include: { atividade: true },
            orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }],
          },
          maoDeObra:   true,
          equipamentos: true,
        },
      })
    : null

  // Projeto por homem-hora: não há % de atividades a copiar, e as linhas copiadas voltam como hora normal:
  // o tipo da hora (normal/extra) e o percentual da extra são definidos por quem preenche o novo RDO.
  const porHoraHomem = projeto.modalidade === 'HOMEM_HORA'
  const horaDoDia = { tipoHora: 'NORMAL' as const, percentualExtra: null }

  // Cria o RDO numa transação
  const rdo = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const novoRdo = await tx.rdo.create({
      data: {
        projetoId,
        emissorId: usuarioId,
        numero,
        data:   new Date(data),
        status: RdoStatus.RASCUNHO,
        // Copia horários do anterior
        horaInicio:    rdoAnterior?.horaInicio    ?? undefined,
        horaTermino:   rdoAnterior?.horaTermino   ?? undefined,
        intervaloHoras: rdoAnterior?.intervaloHoras ?? undefined,
        totalHoras:    rdoAnterior?.totalHoras    ?? undefined,
      },
    })

    if (rdoAnterior) {
      // Copia só o que ainda está em andamento: atividade com 100% no RDO
      // anterior não entra no novo — vale para as da lista de tarefas e para as
      // avulsas. Bug real: o filtro olhava só o status da Atividade (CONCLUIDA),
      // que a avulsa não tem (atividade === null) e que a da lista só recebe
      // depois; então qualquer uma já em 100% no anterior era copiada.
      // O "?." também evita "Cannot read properties of null" com avulsa.
      const atividadesParaCopiar = porHoraHomem ? [] : rdoAnterior.atividadeRegistros.filter(
        (r) => r.pctAtual < 100 && r.atividade?.status !== AtividadeStatus.CONCLUIDA,
      )

      for (const [posicao, reg] of atividadesParaCopiar.entries()) {
        await tx.registroRdoAtividade.create({
          data: {
            rdoId:        novoRdo.id,
            ordem:        posicao,
            atividadeId:  reg.atividadeId,
            pctAnterior:  reg.pctAtual,   // % do RDO anterior vira "anterior"
            pctAtual:     reg.pctAtual,   // começa igual (delta = 0)
            deltaHoje:    0,
            avulsa:       reg.avulsa,
            avulsaEtapa:  reg.avulsaEtapa ?? undefined,
            avulsaNome:   reg.avulsaNome  ?? undefined,
          },
        })
      }

      // Copia mão de obra — bug real: faltava `categoria` aqui, então toda
      // linha copiada (direta, indireta ou terceirizada) virava DIRETA no RDO
      // novo, porque a coluna tem @default(DIRETA) no schema e um create sem
      // o campo aplica o padrão em silêncio, sem erro nenhum.
      for (const mo of rdoAnterior.maoDeObra) {
        await tx.maoDeObra.create({
          data: {
            rdoId:               novoRdo.id,
            funcaoCadastroId:    mo.funcaoCadastroId ?? undefined,
            funcaoNome:          mo.funcaoNome,
            categoria:           mo.categoria,
            quantidade:          mo.quantidade,
            horaEntrada:         mo.horaEntrada,
            horaSaida:           mo.horaSaida,
            totalHH:             mo.totalHH,
            ...(porHoraHomem ? { tipoHora: horaDoDia.tipoHora, percentualExtra: horaDoDia.percentualExtra } : {}),
          },
        })
      }

      // Copia equipamentos
      for (const eq of rdoAnterior.equipamentos) {
        await tx.equipamentoUso.create({
          data: {
            rdoId:                    novoRdo.id,
            equipamentoCadastroId:    eq.equipamentoCadastroId ?? undefined,
            equipamentoNome:          eq.equipamentoNome,
            quantidade:               eq.quantidade,
            observacao:               eq.observacao ?? undefined,
          },
        })
      }
    }

    return novoRdo
  })

  await registrarLog({
    tenantId,
    usuarioId,
    categoria: LogCategoria.RDO,
    mensagem:  `RDO #${numero} criado no projeto "${projeto.nome}"`,
    detalhe:   { rdoId: rdo.id, projetoId, copiado: !!rdoAnterior },
    ipAddress,
    userAgent,
  })

  // Retorna RDO criado com dados de contexto para o front. Inclui as
  // relações vazias (ocorrencias/midias/comentarios/assinaturas) pra que o
  // objeto pré-carregado no cache do detalhe tenha a mesma forma do GET.
  const rdoCompleto = await prisma.rdo.findUnique({
    where:   { id: rdo.id },
    include: {
      projeto:            { select: { id: true, nome: true, modalidade: true, dataInicioContrato: true, dataFimContrato: true } },
      emissor:            { select: { id: true, nome: true } },
      atividadeRegistros: { include: { atividade: { include: { etapa: true } } } },
      maoDeObra:          true,
      equipamentos:       true,
      ocorrencias:        true,
      midias:             true,
      comentarios:        true,
      assinaturas:        true,
      aprovacoes:         true,
    },
  })

  return NextResponse.json(rdoCompleto, { status: 201 })
}
