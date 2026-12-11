import { createContext, useCallback, useContext, useState } from 'react'

const Ctx = createContext(() => {})
export const useToast = () => useContext(Ctx)

/**
 * Avisos curtos no canto. Existe porque acao sem retorno visivel parece que
 * nao funcionou: favoritar um canal sem feedback fazia o usuario clicar duas
 * vezes e desfavoritar sem perceber.
 */
export function ToastProvider({ children }) {
  const [itens, setItens] = useState([])

  const mostrar = useCallback((texto, icone = '') => {
    const id = `${texto}-${itens.length}-${performance.now()}`
    setItens((p) => [...p, { id, texto, icone }])
    setTimeout(() => setItens((p) => p.filter((t) => t.id !== id)), 2600)
  }, [itens.length])

  return (
    <Ctx.Provider value={mostrar}>
      {children}
      <div className="fixed bottom-6 right-6 z-[90] flex flex-col gap-2 pointer-events-none">
        {itens.map((t) => (
          <div
            key={t.id}
            className="animate-toast bg-white/10 backdrop-blur-md border border-white/15
                       text-white text-sm px-4 py-2.5 rounded-lg shadow-2xl flex items-center gap-2"
          >
            {t.icone && <span className="text-base leading-none">{t.icone}</span>}
            {t.texto}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
