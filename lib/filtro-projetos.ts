// Seleção de projetos dos relatórios: a URL aceita `projetoIds=a,b,c` (um ou mais); `projetoId=a` continua valendo.

export function projetosDaConsulta(params: URLSearchParams): string[] {
  const ids = [params.get('projetoId'), ...(params.get('projetoIds') ?? '').split(',')]
  return Array.from(new Set(ids.map(i => (i ?? '').trim()).filter(Boolean)))
}

// Condição sobre o id do projeto: os pedidos (menos os que a pessoa não pode ver) ou, sem pedido, todos menos os ocultos
export function filtroIdDeProjetos(pedidos: string[], ocultos: string[]): { id?: string | { in: string[] } | { notIn: string[] } } {
  if (pedidos.length === 0) return ocultos.length > 0 ? { id: { notIn: ocultos } } : {}
  const visiveis = pedidos.filter(id => !ocultos.includes(id))
  return { id: visiveis.length === 1 ? visiveis[0] : { in: visiveis } }
}

// Grava a seleção numa URL: um projeto vai como `projetoId` (links antigos seguem iguais); vários, como `projetoIds`
export function gravarProjetos(params: URLSearchParams, ids: string[]) {
  if (ids.length === 1) params.set('projetoId', ids[0])
  else if (ids.length > 1) params.set('projetoIds', [...ids].sort().join(','))
}
