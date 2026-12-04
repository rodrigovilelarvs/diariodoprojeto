'use client'
// Relatório "Horas por dia (H/H)" dos projetos por homem-hora: para cada data trabalhada, o dia da
// semana, se é sábado, domingo ou feriado, as horas normais e extras e (quando as funções têm valor da
// hora) o custo. Por padrão só conta RDOs aprovados — a base da medição.

import { Fragment, useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui'
import { SeletorProjetos } from '@/components/relatorios/SeletorProjetos'
import { useAppAuth } from '@/contexts/AuthContext'
import { useRelatorioHoras, type DiaHoras, type PessoaHoras } from '@/hooks/useEmpresa'
import { fmtData, numeroRdo } from '@/lib/format'
import { NOME_DIA_SEMANA } from '@/lib/feriados'
import { ADICIONAL_NOTURNO_PERCENTUAL } from '@/lib/homem-hora'
import { agruparPorRdo, agruparPorSemana, atalhosDePeriodo, detalheDaPessoa, montarCsv, numeroCsv, textoCorrido, type SemanaHoras } from '@/lib/horas-relatorio'
import type { Projeto } from '@/lib/types'

const TIPO_DIA: Record<DiaHoras['tipoDia'], { rotulo: string; cor: string; fundo: string }> = {
  UTIL:    { rotulo: 'Dia útil', cor: 'var(--tm)', fundo: 'transparent' },
  SABADO:  { rotulo: 'Sábado',   cor: 'var(--tw)', fundo: 'color-mix(in srgb, var(--tw) 9%, transparent)' },
  DOMINGO: { rotulo: 'Domingo',  cor: 'var(--td)', fundo: 'color-mix(in srgb, var(--td) 9%, transparent)' },
  FERIADO: { rotulo: 'Feriado (extra 100%)', cor: 'var(--tpu)', fundo: 'color-mix(in srgb, var(--tpu) 11%, transparent)' },
}

const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function hojeISO() { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) }
function inicioDoMes() { return hojeISO().slice(0, 8) + '01' }

// Planilha: números com vírgula decimal (o Excel brasileiro lê "8.5" como data e "688.5" como 6885) e linha de TOTAL
function baixarArquivoCsv(csv: string, nome: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = nome
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

function baixarCsv(dias: DiaHoras[]) {
  const linhas: Array<Array<string | number | null>> = [['Data', 'Dia', 'Tipo do dia', 'Projeto', 'RDO', 'Nome', 'Função', 'Qtd.', 'Entrada', 'Saída', 'Tipo da hora', '% extra', 'Horas', `Horas noturnas (adicional ${ADICIONAL_NOTURNO_PERCENTUAL}%)`, 'Valor (R$)']]
  let horas = 0, noturnas = 0, valor: number | null = null
  for (const d of dias) {
    // um bloco por RDO: a linha com as atividades executadas e, logo abaixo, a mão de obra daquele serviço
    for (const g of agruparPorRdo(d.linhas, d.atividades)) {
    const dia = [fmtData(d.data), NOME_DIA_SEMANA[d.diaSemana], TIPO_DIA[d.tipoDia].rotulo, g.projeto, numeroRdo(g.rdo)]
    if (g.texto) {
      // em texto corrido: as células seguintes ficam vazias e a descrição se estende pela linha no Excel
      linhas.push([...dia, `Atividades executadas: ${g.texto.split('\n').map(t => t.trim()).filter(Boolean).join(' / ')}`, '', '', '', '', '', '', '', '', ''])
    }
    for (const l of g.linhas) {
      const { pessoa, funcao } = partesDoNome(l.funcao)
      linhas.push([
        ...dia, pessoa, funcao, l.quantidade, l.horaEntrada, l.horaSaida, l.tipoHora === 'EXTRA' ? 'Extra' : 'Normal',
        l.tipoHora === 'EXTRA' ? (l.percentualExtra ?? 50) : '', numeroCsv(l.horas), numeroCsv(l.noturnas), numeroCsv(l.valor),
      ])
      horas += l.horas; noturnas += l.noturnas
      if (l.valor != null) valor = (valor ?? 0) + l.valor
    }
    }
  }
  linhas.push(['TOTAL', '', '', '', '', '', '', '', '', '', '', '', numeroCsv(horas), numeroCsv(noturnas), numeroCsv(valor)])
  baixarArquivoCsv(montarCsv(linhas), 'horas-por-dia.csv')
}

// Planilha por pessoa: o resumo de todos e, abaixo, um bloco separado para cada pessoa (dias, horas e atividades)
function baixarCsvPessoas(pessoas: PessoaHoras[], dias: DiaHoras[]) {
  const linhas: Array<Array<string | number | null>> = [['Nome', 'Função', 'Projetos', 'Dias', 'Horas normais', 'Horas extras', 'Extras por %', `Horas noturnas (adicional ${ADICIONAL_NOTURNO_PERCENTUAL}%)`, 'Total de horas', 'Valor (R$)']]
  let normais = 0, extras = 0, noturnas = 0, total = 0, valor: number | null = null
  for (const p of pessoas) {
    const { pessoa, funcao } = partesDoNome(p.funcao)
    linhas.push([pessoa, funcao, p.projetos.join(' / '), p.dias, numeroCsv(p.normais), numeroCsv(p.extras), p.extrasPorPercentual.map(e => `${e.percentual}%: ${numeroCsv(e.horas)}`).join(' | '), numeroCsv(p.noturnas), numeroCsv(p.total), numeroCsv(p.valor)])
    normais += p.normais; extras += p.extras; noturnas += p.noturnas; total += p.total
    if (p.valor != null) valor = (valor ?? 0) + p.valor
  }
  linhas.push(['TOTAL', '', '', '', numeroCsv(normais), numeroCsv(extras), '', numeroCsv(noturnas), numeroCsv(total), numeroCsv(valor)])

  linhas.push([], ['DETALHE POR PESSOA'])
  for (const p of pessoas) {
    const { pessoa, funcao } = partesDoNome(p.funcao)
    linhas.push([], ['Nome', 'Função', 'Data', 'Dia', 'Tipo do dia', 'Projeto', 'RDO', 'Entrada', 'Saída', 'Tipo da hora', '% extra', 'Horas', 'Horas noturnas', 'Valor (R$)'])
    for (const { dia, grupos } of detalheDaPessoa(dias, p.funcao)) {
      for (const g of grupos) {
        const base = [pessoa, funcao, fmtData(dia.data), NOME_DIA_SEMANA[dia.diaSemana], TIPO_DIA[dia.tipoDia].rotulo, g.projeto, numeroRdo(g.rdo)]
        if (g.texto) linhas.push([...base, `Atividades executadas: ${textoCorrido(g.texto)}`])
        for (const l of g.linhas) {
          linhas.push([...base, l.horaEntrada, l.horaSaida, l.tipoHora === 'EXTRA' ? 'Extra' : 'Normal', l.tipoHora === 'EXTRA' ? (l.percentualExtra ?? 50) : '', numeroCsv(l.horas), numeroCsv(l.noturnas), numeroCsv(l.valor)])
        }
      }
    }
    linhas.push([`TOTAL ${pessoa}`, funcao, '', '', '', '', '', '', '', '', '', numeroCsv(p.total), numeroCsv(p.noturnas), numeroCsv(p.valor)])
  }
  baixarArquivoCsv(montarCsv(linhas), 'horas-por-pessoa.csv')
}

// Tela estreita (celular): a tabela vira cartões
function useEhMobile() {
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)')
    const atualiza = () => setMobile(mq.matches)
    atualiza()
    mq.addEventListener('change', atualiza)
    return () => mq.removeEventListener('change', atualiza)
  }, [])
  return mobile
}

const dm = (iso: string) => fmtData(iso).slice(0, 5)

export function RelatorioHoras({ projetos }: { projetos: Projeto[] }) {
  const projetosHH = useMemo(() => projetos.filter(p => p.modalidade === 'HOMEM_HORA').sort((a, b) => a.nome.localeCompare(b.nome)), [projetos])
  const [selecionados, setSelecionados] = useState<string[]>([]) // vazio = todos os projetos por H/H
  const [dataInicio, setDataInicio] = useState(inicioDoMes)
  const [dataFim, setDataFim] = useState(hojeISO)
  const [status, setStatus] = useState<'APROVADO' | 'TODOS'>('APROVADO')
  const [abertos, setAbertos] = useState<Set<string>>(new Set())
  const [visao, setVisao] = useState<'dia' | 'pessoa'>('dia')
  const [pessoasAbertas, setPessoasAbertas] = useState<Set<string>>(new Set())
  const [pdfLoading, setPdfLoading] = useState(false)
  const ehMobile = useEhMobile()
  const { session } = useAppAuth()
  const atalhos = useMemo(() => atalhosDePeriodo(hojeISO()), [])

  const { data, isLoading } = useRelatorioHoras({ projetoIds: selecionados, dataInicio, dataFim, status }, projetosHH.length > 0)

  const semanas = useMemo(() => agruparPorSemana(data?.dias ?? []), [data])

  if (projetosHH.length === 0) {
    return (
      <div className="sec" data-testid="horas-sem-projetos"><div className="sec-body" style={{ textAlign: 'center', padding: 32, color: 'var(--tm)', fontSize: 12 }}>
        <i className="ti ti-clock-hour-4" style={{ fontSize: 24, display: 'block', marginBottom: 8 }} />
        Nenhum projeto por homem-hora. Para usar este relatório, edite um projeto e escolha a modalidade <strong>Por homem-hora</strong>.
      </div></div>
    )
  }

  const alternar = (d: string) => setAbertos(a => { const n = new Set(a); if (n.has(d)) n.delete(d); else n.add(d); return n })
  const t = data?.totais
  const todosAbertos = !!data && data.dias.length > 0 && data.dias.every(d => abertos.has(d.data))
  const alternarTodos = () => setAbertos(todosAbertos ? new Set() : new Set((data?.dias ?? []).map(d => d.data)))
  const alternarPessoa = (p: string) => setPessoasAbertas(a => { const n = new Set(a); if (n.has(p)) n.delete(p); else n.add(p); return n })
  const todasPessoasAbertas = !!data && data.pessoas.length > 0 && data.pessoas.every(p => pessoasAbertas.has(p.funcao))
  const alternarTodasPessoas = () => setPessoasAbertas(todasPessoasAbertas ? new Set() : new Set((data?.pessoas ?? []).map(p => p.funcao)))
  const ultimoDiaDaSemana = new Map(semanas.map(sm => [sm.dias[sm.dias.length - 1].data, sm]))
  async function exportarPdf() {
    if (!data) return
    setPdfLoading(true)
    try {
      const { gerarPdfHoras } = await import('@/lib/pdf-horas')
      // o PDF segue a aba aberta: "Por pessoa" gera só o relatório por pessoa (a planilha também)
      await gerarPdfHoras(data, { empresaNome: session?.tenantNome, projetoNomes: projetosHH.filter(p => selecionados.includes(p.id)).map(p => p.nome) }, { somentePessoas: visao === 'pessoa' })
    } catch {
      toast.error('Erro ao gerar PDF.')
    } finally {
      setPdfLoading(false)
    }
  }
  const pctExtras = t && t.total > 0 ? Math.round((t.extras / t.total) * 1000) / 10 : 0
  // zero vira "—": a tabela fica mais limpa e os números que existem se destacam
  const num = (n: number) => (n > 0 ? fmt(n) : '—')
  // a coluna Valor só existe quando alguma função tem valor da hora cadastrado
  const temValor = !!t && t.valor != null
  const colunas = temValor ? 7 : 6
  // detalhe do dia: colunas próprias e alinhadas (pessoa, função, horário, tipo, qtd., horas, noturnas, valor)
  // "Qtd." só aparece se alguma linha tiver mais de 1 pessoa (em H/H cada linha costuma ser 1 pessoa)
  const temQtd = !!data && data.dias.some(d => d.linhas.some(l => l.quantidade > 1))
  // a coluna Projeto aparece quando o relatório pode reunir mais de um
  const variosProjetos = projetos.length > 1 && selecionados.length !== 1
  const mostraProjetoDetalhe = variosProjetos
  const gradeDetalhe = `minmax(130px, 1.3fr) minmax(90px, 1fr)${mostraProjetoDetalhe ? ' minmax(90px, 1fr)' : ''} 108px 96px${temQtd ? ' 44px' : ''} 66px 72px${temValor ? ' 98px' : ''}`
  const colunasDireita = ['Qtd.', 'Horas', 'Noturnas', 'Valor']
  const celulaDir: CSSProperties = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' }
  const cabecalho: CSSProperties = { position: 'sticky', top: 0, zIndex: 2, background: 'var(--s1)' }

  return (
    <div data-testid="relatorio-horas">
      <div className="fr-row">
        <SeletorProjetos projetos={projetosHH} selecionados={selecionados} onChange={setSelecionados} rotuloTodos="Todos os projetos por homem-hora" />
        <input type="date" className="fi" aria-label="Data inicial" style={{ width: 140 }} value={dataInicio} onChange={e => setDataInicio(e.target.value)} />
        <span style={{ fontSize: 11, color: 'var(--tm)' }}>até</span>
        <input type="date" className="fi" aria-label="Data final" style={{ width: 140 }} value={dataFim} onChange={e => setDataFim(e.target.value)} />
        <select className="fsel" aria-label="Quais RDOs" value={status} onChange={e => setStatus(e.target.value as 'APROVADO' | 'TODOS')}>
          <option value="APROVADO">Só RDOs aprovados (medição)</option>
          <option value="TODOS">Todos os RDOs (inclui pendentes e rascunhos)</option>
        </select>
        <button className="btn btn-sm" disabled={!data || data.dias.length === 0} onClick={() => data && (visao === 'pessoa' ? baixarCsvPessoas(data.pessoas, data.dias) : baixarCsv(data.dias))}>
          <i className="ti ti-file-spreadsheet" /> Exportar planilha
        </button>
        <button className="btn btn-sm" data-testid="exportar-pdf-horas" disabled={!data || data.dias.length === 0 || pdfLoading} onClick={exportarPdf}>
          <i className="ti ti-file-type-pdf" /> {pdfLoading ? 'Gerando...' : 'Exportar PDF'}
        </button>
      </div>
      <div data-testid="atalhos-periodo" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '6px 0 4px', alignItems: 'center' }}>
        <span style={{ fontSize: 10.5, color: 'var(--tm)' }}>Período:</span>
        {atalhos.map(a => {
          const ativo = dataInicio === a.inicio && dataFim === a.fim
          return (
            <button key={a.id} className="btn btn-sm" aria-pressed={ativo} onClick={() => { setDataInicio(a.inicio); setDataFim(a.fim) }}
              style={ativo ? { borderColor: 'var(--ta)', color: 'var(--ta)', fontWeight: 600 } : undefined}>
              {a.rotulo}
            </button>
          )
        })}
      </div>

      {isLoading || !data || !t ? <Skeleton h={260} /> : (
        <>
          {/* cartões em faixas: horas | dias especiais | custo */}
          <div data-testid="resumo-horas" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 4 }}>
            <GrupoCartoes titulo="Horas" colunas={4}>
              <MiniCard rotulo="Total de H/H" valor={fmt(t.total)} sub={`${t.dias} dia${t.dias !== 1 ? 's' : ''} com horas`} />
              <MiniCard rotulo="Normais" valor={fmt(t.normais)} />
              <MiniCard rotulo="Extras" valor={fmt(t.extras)} cor="var(--tw)" sub={`${fmt(pctExtras)}% do total`} />
              <MiniCard rotulo={`Noturno (${ADICIONAL_NOTURNO_PERCENTUAL}%)`} valor={fmt(t.noturnas)} cor="var(--tpu)" sub="já dentro do total" />
            </GrupoCartoes>
            <GrupoCartoes titulo="Dias especiais" colunas={3}>
              <MiniCard rotulo="Sábados" valor={fmt(t.sabados)} cor="var(--tw)" />
              <MiniCard rotulo="Domingos" valor={fmt(t.domingos)} cor="var(--td)" />
              <MiniCard rotulo="Feriados" valor={fmt(t.feriados)} cor="var(--tpu)" />
            </GrupoCartoes>
            {t.valor != null && (
              <GrupoCartoes titulo="Custo" colunas={1}>
                <MiniCard rotulo="Custo do período" valor={brl(t.valor)} destaque />
              </GrupoCartoes>
            )}
          </div>

          {data.funcoesSemValor.length > 0 && (
            <div style={{ fontSize: 11, color: 'var(--tw)', margin: '10px 0 0', display: 'flex', gap: 6 }}>
              <i className="ti ti-alert-triangle" />
              <span>
                Funções sem valor da hora cadastrado ficaram fora do custo: <strong>{data.funcoesSemValor.join(', ')}</strong>.
                Informe o valor em um RDO: Adicionar mão de obra, editar a função (R$/h).
              </span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 12, maxWidth: 1120, flexWrap: 'wrap' }}>
            <div role="tablist" aria-label="Visão do relatório" style={{ display: 'inline-flex', border: '.5px solid var(--b)', borderRadius: 'var(--r)', overflow: 'hidden' }}>
              {([['dia', 'Por dia', 'ti-calendar'], ['pessoa', 'Por pessoa', 'ti-users']] as const).map(([v, rotulo, icone]) => (
                <button key={v} role="tab" aria-selected={visao === v} data-testid={`visao-${v}`} onClick={() => setVisao(v)}
                  style={{ padding: '6px 14px', fontSize: 12, border: 'none', cursor: 'pointer', background: visao === v ? 'var(--ta)' : 'transparent', color: visao === v ? '#fff' : 'var(--ts)', fontWeight: visao === v ? 600 : 400 }}>
                  <i className={`ti ${icone}`} style={{ marginRight: 5 }} />{rotulo}
                </button>
              ))}
            </div>
            {visao === 'pessoa' && data.pessoas.length > 0 && (
              <button className="btn btn-sm" data-testid="alternar-pessoas" onClick={alternarTodasPessoas}>
                <i className={`ti ${todasPessoasAbertas ? 'ti-chevrons-up' : 'ti-chevrons-down'}`} /> {todasPessoasAbertas ? 'Recolher tudo' : 'Expandir tudo'}
              </button>
            )}
            {visao === 'dia' && data.dias.length > 0 && (
              <button className="btn btn-sm" data-testid="alternar-todos" onClick={alternarTodos}>
                <i className={`ti ${todosAbertos ? 'ti-chevrons-up' : 'ti-chevrons-down'}`} /> {todosAbertos ? 'Recolher tudo' : 'Expandir tudo'}
              </button>
            )}
          </div>

          {visao === 'pessoa' ? (
            <ResumoPorPessoa pessoas={data.pessoas} totais={t} temValor={temValor} variosProjetos={variosProjetos} status={status} mobile={ehMobile} dias={data.dias} abertas={pessoasAbertas} alternar={alternarPessoa} />
          ) : ehMobile ? (
            <CartoesDias semanas={semanas} totais={t} temValor={temValor} abertos={abertos} alternar={alternar} semDados={data.dias.length === 0} status={status} projetoMostra={variosProjetos} />
          ) : (<>

          {/* o quadro rola por dentro: cabeçalho e total ficam fixos quando o período é longo */}
          <div className="tw" style={{ marginTop: 6, maxWidth: 1120, maxHeight: '68vh', overflow: 'auto' }}>
            <table className="tbl" data-testid="tabela-horas" style={{ tableLayout: 'fixed', width: '100%', minWidth: 640 }}>
              <colgroup>
                <col />
                <col style={{ width: 76 }} /><col style={{ width: 86 }} /><col style={{ width: 86 }} /><col style={{ width: 96 }} /><col style={{ width: 90 }} />
                {temValor && <col style={{ width: 118 }} />}
              </colgroup>
              <thead>
                <tr>
                  <th style={cabecalho}>Data</th>
                  <th style={{ ...cabecalho, ...celulaDir }} title="Pessoas diferentes no dia: quem tem hora normal e hora extra conta uma vez só.">Pessoas</th>
                  <th style={{ ...cabecalho, ...celulaDir }}>Normais</th>
                  <th style={{ ...cabecalho, ...celulaDir }}>Extras</th>
                  <th style={{ ...cabecalho, ...celulaDir }} title="Horas entre 22h e 05h (já contam no total)"><i className="ti ti-moon" style={{ marginRight: 3 }} />Noturnas</th>
                  <th style={{ ...cabecalho, ...celulaDir }}>Total H/H</th>
                  {temValor && <th style={{ ...cabecalho, ...celulaDir }}>Valor</th>}
                </tr>
              </thead>
              <tbody>
                {data.dias.length === 0 ? (
                  <tr><td colSpan={colunas} style={{ textAlign: 'center', padding: 28, color: 'var(--tm)' }}>
                    Nenhuma hora registrada no período{status === 'APROVADO' ? ' em RDOs aprovados' : ''}.
                  </td></tr>
                ) : data.dias.map(d => {
                  const c = TIPO_DIA[d.tipoDia]
                  const aberto = abertos.has(d.data)
                  return (
                    <Fragment key={d.data}>
                      <tr data-tipo-dia={d.tipoDia} onClick={() => alternar(d.data)} style={{ cursor: 'pointer', background: c.fundo }}>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <i className={`ti ${aberto ? 'ti-chevron-down' : 'ti-chevron-right'}`} style={{ marginRight: 4, color: 'var(--tm)' }} />
                          <span style={{ display: 'inline-block', width: 34, color: 'var(--tm)', fontSize: 11 }}>{NOME_DIA_SEMANA[d.diaSemana].slice(0, 3).toLowerCase()}</span>
                          <span style={{ fontWeight: 600 }}>{fmtData(d.data)}</span>
                          {d.tipoDia !== 'UTIL' && (
                            <span style={{ marginLeft: 8, fontSize: 10.5, fontWeight: 600, color: c.cor }}>{c.rotulo}</span>
                          )}
                          {(d.tipoDia === 'SABADO' || d.tipoDia === 'DOMINGO') && d.normais > 0 && (
                            <span data-testid="alerta-normal-fim-semana" title="Há horas normais neste dia de fim de semana: confira se não deveriam ser horas extras." style={{ marginLeft: 6, color: 'var(--tw)' }}>
                              <i className="ti ti-alert-triangle" />
                            </span>
                          )}
                        </td>
                        <td style={celulaDir}>{d.pessoas}</td>
                        <td style={{ ...celulaDir, color: d.normais > 0 ? undefined : 'var(--tm)' }}>{num(d.normais)}</td>
                        <td style={{ ...celulaDir, color: d.extras > 0 ? 'var(--tw)' : 'var(--tm)', fontWeight: d.extras > 0 ? 600 : 400 }}>{num(d.extras)}</td>
                        <td data-testid="noturnas-dia" style={{ ...celulaDir, color: d.noturnas > 0 ? 'var(--tpu)' : 'var(--tm)', fontWeight: d.noturnas > 0 ? 600 : 400 }}>{num(d.noturnas)}</td>
                        <td style={{ ...celulaDir, fontWeight: 700 }}>{fmt(d.total)}</td>
                        {temValor && <td style={celulaDir}>{d.valor != null ? brl(d.valor) : '—'}</td>}
                      </tr>
                      {aberto && (
                        <tr style={{ background: c.fundo }}>
                          <td colSpan={colunas} style={{ padding: '2px 10px 10px 30px' }}>
                            <div role="table" style={{ display: 'grid', gridTemplateColumns: gradeDetalhe, columnGap: 10, rowGap: 4, fontSize: 11, alignItems: 'center' }}>
                              {['Nome', 'Função', ...(mostraProjetoDetalhe ? ['Projeto'] : []), 'Horário', 'Tipo da hora', ...(temQtd ? ['Qtd.'] : []), 'Horas', 'Noturnas', ...(temValor ? ['Valor'] : [])].map(h => (
                                <div key={h} style={{ fontSize: 10, color: 'var(--tm)', textTransform: 'uppercase', letterSpacing: '.04em', paddingBottom: 3, borderBottom: '.5px solid var(--b)', ...(colunasDireita.includes(h) ? celulaDir : {}) }}>{h}</div>
                              ))}
                              {/* um bloco por RDO: a descrição das atividades em cima e a mão de obra daquele serviço abaixo */}
                              {agruparPorRdo(d.linhas, d.atividades).map((g, _, grupos) => (
                              <Fragment key={g.rdoId}>
                              {(g.texto || grupos.length > 1) && <FaixaRdo rdo={g.rdo} projeto={g.projeto} texto={g.texto} style={{ gridColumn: '1 / -1', marginTop: 4 }} />}
                              {g.linhas.map((l, i) => {
                                const extra = l.tipoHora === 'EXTRA'
                                const { pessoa, funcao } = partesDoNome(l.funcao)
                                return (
                                  <Fragment key={g.rdoId + i}>
                                    <div style={{ fontWeight: 600, color: 'var(--tp)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={l.funcao}>
                                      {pessoa}
                                    </div>
                                    <div style={{ color: 'var(--ts)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{funcao || '—'}</div>
                                    {mostraProjetoDetalhe && <div style={{ color: 'var(--ts)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={l.projeto}>{l.projeto}</div>}
                                    <div style={{ color: 'var(--ts)', fontVariantNumeric: 'tabular-nums' }}>{l.horaEntrada}–{l.horaSaida}</div>
                                    <div>
                                      {extra ? (
                                        <span style={{ display: 'inline-block', padding: '1px 7px', borderRadius: 20, fontSize: 10, fontWeight: 600, color: 'var(--tw)', background: 'color-mix(in srgb, var(--tw) 14%, transparent)' }}>
                                          Extra {l.percentualExtra ?? 50}%
                                        </span>
                                      ) : <span style={{ color: 'var(--tm)' }}>Normal</span>}
                                    </div>
                                    {temQtd && <div style={{ ...celulaDir, color: 'var(--ts)' }}>{l.quantidade}</div>}
                                    <div style={{ ...celulaDir, fontWeight: 600 }}>{fmt(l.horas)}</div>
                                    <div style={{ ...celulaDir, color: l.noturnas > 0 ? 'var(--tpu)' : 'var(--tm)' }}>{l.noturnas > 0 ? fmt(l.noturnas) : '—'}</div>
                                    {temValor && <div style={{ ...celulaDir, color: 'var(--ts)' }}>{l.valor != null ? brl(l.valor) : '—'}</div>}
                                  </Fragment>
                                )
                              })}
                              </Fragment>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                      {ultimoDiaDaSemana.get(d.data) && (() => {
                        const sm = ultimoDiaDaSemana.get(d.data) as SemanaHoras<DiaHoras>
                        return (
                          <tr data-testid="subtotal-semana" style={{ background: 'var(--s2)', fontWeight: 600, fontSize: 11 }}>
                            <td style={{ color: 'var(--ta)' }}><i className="ti ti-calendar-week" style={{ marginRight: 5 }} />Semana {dm(sm.inicio)} a {dm(sm.fim)}<span style={{ color: 'var(--tm)', fontWeight: 400 }}> · {sm.dias.length} dia{sm.dias.length !== 1 ? 's' : ''}</span></td>
                            <td />
                            <td style={celulaDir}>{num(sm.normais)}</td>
                            <td style={{ ...celulaDir, color: sm.extras > 0 ? 'var(--tw)' : undefined }}>{num(sm.extras)}</td>
                            <td style={{ ...celulaDir, color: sm.noturnas > 0 ? 'var(--tpu)' : undefined }}>{num(sm.noturnas)}</td>
                            <td style={celulaDir}>{fmt(sm.total)}</td>
                            {temValor && <td style={celulaDir}>{sm.valor != null ? brl(sm.valor) : '—'}</td>}
                          </tr>
                        )
                      })()}
                    </Fragment>
                  )
                })}
              </tbody>
              {data.dias.length > 0 && (
                <tfoot>
                  <tr style={{ fontWeight: 700 }}>
                    <td style={{ position: 'sticky', bottom: 0, background: 'var(--s1)' }}>Total do período · {t.dias} dia{t.dias !== 1 ? 's' : ''}</td>
                    <td style={{ ...celulaDir, position: 'sticky', bottom: 0, background: 'var(--s1)' }} />
                    <td style={{ ...celulaDir, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{fmt(t.normais)}</td>
                    <td style={{ ...celulaDir, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{fmt(t.extras)}</td>
                    <td style={{ ...celulaDir, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{fmt(t.noturnas)}</td>
                    <td style={{ ...celulaDir, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{fmt(t.total)}</td>
                    {temValor && <td style={{ ...celulaDir, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{t.valor != null ? brl(t.valor) : '—'}</td>}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--tm)', marginTop: 6, maxWidth: 1120 }}>
            Clique numa data para ver as funções do dia. Pessoas: quem tem hora normal e hora extra no mesmo dia conta uma só vez. As horas noturnas (22h às 05h, adicional de {ADICIONAL_NOTURNO_PERCENTUAL}%) já estão dentro do total. Sábados, domingos e feriados aparecem destacados. Não há cadastro de feriados: um dia de semana com hora extra de 100% marcada no H/H é tratado como feriado.
          </div>
          </>)}
        </>
      )}
    </div>
  )
}

// Faixa de cada RDO no detalhe do dia: o que foi executado, acima da mão de obra daquele serviço
function FaixaRdo({ rdo, projeto, texto, style }: { rdo: number; projeto: string; texto: string; style?: CSSProperties }) {
  return (
    <div data-testid="faixa-rdo" style={{ minWidth: 0, padding: '6px 10px', borderRadius: 'var(--r)', background: 'color-mix(in srgb, var(--ta) 9%, transparent)', ...style }}>
      <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--ta)' }}>RDO #{numeroRdo(rdo)} · {projeto} · Atividades executadas</div>
      <div style={{ fontSize: 11, color: texto ? 'var(--tp)' : 'var(--tm)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{texto || 'sem descrição neste RDO'}</div>
    </div>
  )
}

function Dado({ rotulo, valor, cor, sub }: { rotulo: string; valor: string; cor?: string; sub?: string }) {
  return (
    <div>
      <div style={{ fontSize: 9.5, color: 'var(--tm)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{rotulo}</div>
      <div style={{ fontWeight: 600, color: cor }}>{valor}</div>
      {sub && <div style={{ fontSize: 9.5, color: 'var(--tm)' }}>{sub}</div>}
    </div>
  )
}

// Visão por dia no celular: um cartão por dia (toque para abrir o detalhe) e a faixa de subtotal de cada semana
function CartoesDias({ semanas, totais, temValor, abertos, alternar, semDados, status, projetoMostra }: {
  semanas: SemanaHoras<DiaHoras>[]; totais: NonNullable<ReturnType<typeof useRelatorioHoras>['data']>['totais']; temValor: boolean
  abertos: Set<string>; alternar: (d: string) => void; semDados: boolean; status: 'APROVADO' | 'TODOS'; projetoMostra: boolean
}) {
  if (semDados) {
    return (
      <div data-testid="cartoes-horas" style={{ textAlign: 'center', padding: 24, color: 'var(--tm)', fontSize: 12 }}>
        Nenhuma hora registrada no período{status === 'APROVADO' ? ' em RDOs aprovados' : ''}.
      </div>
    )
  }
  return (
    <div data-testid="cartoes-horas" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
      {semanas.map(sm => (
        <Fragment key={sm.inicio}>
          {sm.dias.map(d => {
            const c = TIPO_DIA[d.tipoDia]
            const aberto = abertos.has(d.data)
            return (
              <div key={d.data} data-tipo-dia={d.tipoDia} style={{ border: '.5px solid var(--b)', borderRadius: 'var(--r)', background: c.fundo === 'transparent' ? 'var(--s1)' : c.fundo, overflow: 'hidden' }}>
                <div role="button" tabIndex={0} aria-expanded={aberto} onClick={() => alternar(d.data)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') alternar(d.data) }} style={{ padding: '10px 12px', cursor: 'pointer' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <div>
                      <i className={`ti ${aberto ? 'ti-chevron-down' : 'ti-chevron-right'}`} style={{ marginRight: 4, color: 'var(--tm)' }} />
                      <span style={{ color: 'var(--tm)', fontSize: 11 }}>{NOME_DIA_SEMANA[d.diaSemana].slice(0, 3).toLowerCase()} </span>
                      <span style={{ fontWeight: 600 }}>{fmtData(d.data)}</span>
                      {d.tipoDia !== 'UTIL' && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 600, color: c.cor }}>{c.rotulo}</span>}
                      {(d.tipoDia === 'SABADO' || d.tipoDia === 'DOMINGO') && d.normais > 0 && <i className="ti ti-alert-triangle" title="Há horas normais neste dia de fim de semana: confira se não deveriam ser horas extras." style={{ marginLeft: 6, color: 'var(--tw)' }} />}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{fmt(d.total)} <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--tm)' }}>H/H</span></div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginTop: 8, fontSize: 11 }}>
                    <Dado rotulo="Pessoas" valor={String(d.pessoas)} />
                    <Dado rotulo="Normais" valor={d.normais > 0 ? fmt(d.normais) : '—'} />
                    <Dado rotulo="Extras" valor={d.extras > 0 ? fmt(d.extras) : '—'} cor={d.extras > 0 ? 'var(--tw)' : undefined} />
                    <Dado rotulo="Noturnas" valor={d.noturnas > 0 ? fmt(d.noturnas) : '—'} cor={d.noturnas > 0 ? 'var(--tpu)' : undefined} />
                  </div>
                  {temValor && d.valor != null && <div style={{ marginTop: 6, fontSize: 12, textAlign: 'right', fontWeight: 600 }}>{brl(d.valor)}</div>}
                </div>
                {aberto && (
                  <div style={{ borderTop: '.5px solid var(--b)', padding: '6px 12px 10px' }}>
                    {agruparPorRdo(d.linhas, d.atividades).map((g, _, grupos) => (
                    <Fragment key={g.rdoId}>
                    {(g.texto || grupos.length > 1) && <FaixaRdo rdo={g.rdo} projeto={g.projeto} texto={g.texto} style={{ margin: '6px 0 2px' }} />}
                    {g.linhas.map((l, i) => {
                      const extra = l.tipoHora === 'EXTRA'
                      const { pessoa, funcao } = partesDoNome(l.funcao)
                      return (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderTop: i > 0 ? '.5px dashed var(--b)' : undefined, fontSize: 11.5 }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600 }}>{pessoa}</div>
                            <div style={{ color: 'var(--tm)', fontSize: 10.5 }}>{funcao}{projetoMostra ? ` · ${l.projeto}` : ''}</div>
                            <div style={{ color: 'var(--ts)', fontSize: 10.5, marginTop: 2 }}>
                              {l.horaEntrada}–{l.horaSaida} · {extra ? <span style={{ color: 'var(--tw)', fontWeight: 600 }}>Extra {l.percentualExtra ?? 50}%</span> : 'Normal'}
                              {l.noturnas > 0 && <span style={{ color: 'var(--tpu)' }}> · <i className="ti ti-moon" /> {fmt(l.noturnas)} h</span>}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 600 }}>{fmt(l.horas)} h</div>
                            {temValor && <div style={{ fontSize: 10.5, color: 'var(--ts)' }}>{l.valor != null ? brl(l.valor) : '—'}</div>}
                          </div>
                        </div>
                      )
                    })}
                    </Fragment>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
          <div data-testid="subtotal-semana" style={{ borderRadius: 'var(--r)', background: 'var(--s2)', padding: '8px 12px', fontSize: 11 }}>
            <div style={{ fontWeight: 700, color: 'var(--ta)' }}><i className="ti ti-calendar-week" style={{ marginRight: 5 }} />Semana {dm(sm.inicio)} a {dm(sm.fim)} · {fmt(sm.total)} H/H</div>
            <div style={{ color: 'var(--ts)', marginTop: 2 }}>
              Normais {fmt(sm.normais)} · Extras {fmt(sm.extras)} · Noturnas {fmt(sm.noturnas)}{temValor && sm.valor != null ? ` · ${brl(sm.valor)}` : ''}
            </div>
          </div>
        </Fragment>
      ))}
      <div style={{ border: '.5px solid var(--b)', borderRadius: 'var(--r)', background: 'var(--s2)', padding: '10px 12px', fontWeight: 700, fontSize: 12 }}>
        Total do período · {totais.dias} dia{totais.dias !== 1 ? 's' : ''}: {fmt(totais.total)} H/H
        <div style={{ fontWeight: 400, fontSize: 11, color: 'var(--ts)' }}>
          Normais {fmt(totais.normais)} · Extras {fmt(totais.extras)} · Noturnas {fmt(totais.noturnas)}{temValor && totais.valor != null ? ` · ${brl(totais.valor)}` : ''}
        </div>
      </div>
    </div>
  )
}

// Resumo por pessoa no período: dias trabalhados, horas normais/extras (com o percentual), noturnas e custo
// O que uma pessoa fez no período: cada dia, com as atividades executadas e as horas dela em cada RDO
function DetalhePessoa({ dias, funcao, temValor }: { dias: DiaHoras[]; funcao: string; temValor: boolean }) {
  return (
    <div data-testid="detalhe-pessoa" style={{ display: 'flex', flexDirection: 'column', gap: 10, whiteSpace: 'normal' }}>
      {detalheDaPessoa(dias, funcao).map(({ dia, grupos, horas }) => (
        <div key={dia.data}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 11.5, fontWeight: 600, borderBottom: '.5px solid var(--b)', paddingBottom: 3, marginBottom: 4 }}>
            <span style={{ color: 'var(--tm)', fontWeight: 400 }}>{NOME_DIA_SEMANA[dia.diaSemana].slice(0, 3).toLowerCase()}</span>
            <span>{fmtData(dia.data)}</span>
            {dia.tipoDia !== 'UTIL' && <span style={{ fontSize: 10.5, color: TIPO_DIA[dia.tipoDia].cor }}>{TIPO_DIA[dia.tipoDia].rotulo}</span>}
            <span style={{ marginLeft: 'auto' }}>{fmt(horas)} h</span>
          </div>
          {grupos.map(g => (
            <Fragment key={g.rdoId}>
              {g.texto && <FaixaRdo rdo={g.rdo} projeto={g.projeto} texto={g.texto} />}
              {g.linhas.map((l, i) => (
                <div key={i} style={{ display: 'flex', flexWrap: 'wrap', columnGap: 12, rowGap: 2, padding: '4px 10px', fontSize: 11, color: 'var(--ts)' }}>
                  <span>RDO #{numeroRdo(g.rdo)}{g.texto ? '' : ` · ${g.projeto}`}</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{l.horaEntrada}–{l.horaSaida}</span>
                  <span style={l.tipoHora === 'EXTRA' ? { color: 'var(--tw)', fontWeight: 600 } : undefined}>{l.tipoHora === 'EXTRA' ? `Extra ${l.percentualExtra ?? 50}%` : 'Normal'}</span>
                  {l.noturnas > 0 && <span style={{ color: 'var(--tpu)' }}><i className="ti ti-moon" /> {fmt(l.noturnas)} h</span>}
                  <span style={{ marginLeft: 'auto', fontWeight: 600, color: 'var(--tp)' }}>{fmt(l.horas)} h</span>
                  {temValor && <span style={{ minWidth: 80, textAlign: 'right' }}>{l.valor != null ? brl(l.valor) : '—'}</span>}
                </div>
              ))}
            </Fragment>
          ))}
        </div>
      ))}
    </div>
  )
}

function ResumoPorPessoa({ pessoas, totais, temValor, variosProjetos, status, mobile, dias, abertas, alternar }: {
  dias: DiaHoras[]; abertas: Set<string>; alternar: (p: string) => void
  pessoas: PessoaHoras[]; totais: NonNullable<ReturnType<typeof useRelatorioHoras>['data']>['totais']; temValor: boolean
  variosProjetos: boolean; status: 'APROVADO' | 'TODOS'; mobile: boolean
}) {
  const direita: CSSProperties = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' }
  const cabecalho: CSSProperties = { position: 'sticky', top: 0, zIndex: 2, background: 'var(--s1)' }
  const mostraProjeto = variosProjetos
  if (mobile) {
    return (
      <div data-testid="cartoes-pessoas" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {pessoas.length === 0 && (
          <div style={{ textAlign: 'center', padding: 24, color: 'var(--tm)', fontSize: 12 }}>
            Nenhuma hora registrada no período{status === 'APROVADO' ? ' em RDOs aprovados' : ''}.
          </div>
        )}
        {pessoas.map(p => {
          const { pessoa, funcao } = partesDoNome(p.funcao)
          return (
            <div key={p.funcao} style={{ border: '.5px solid var(--b)', borderRadius: 'var(--r)', background: 'var(--s1)', padding: '10px 12px' }}>
              <div role="button" tabIndex={0} aria-expanded={abertas.has(p.funcao)} onClick={() => alternar(p.funcao)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') alternar(p.funcao) }}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline', cursor: 'pointer' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}><i className={`ti ${abertas.has(p.funcao) ? 'ti-chevron-down' : 'ti-chevron-right'}`} style={{ marginRight: 4, color: 'var(--tm)' }} />{pessoa}</div>
                  <div style={{ fontSize: 11, color: 'var(--tm)' }}>{funcao}{mostraProjeto ? `${funcao ? ' · ' : ''}${p.projetos.join(' / ')}` : ''}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{fmt(p.total)} <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--tm)' }}>H/H</span></div>
                  <div style={{ fontSize: 10, color: 'var(--tm)' }}>{p.dias} dia{p.dias !== 1 ? 's' : ''}</div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 8, fontSize: 11 }}>
                <Dado rotulo="Normais" valor={p.normais > 0 ? fmt(p.normais) : '—'} />
                <Dado rotulo="Extras" valor={p.extras > 0 ? fmt(p.extras) : '—'} cor={p.extras > 0 ? 'var(--tw)' : undefined} sub={p.extras > 0 ? p.extrasPorPercentual.map(e => `${e.percentual}%: ${fmt(e.horas)}`).join(' · ') : undefined} />
                <Dado rotulo="Noturnas" valor={p.noturnas > 0 ? fmt(p.noturnas) : '—'} cor={p.noturnas > 0 ? 'var(--tpu)' : undefined} />
              </div>
              {temValor && <div style={{ marginTop: 6, fontSize: 12, textAlign: 'right', fontWeight: 600 }}>{p.valor != null ? brl(p.valor) : '—'}</div>}
              {abertas.has(p.funcao) && <div style={{ borderTop: '.5px solid var(--b)', marginTop: 8, paddingTop: 8 }}><DetalhePessoa dias={dias} funcao={p.funcao} temValor={temValor} /></div>}
            </div>
          )
        })}
        {pessoas.length > 0 && (
          <div style={{ border: '.5px solid var(--b)', borderRadius: 'var(--r)', background: 'var(--s2)', padding: '10px 12px', fontWeight: 700, fontSize: 12 }}>
            Total · {pessoas.length} pessoa{pessoas.length !== 1 ? 's' : ''}: {fmt(totais.total)} H/H
            <div style={{ fontWeight: 400, fontSize: 11, color: 'var(--ts)' }}>
              Normais {fmt(totais.normais)} · Extras {fmt(totais.extras)} · Noturnas {fmt(totais.noturnas)}{temValor && totais.valor != null ? ` · ${brl(totais.valor)}` : ''}
            </div>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="tw" style={{ marginTop: 8, maxWidth: 1120, maxHeight: '68vh', overflow: 'auto' }}>
      <table className="tbl" data-testid="tabela-pessoas" style={{ tableLayout: 'fixed', width: '100%', minWidth: 720 }}>
        <colgroup>
          <col /><col style={{ width: 150 }} />{mostraProjeto && <col style={{ width: 130 }} />}<col style={{ width: 70 }} /><col style={{ width: 86 }} /><col style={{ width: 150 }} /><col style={{ width: 96 }} /><col style={{ width: 90 }} />
          {temValor && <col style={{ width: 118 }} />}
        </colgroup>
        <thead>
          <tr>
            <th style={cabecalho}>Nome</th>
            <th style={cabecalho}>Função</th>
            {mostraProjeto && <th style={cabecalho}>Projeto</th>}
            <th style={{ ...cabecalho, ...direita }} title="Dias em que a pessoa teve horas lançadas">Dias</th>
            <th style={{ ...cabecalho, ...direita }}>Normais</th>
            <th style={{ ...cabecalho, ...direita }}>Extras</th>
            <th style={{ ...cabecalho, ...direita }} title="Horas entre 22h e 05h (já contam no total)"><i className="ti ti-moon" style={{ marginRight: 3 }} />Noturnas</th>
            <th style={{ ...cabecalho, ...direita }}>Total H/H</th>
            {temValor && <th style={{ ...cabecalho, ...direita }}>Valor</th>}
          </tr>
        </thead>
        <tbody>
          {pessoas.length === 0 ? (
            <tr><td colSpan={6 + (temValor ? 1 : 0) + 1 + (mostraProjeto ? 1 : 0)} style={{ textAlign: 'center', padding: 28, color: 'var(--tm)' }}>
              Nenhuma hora registrada no período{status === 'APROVADO' ? ' em RDOs aprovados' : ''}.
            </td></tr>
          ) : pessoas.map(p => {
            const { pessoa, funcao } = partesDoNome(p.funcao)
            const aberta = abertas.has(p.funcao)
            return (
              <Fragment key={p.funcao}>
              <tr onClick={() => alternar(p.funcao)} aria-expanded={aberta} style={{ cursor: 'pointer' }}>
                <td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.funcao}>
                  <i className={`ti ${aberta ? 'ti-chevron-down' : 'ti-chevron-right'}`} style={{ marginRight: 4, color: 'var(--tm)' }} />
                  <span style={{ fontWeight: 600 }}>{pessoa}</span>
                </td>
                <td style={{ color: 'var(--ts)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{funcao || '—'}</td>
                {mostraProjeto && <td style={{ color: 'var(--ts)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.projetos.join(' / ')}>{p.projetos.join(' / ')}</td>}
                <td style={direita}>{p.dias}</td>
                <td style={{ ...direita, color: p.normais > 0 ? undefined : 'var(--tm)' }}>{p.normais > 0 ? fmt(p.normais) : '—'}</td>
                <td style={{ ...direita, whiteSpace: 'nowrap' }}>
                  {p.extras > 0 ? (
                    <>
                      <span style={{ fontWeight: 600, color: 'var(--tw)' }}>{fmt(p.extras)}</span>
                      <span style={{ display: 'block', fontSize: 10, color: 'var(--tm)' }}>
                        {p.extrasPorPercentual.map(e => `${e.percentual}%: ${fmt(e.horas)}`).join(' · ')}
                      </span>
                    </>
                  ) : <span style={{ color: 'var(--tm)' }}>—</span>}
                </td>
                <td style={{ ...direita, color: p.noturnas > 0 ? 'var(--tpu)' : 'var(--tm)', fontWeight: p.noturnas > 0 ? 600 : 400 }}>{p.noturnas > 0 ? fmt(p.noturnas) : '—'}</td>
                <td style={{ ...direita, fontWeight: 700 }}>{fmt(p.total)}</td>
                {temValor && <td style={direita}>{p.valor != null ? brl(p.valor) : '—'}</td>}
              </tr>
              {aberta && (
                <tr><td colSpan={7 + (temValor ? 1 : 0) + (mostraProjeto ? 1 : 0)} style={{ padding: '6px 14px 12px 30px' }}><DetalhePessoa dias={dias} funcao={p.funcao} temValor={temValor} /></td></tr>
              )}
              </Fragment>
            )
          })}
        </tbody>
        {pessoas.length > 0 && (
          <tfoot>
            <tr style={{ fontWeight: 700 }}>
              <td style={{ position: 'sticky', bottom: 0, background: 'var(--s1)' }}>Total · {pessoas.length} pessoa{pessoas.length !== 1 ? 's' : ''}</td>
              <td style={{ position: 'sticky', bottom: 0, background: 'var(--s1)' }} />
              {mostraProjeto && <td style={{ position: 'sticky', bottom: 0, background: 'var(--s1)' }} />}
              <td style={{ ...direita, position: 'sticky', bottom: 0, background: 'var(--s1)' }} />
              <td style={{ ...direita, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{fmt(totais.normais)}</td>
              <td style={{ ...direita, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{fmt(totais.extras)}</td>
              <td style={{ ...direita, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{fmt(totais.noturnas)}</td>
              <td style={{ ...direita, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{fmt(totais.total)}</td>
              {temValor && <td style={{ ...direita, position: 'sticky', bottom: 0, background: 'var(--s1)' }}>{totais.valor != null ? brl(totais.valor) : '—'}</td>}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

// "PESSOA - FUNÇÃO" → { pessoa, funcao }; nomes sem o hífen ficam inteiros como "pessoa"
function partesDoNome(nome: string): { pessoa: string; funcao: string } {
  const i = nome.indexOf(' - ')
  return i < 0 ? { pessoa: nome, funcao: '' } : { pessoa: nome.slice(0, i), funcao: nome.slice(i + 3) }
}

// Faixa de cartões com título (Horas, Dias especiais, Custo)
function GrupoCartoes({ titulo, colunas, children }: { titulo: string; colunas: number; children: ReactNode }) {
  return (
    <div style={{ flex: colunas > 1 ? `${colunas} 1 ${colunas * 120}px` : '1 1 170px', minWidth: 0 }}>
      <div style={{ fontSize: 10, color: 'var(--tm)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 6 }}>{titulo}</div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))`, gap: 8 }}>{children}</div>
    </div>
  )
}

function MiniCard({ rotulo, valor, cor, sub, destaque }: { rotulo: string; valor: string; cor?: string; sub?: string; destaque?: boolean }) {
  return (
    <div className="kpi" style={destaque ? { borderColor: 'var(--tsu)' } : undefined}>
      <div className="kv" style={{ fontSize: 20, color: cor ?? (destaque ? 'var(--tsu)' : undefined) }}>{valor}</div>
      <div className="kl">{rotulo}</div>
      {/* sempre ocupa a linha de apoio: todos os cartões ficam do mesmo tamanho */}
      <div style={{ fontSize: 10, color: 'var(--tm)', marginTop: 2, minHeight: 14 }}>{sub ?? ' '}</div>
    </div>
  )
}
