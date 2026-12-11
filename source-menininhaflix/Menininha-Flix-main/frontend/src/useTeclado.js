import { useEffect } from 'react'

/**
 * Navegacao por teclado e por controle remoto de TV.
 *
 * Este e o recurso que mais muda o app na pratica: numa smart TV voce nao tem
 * mouse. O controle manda as mesmas teclas de seta e Enter que um teclado, e
 * o navegador da TV entrega como keydown - entao a mesma implementacao serve
 * para os dois.
 *
 * Setas    - anda entre os cards, respeitando a geometria da tela
 * Enter    - abre o canal em foco
 * F        - favorita o canal em foco
 * /        - vai para a busca
 * Esc      - sai da busca / volta ao topo
 */
export default function useTeclado({ ativo = true } = {}) {
  useEffect(() => {
    if (!ativo) return

    const cards = () =>
      [...document.querySelectorAll('[data-card]')].filter((el) => el.offsetParent !== null)

    const focar = (el) => {
      if (!el) return
      el.focus({ preventScroll: true })
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
    }

    const aoTeclar = (e) => {
      const digitando =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      const confirmar = ['Enter', 'NumpadEnter', 'Select'].includes(e.key)
      const voltar = ['Escape', 'GoBack', 'BrowserBack', 'Backspace'].includes(e.key)

      if (e.key === '/' && !digitando) {
        e.preventDefault()
        document.querySelector('[data-busca]')?.click()
        setTimeout(() => document.querySelector('input[placeholder^="Buscar"]')?.focus(), 60)
        return
      }

      if (digitando) {
        if (voltar) e.target.blur()
        return
      }

      const lista = cards()
      if (!lista.length) return

      const atual = document.activeElement?.closest('[data-card]')
      const i = lista.indexOf(atual)

      // nada em foco ainda: a primeira seta pega o primeiro card
      if (i === -1) {
        if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault()
          focar(lista[0])
        }
        return
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault()
        focar(lista[Math.min(i + 1, lista.length - 1)])
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        focar(lista[Math.max(i - 1, 0)])
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        // procura o card mais proximo na horizontal, na fileira de cima/baixo
        const r = atual.getBoundingClientRect()
        const paraBaixo = e.key === 'ArrowDown'
        const candidatos = lista
          .map((el) => ({ el, b: el.getBoundingClientRect() }))
          .filter(({ b }) => (paraBaixo ? b.top > r.top + 8 : b.top < r.top - 8))
        if (!candidatos.length) return
        const linha = paraBaixo
          ? Math.min(...candidatos.map((c) => c.b.top))
          : Math.max(...candidatos.map((c) => c.b.top))
        const mesmaLinha = candidatos.filter(({ b }) => Math.abs(b.top - linha) < 12)
        const alvo = mesmaLinha.reduce((melhor, c) =>
          Math.abs(c.b.left - r.left) < Math.abs(melhor.b.left - r.left) ? c : melhor
        )
        focar(alvo.el)
      } else if (confirmar) {
        e.preventDefault()
        atual.click()
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        atual.querySelector('[data-fav]')?.click()
      } else if (voltar) {
        window.scrollTo({ top: 0, behavior: 'smooth' })
        atual.blur()
      }
    }

    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [ativo])
}
