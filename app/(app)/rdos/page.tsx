'use client'
// src/app/rdos/page.tsx — Lista de RDOs

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useRdos, useProjetos } from '@/hooks/useEmpresa'
import { useNovoRdo } from '@/components/rdos/NovoRdoModal'
import { useAppAuth } from '@/contexts/AuthContext'
import { Topbar }  from '@/components/layout/Topbar'
import { KpiCard, RdoStatusBadge, Skeleton, AutocompleteSearchInput } from '@/components/ui'
import { toast }   from 'sonner'
import { gerarPdfRdo } from '@/lib/pdf'
import { api, mensagemErro } from '@/lib/api'
import { baixarTodosRdosPdf } from '@/lib/download-projeto'
import { atalhosDePeriodo } from '@/lib/horas-relatorio'
import { numeroRdo, fmtData } from '@/lib/format'
import { urlDoRdo } from '@/lib/rdo-display'
import { gravarProjetos, projetosDaConsulta } from '@/lib/filtro-projetos'
import { SeletorProjetos } from '@/components/relatorios/SeletorProjetos'
import type { Rdo } from '@/lib/types'

export default function RdosPage() {
  return (
    <Suspense fallback={<div className="main"><div className="content"><Skeleton h={300} /></div></div>}>
      <RdosContent />
    </Suspense>
  )
}

// projetoIdFixo: quando informado, trava o filtro nesse projeto e omite o Topbar —
// usado para embutir a lista dentro do modal "RDOs do projeto" no resumo do projeto.
// modoAprovacao: tela dedicada do item "Aprovação" do menu — só os RDOs pendentes de aprovação, sem o
// filtro de status e sem o botão de novo RDO (ver app/(app)/aprovacao/page.tsx).
export function RdosContent({ projetoIdFixo, modoAprovacao }: { projetoIdFixo?: string; modoAprovacao?: boolean } = {}) {
  const router  = useRouter()
  const { abrirNovoRdo } = useNovoRdo()
  const searchParams = useSearchParams()
  const { session } = useAppAuth()
  // Os filtros podem vir na URL (ao voltar da tela de aprovação com a fila filtrada)
  const [busca, setBusca] = useState(() => searchParams.get('busca') ?? '')
  const [buscaAplicada, setBuscaAplicada] = useState(() => (searchParams.get('busca') ?? '').trim())
  const [statusLista, setStatus] = useState(() => searchParams.get('status') ?? '')
  // Na tela de Aprovação o status é sempre "pendente de aprovação" (só o que está liberado para aprovar)
  const status = modoAprovacao ? 'PENDENTE_APROVACAO' : statusLista
  const [grupo, setGrupo] = useState(() => searchParams.get('grupo') ?? '')
  // Um, vários ou nenhum (= todos) projeto marcado
  const [projetoIds, setProjetoIds] = useState<string[]>(() => projetoIdFixo ? [projetoIdFixo] : projetosDaConsulta(new URLSearchParams(searchParams.toString())))
  const [pagina, setPagina] = useState(1)
  // Período (data do RDO): filtra a lista e o download em lote
  const [dataInicio, setDataInicio] = useState(() => searchParams.get('dataInicio') ?? '')
  const [dataFim, setDataFim] = useState(() => searchParams.get('dataFim') ?? '')
  const atalhos = useMemo(() => atalhosDePeriodo(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })), [])
  const mudarPeriodo = (inicio: string, fim: string) => { setDataInicio(inicio); setDataFim(fim); setPagina(1) }
  const [baixando, setBaixando] = useState<{ feito: number; total: number } | null>(null)
  const [sortBy, setSortBy]   = useState<'numero' | 'projeto' | 'grupo' | 'data' | 'gestor' | 'status'>('numero')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  function ordenarPor(campo: typeof sortBy) {
    if (sortBy === campo) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(campo)
      setSortDir('asc')
    }
    setPagina(1)
  }

  // Links antigos (/rdos?status=PENDENTE_APROVACAO) vão para a tela de Aprovação
  useEffect(() => {
    if (modoAprovacao || projetoIdFixo) return
    if (searchParams.get('status') === 'PENDENTE_APROVACAO') {
      const q = new URLSearchParams(searchParams.toString())
      q.delete('status')
      router.replace(`/aprovacao${q.toString() ? `?${q.toString()}` : ''}`)
    }
  }, [modoAprovacao, projetoIdFixo, searchParams, router])

  // A busca é feita no servidor (todas as páginas): espera a pessoa parar de digitar
  useEffect(() => {
    const t = setTimeout(() => { setBuscaAplicada(busca.trim()); setPagina(1) }, 350)
    return () => clearTimeout(t)
  }, [busca])

  const { data: projetos } = useProjetos()
  const grupos = Array.from(new Set((projetos ?? []).map(p => p.grupo).filter(Boolean) as string[])).sort()

  const { data, isLoading } = useRdos({ status: status || undefined, projetoIds, grupo: grupo || undefined, busca: buscaAplicada || undefined, dataInicio: dataInicio || undefined, dataFim: dataFim || undefined, pagina, sortBy, sortDir, contagens: true })
  // nome de cada projeto marcado (um que não venha no cadastro ainda aparece pelo nome que está nos RDOs)
  const nomeDoProjeto = (id: string) => (projetos ?? []).find(p => p.id === id)?.nome ?? data?.rdos.find(r => r.projeto.id === id)?.projeto.nome
  const opcoesProjetos = [
    ...(projetos ?? []).map(p => ({ id: p.id, nome: p.nome })),
    ...projetoIds.filter(id => !(projetos ?? []).some(p => p.id === id)).map(id => ({ id, nome: nomeDoProjeto(id) ?? 'Projeto selecionado' })),
  ]
  const umProjeto = projetoIds.length === 1 ? projetoIds[0] : undefined

  const rdos    = data?.rdos ?? []
  // Cartões: somam os RDOs de todas as páginas (e ignoram o filtro de status, para continuarem
  // mostrando o quadro completo do projeto/busca). Sem a contagem do servidor, cai para o total.
  const porStatus = data?.porStatus
  const total   = porStatus ? Object.values(porStatus).reduce((a, b) => a + b, 0) : (data?.total ?? 0)
  // Paginação: conta só os RDOs que a lista está mostrando (com o filtro de status), não o total dos cartões
  const totalLista = data?.total ?? 0
  const aprovados = porStatus ? (porStatus.APROVADO ?? 0) : rdos.filter(r => r.status === 'APROVADO').length
  const pendentes = porStatus ? (porStatus.PENDENTE_APROVACAO ?? 0) : rdos.filter(r => r.status === 'PENDENTE_APROVACAO').length
  const rascunhos = porStatus ? (porStatus.RASCUNHO ?? 0) : rdos.filter(r => r.status === 'RASCUNHO').length

  const filtrados = rdos

  // Aberto pelo filtro "pendentes" (item Aprovação do menu): as setas do RDO passam a andar só
  // pelos RDOs pendentes de assinatura (modo fila — ver NavegacaoRdos), e só pelos que batem
  // com os filtros ativos (projeto, grupo, busca).
  const abrirRdo = (r: { id: string; status: string }) => {
    if (status !== 'PENDENTE_APROVACAO') return urlDoRdo(r)
    const q = new URLSearchParams({ fila: 'pendentes' })
    gravarProjetos(q, projetoIds)
    if (grupo) q.set('grupo', grupo)
    if (buscaAplicada) q.set('busca', buscaAplicada)
    return `${urlDoRdo(r)}?${q.toString()}`
  }

  async function handleNovoRdo() {
    // Abre a janela de Novo RDO (já com o projeto do filtro, quando há um só marcado)
    abrirNovoRdo({ projetoId: umProjeto })
  }

  // Download em lote: os RDOs dos projetos marcados que o filtro mostra (todas as páginas), um PDF por RDO em um .zip
  const nomeProjeto = (umProjeto && nomeDoProjeto(umProjeto)) || 'projeto'
  async function handleBaixarLote() {
    if (projetoIds.length === 0 || totalLista === 0) return
    const pergunta = umProjeto
      ? `Baixar ${totalLista} RDO(s) de "${nomeProjeto}" em um arquivo .zip (um PDF por RDO)?`
      : `Baixar ${totalLista} RDO(s) de ${projetoIds.length} projetos em um arquivo .zip (um PDF por RDO, com uma pasta por projeto)?`
    if (!window.confirm(pergunta)) return
    setBaixando({ feito: 0, total: totalLista })
    try {
      const r = await baixarTodosRdosPdf(projetoIds, nomeProjeto, session?.tenantNome, (feito, total) => setBaixando({ feito, total }), {
        status: status || undefined, grupo: grupo || undefined, busca: buscaAplicada || undefined, dataInicio: dataInicio || undefined, dataFim: dataFim || undefined,
      })
      if (r.falhas.length > 0) toast.warning(`${r.baixados} RDO(s) baixados; ${r.falhas.length} não puderam ser gerados (veja a lista dentro do .zip).`)
      else toast.success(`${r.baixados} RDO(s) baixados em .zip!`)
    } catch (err) {
      toast.error(mensagemErro(err, 'Erro ao baixar os RDOs.'))
    } finally {
      setBaixando(null)
    }
  }

  const [exportandoId, setExportandoId] = useState<string | null>(null)

  async function handleExportarPdf(id: string) {
    setExportandoId(id)
    try {
      const rdoCompleto = await api.get<Rdo>(`/api/app/rdos/${id}`)
      await gerarPdfRdo(rdoCompleto, session?.tenantNome)
      toast.success('PDF gerado!')
    } catch {
      toast.error('Erro ao gerar PDF.')
    } finally {
      setExportandoId(null)
    }
  }

  const conteudo = (
    <>
        {modoAprovacao ? (
          <div className="kgrid" style={{ gridTemplateColumns: 'minmax(0, 260px)' }}>
            <KpiCard icon="ti-clock" valor={pendentes} label="Aguardando aprovação" cor="var(--tw)" />
          </div>
        ) : (
          <div className="kgrid" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
            <KpiCard icon="ti-file-text"  valor={total}     label="Total de RDOs" />
            <KpiCard icon="ti-check"      valor={aprovados} label="Aprovados"    cor="var(--tsu)" />
            <KpiCard icon="ti-clock"      valor={pendentes} label="Pendentes"    cor="var(--tw)" />
            <KpiCard icon="ti-pencil"     valor={rascunhos} label="Rascunhos"    cor="var(--tm)" />
          </div>
        )}

        <div className="fr-row">
          <AutocompleteSearchInput placeholder="Buscar por projeto, número, data ou gestor..." value={busca} onChange={setBusca}
            opcoes={Array.from(new Map(rdos.map(r => [r.projeto.id, r.projeto.nome])).entries()).map(([id, nome]) => ({ id, label: nome }))} />
          {!projetoIdFixo && (
            <SeletorProjetos projetos={opcoesProjetos} selecionados={projetoIds} onChange={ids => { setProjetoIds(ids); setPagina(1) }} />
          )}
          {!projetoIdFixo && (
            <select className="fsel" value={grupo} onChange={e => { setGrupo(e.target.value); setPagina(1) }}>
              <option value="">Todos os grupos</option>
              {grupos.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          )}
          {!modoAprovacao && (
            <select className="fsel" value={status} onChange={e => { setStatus(e.target.value); setPagina(1) }}>
              <option value="">Todos os status</option>
              <option value="APROVADO">Aprovado</option>
              <option value="PENDENTE_APROVACAO">Pendente</option>
              <option value="RASCUNHO">Rascunho</option>
            </select>
          )}
          {/* Só aqui dentro do modal "RDOs do projeto" (sem Topbar, ver abaixo)
              — na página normal esse botão duplicava o do Topbar. */}
          {projetoIdFixo && (
            <button className="btn btn-p btn-sm" onClick={() => abrirNovoRdo({ projetoId: projetoIdFixo })}>
              <i className="ti ti-plus" /> Novo RDO
            </button>
          )}
        </div>

        {!modoAprovacao && (
          <div className="fr-row" data-testid="periodo-rdos" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
            {/* as duas datas andam juntas (no celular ocupam a linha inteira) */}
            <span className="periodo-datas">
              <span className="periodo-rotulo" style={{ fontSize: 11, color: 'var(--tm)' }}>Período:</span>
              <input type="date" className="fsel" aria-label="Período: de" value={dataInicio} max={dataFim || undefined} onChange={e => mudarPeriodo(e.target.value, dataFim)} />
              <span style={{ fontSize: 11, color: 'var(--tm)' }}>até</span>
              <input type="date" className="fsel" aria-label="Período: até" value={dataFim} min={dataInicio || undefined} onChange={e => mudarPeriodo(dataInicio, e.target.value)} />
            </span>
            {atalhos.map(a => {
              const ativo = dataInicio === a.inicio && dataFim === a.fim
              return (
                <button key={a.id} type="button" className="btn btn-sm" aria-pressed={ativo} onClick={() => mudarPeriodo(a.inicio, a.fim)}
                  style={ativo ? { borderColor: 'var(--ta)', color: 'var(--ta)', fontWeight: 600 } : undefined}>
                  {a.rotulo}
                </button>
              )
            })}
            {(dataInicio || dataFim) && (
              <button type="button" className="btn btn-sm" onClick={() => mudarPeriodo('', '')}><i className="ti ti-x" /> Limpar período</button>
            )}
            <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {projetoIds.length === 0 && <span style={{ fontSize: 11, color: 'var(--tm)' }}>Escolha um ou mais projetos para baixar em lote</span>}
              <button type="button" className="btn btn-sm" data-testid="baixar-lote" onClick={handleBaixarLote} disabled={projetoIds.length === 0 || isLoading || totalLista === 0 || !!baixando}>
                <i className="ti ti-file-download" /> {baixando ? `Gerando RDOs... ${baixando.feito}/${baixando.total}` : `Baixar RDOs (ZIP)${projetoIds.length > 0 && totalLista > 0 ? ` · ${totalLista}` : ''}`}
              </button>
            </span>
          </div>
        )}

        <div className="tw tw-rdos">
          <table className="tbl">
            <thead>
              <tr>
                <ThOrdenavel campo="numero"  label="#"                sortBy={sortBy} sortDir={sortDir} onClick={ordenarPor} />
                <ThOrdenavel campo="projeto" label="Projeto"          sortBy={sortBy} sortDir={sortDir} onClick={ordenarPor} />
                {!projetoIdFixo && <ThOrdenavel campo="grupo" label="Grupo" className="col-sec" sortBy={sortBy} sortDir={sortDir} onClick={ordenarPor} />}
                <ThOrdenavel campo="data"    label="Data"             sortBy={sortBy} sortDir={sortDir} onClick={ordenarPor} />
                <ThOrdenavel campo="gestor"  label="Gestor do Projeto" className="col-sec" sortBy={sortBy} sortDir={sortDir} onClick={ordenarPor} />
                <ThOrdenavel campo="status"  label="Status"           sortBy={sortBy} sortDir={sortDir} onClick={ordenarPor} />
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={projetoIdFixo ? 6 : 7}><Skeleton h={200} /></td></tr>
              ) : filtrados.length === 0 ? (
                <tr><td colSpan={projetoIdFixo ? 6 : 7} style={{ textAlign: 'center', padding: 32, color: 'var(--tm)' }}>{modoAprovacao ? 'Nenhum RDO aguardando aprovação.' : 'Nenhum RDO encontrado.'}</td></tr>
              ) : filtrados.map(r => (
                <tr key={r.id} onClick={() => router.push(abrirRdo(r))}>
                  {/* número e "Abrir" são links de verdade: abrem o RDO mesmo que o clique na linha não responda, e aceitam abrir em nova aba */}
                  <td style={{ fontSize: 11, fontWeight: 600 }}><Link href={abrirRdo(r)} onClick={e => e.stopPropagation()} style={{ color: 'var(--ta)', textDecoration: 'none' }}>#{numeroRdo(r.numero)}</Link></td>
                  <td style={{ fontSize: 12, fontWeight: 500 }}>{r.projeto.nome}</td>
                  {!projetoIdFixo && <td className="col-sec" style={{ fontSize: 11, color: 'var(--ts)' }}>{r.projeto.grupo ?? '—'}</td>}
                  <td style={{ fontSize: 11, color: 'var(--ts)' }}>
                    {fmtData(r.data)}
                  </td>
                  <td className="col-sec" style={{ fontSize: 11, color: 'var(--ts)' }}>{r.projeto.gestor?.nome ?? '—'}</td>
                  <td><RdoStatusBadge status={r.status} assinaturas={r.assinaturas} /></td>
                  <td>
                    <div className="proj-ac" style={{ justifyContent: 'flex-end' }}>
                      <Link href={abrirRdo(r)} className="proj-ab" onClick={e => e.stopPropagation()} title="Abrir" style={{ textDecoration: 'none' }}>
                        <i className="ti ti-eye" /> Abrir
                      </Link>
                      <button className="proj-ab" disabled={exportandoId === r.id} onClick={e => { e.stopPropagation(); handleExportarPdf(r.id) }} title="Exportar PDF">
                        <i className={`ti ${exportandoId === r.id ? 'ti-loader' : 'ti-file-export'}`} /> PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Paginação */}
        {totalLista > 20 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 8 }}>
            <button className="btn btn-sm" disabled={pagina <= 1} onClick={() => setPagina(p => p - 1)}>
              <i className="ti ti-chevron-left" />
            </button>
            <span style={{ fontSize: 11, color: 'var(--ts)', padding: '3px 8px' }}>
              {pagina} / {Math.ceil(totalLista / 20)}
            </span>
            <button className="btn btn-sm" disabled={pagina >= Math.ceil(totalLista / 20)} onClick={() => setPagina(p => p + 1)}>
              <i className="ti ti-chevron-right" />
            </button>
          </div>
        )}
    </>
  )

  if (projetoIdFixo) {
    return <div className="content" style={{ paddingTop: 0 }}>{conteudo}</div>
  }

  return (
    <div className="main">
      <Topbar
        titulo={modoAprovacao ? 'Aprovação' : 'Lista de RDOs'}
        subtitulo={projetoIds.length > 0
          ? `Filtrado por: ${umProjeto ? nomeDoProjeto(umProjeto) ?? 'projeto selecionado' : `${projetoIds.length} projetos`}`
          : modoAprovacao ? 'RDOs enviados que aguardam aprovação' : 'Todos os registros diários de obra'}
        acoes={
          <>
            {projetoIds.length > 0 && (
              <button className="btn btn-sm" onClick={() => { setProjetoIds([]); setPagina(1); router.push(modoAprovacao ? '/aprovacao' : '/rdos') }}>
                <i className="ti ti-x" /> Limpar filtro de projeto
              </button>
            )}
            {!modoAprovacao && (
              <button className="btn btn-p btn-sm" onClick={handleNovoRdo}>
                <i className="ti ti-plus" /> Novo RDO
              </button>
            )}
          </>
        }
      />
      <div className="content">{conteudo}</div>
    </div>
  )
}

type CampoOrdenacao = 'numero' | 'projeto' | 'grupo' | 'data' | 'gestor' | 'status'

function ThOrdenavel({ campo, label, className, sortBy, sortDir, onClick }: {
  campo: CampoOrdenacao
  label: string
  className?: string
  sortBy: CampoOrdenacao
  sortDir: 'asc' | 'desc'
  onClick: (campo: CampoOrdenacao) => void
}) {
  const ativo = sortBy === campo
  return (
    <th
      className={className}
      onClick={() => onClick(campo)}
      style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
      title="Clique para ordenar"
    >
      {label}
      <i
        className={`ti ${ativo ? (sortDir === 'asc' ? 'ti-chevron-up' : 'ti-chevron-down') : 'ti-selector'}`}
        style={{ marginLeft: 4, fontSize: 11, opacity: ativo ? 1 : 0.4, verticalAlign: 'middle' }}
      />
    </th>
  )
}
