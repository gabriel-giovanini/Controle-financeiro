// Arquivo escolhido fora da página Extratos (ex.: aviso "Corrigir nomes" no topo),
// entregue à página Extratos quando ela abrir.
let pending = null
export const setPendingFile = (f) => { pending = f }
export const takePendingFile = () => { const f = pending; pending = null; return f }
