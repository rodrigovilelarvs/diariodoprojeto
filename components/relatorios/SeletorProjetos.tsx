'use client'
// Filtro de projetos dos Relatórios: um campo só, com a lista logo abaixo. Dá para digitar no próprio
// campo para achar um projeto; clicar marca ou desmarca. Apagar a busca não mexe no que já está marcado.
// Nada marcado = todos os projetos.

import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent as TeclaReact } from 'react'

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function SeletorProjetos({ projetos, selecionados, onChange, rotuloTodos = 'Todos os projetos' }: {
  projetos: Array<{ id: string; nome: string }>
  selecionados: string[]
  onChange: (ids: string[]) => void
  rotuloTodos?: string
}) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const [ativo, setAtivo] = useState(-1) // linha destacada pelas setas do teclado
  const caixa = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  const idLista = useId()

  const fechar = () => { setAberto(false); setBusca(''); setAtivo(-1) }
  const abrir = () => setAberto(true)

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (!caixa.current?.contains(e.target as Node)) { fechar(); campo.current?.blur() } }
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [aberto])

  const marcados = new Set(selecionados)
  const nomes = projetos.filter(p => marcados.has(p.id)).map(p => p.nome)
  const rotulo = nomes.length === 0 ? rotuloTodos : nomes.length === 1 ? nomes[0] : `${nomes.length} projetos selecionados`
  const termo = semAcento(busca.trim())
  const encontrados = [...projetos].sort((a, b) => a.nome.localeCompare(b.nome)).filter(p => !termo || semAcento(p.nome).includes(termo))
  // a primeira linha é "todos" (some durante a busca)
  const linhas: Array<{ id: string | null; nome: string }> = [...(termo ? [] : [{ id: null, nome: rotuloTodos }]), ...encontrados]

  function escolher(id: string | null) {
    if (id === null) onChange([])
    else onChange(marcados.has(id) ? selecionados.filter(x => x !== id) : [...selecionados, id])
    // continua no campo, com a busca selecionada: é só digitar para procurar o próximo
    campo.current?.focus()
    campo.current?.select()
  }

  function tecla(e: TeclaReact<HTMLInputElement>) {
    if (e.key === 'Escape' || e.key === 'Tab') { fechar(); if (e.key === 'Escape') campo.current?.blur(); return }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      abrir()
      setAtivo(i => linhas.length === 0 ? -1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + linhas.length) % linhas.length)
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const linha = linhas[ativo] ?? (termo && linhas.length === 1 ? linhas[0] : undefined)
      if (linha) escolher(linha.id)
    }
  }

  return (
    <div className="sel-proj" ref={caixa}>
      <div className={`sel-proj-campo${aberto ? ' aberto' : ''}`}>
        <input ref={campo} className="sel-proj-input" data-testid="seletor-projetos" role="combobox" aria-label="Projetos"
          aria-expanded={aberto} aria-controls={idLista} autoComplete="off" spellCheck={false}
          title={nomes.join(', ') || rotuloTodos}
          value={aberto ? busca : rotulo}
          placeholder={nomes.length > 0 ? `${nomes.length} marcado${nomes.length > 1 ? 's' : ''} · digite para buscar` : 'Digite para buscar...'}
          onFocus={abrir} onClick={abrir} onKeyDown={tecla}
          onChange={e => { setBusca(e.target.value); setAtivo(-1); abrir() }} />
        {nomes.length > 0 && (
          <button type="button" className="sel-proj-limpar" aria-label="Limpar seleção" title="Limpar seleção" onClick={() => { onChange([]); setBusca('') }}>×</button>
        )}
        <span className="sel-proj-seta" aria-hidden="true" onMouseDown={e => { e.preventDefault(); if (aberto) { fechar(); campo.current?.blur() } else campo.current?.focus() }} />
      </div>
      {aberto && (
        <div className="sel-proj-lista" id={idLista} role="listbox" aria-label="Escolher projetos" aria-multiselectable="true">
          {linhas.map((l, i) => {
            const marcado = l.id === null ? nomes.length === 0 : marcados.has(l.id)
            return (
              <div key={l.id ?? 'todos'} role="option" aria-selected={marcado} className={`sel-proj-item${marcado ? ' marcado' : ''}${i === ativo ? ' ativo' : ''}`}
                ref={i === ativo ? el => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                onClick={() => escolher(l.id)}>
                <span className="sel-proj-marca" aria-hidden="true">{marcado ? '✓' : ''}</span>
                <span>{l.nome}</span>
              </div>
            )
          })}
          {linhas.length === 0 && <div style={{ padding: 10, fontSize: 11, color: 'var(--tm)' }}>Nenhum projeto encontrado.</div>}
        </div>
      )}
    </div>
  )
}
