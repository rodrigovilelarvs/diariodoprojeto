'use client'
// Filtro de projetos dos Relatórios: escolhe um, vários ou todos (nada marcado = todos).

import { useEffect, useRef, useState } from 'react'

export function SeletorProjetos({ projetos, selecionados, onChange, rotuloTodos = 'Todos os projetos' }: {
  projetos: Array<{ id: string; nome: string }>
  selecionados: string[]
  onChange: (ids: string[]) => void
  rotuloTodos?: string
}) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const caixa = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])

  const marcados = new Set(selecionados)
  const nomes = projetos.filter(p => marcados.has(p.id)).map(p => p.nome)
  const rotulo = nomes.length === 0 ? rotuloTodos : nomes.length === 1 ? nomes[0] : `${nomes.length} projetos selecionados`
  const termo = busca.trim().toLowerCase()
  const visiveis = [...projetos].sort((a, b) => a.nome.localeCompare(b.nome)).filter(p => !termo || p.nome.toLowerCase().includes(termo))
  const alternar = (id: string) => onChange(marcados.has(id) ? selecionados.filter(x => x !== id) : [...selecionados, id])

  return (
    <div className="sel-proj" ref={caixa}>
      <button type="button" className="fsel sel-proj-botao" data-testid="seletor-projetos" aria-haspopup="true" aria-expanded={aberto}
        title={nomes.join(', ') || rotuloTodos} onClick={() => { setAberto(a => !a); setBusca('') }}>
        <span>{rotulo}</span>
        <i className={`ti ${aberto ? 'ti-chevron-up' : 'ti-chevron-down'}`} />
      </button>
      {aberto && (
        <div className="sel-proj-painel" role="group" aria-label="Escolher projetos">
          <input className="fi" aria-label="Buscar projeto" placeholder="Buscar projeto..." value={busca} onChange={e => setBusca(e.target.value)} autoFocus />
          <div className="sel-proj-lista">
            {!termo && (
              <label className="sel-proj-item" style={{ fontWeight: 600 }}>
                <input type="checkbox" checked={nomes.length === 0} onChange={() => onChange([])} />
                <span>{rotuloTodos}</span>
              </label>
            )}
            {visiveis.map(p => (
              <label key={p.id} className="sel-proj-item">
                <input type="checkbox" checked={marcados.has(p.id)} onChange={() => alternar(p.id)} />
                <span>{p.nome}</span>
              </label>
            ))}
            {visiveis.length === 0 && <div style={{ padding: 10, fontSize: 11, color: 'var(--tm)' }}>Nenhum projeto encontrado.</div>}
          </div>
          <div className="sel-proj-rodape">
            {termo && visiveis.length > 0 && (
              <button type="button" className="btn btn-sm" onClick={() => onChange(Array.from(new Set([...selecionados, ...visiveis.map(p => p.id)])))}>
                Marcar os encontrados
              </button>
            )}
            <button type="button" className="btn btn-sm" disabled={selecionados.length === 0} onClick={() => onChange([])}>Limpar seleção</button>
            <button type="button" className="btn btn-sm btn-p" style={{ marginLeft: 'auto' }} onClick={() => setAberto(false)}>Pronto</button>
          </div>
        </div>
      )}
    </div>
  )
}
