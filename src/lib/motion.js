// Tokens de movimento — espelham as variáveis de src/styles/tokens.css.
export const spring = { type: 'spring', stiffness: 260, damping: 18 }          // ações do usuário
export const springSoft = { type: 'spring', stiffness: 380, damping: 34 }      // indicadores, modais
export const springPop = { type: 'spring', stiffness: 520, damping: 22 }       // "pulo" de seletores
export const enter = { duration: 0.8, ease: [0.22, 1, 0.36, 1] }               // power4.out
export const quick = { duration: 0.34, ease: [0.55, 0, 1, 0.45] }              // power3.in
export const instant = { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
export const STAGGER = 0.06

export const riseIn = {
  hidden: { opacity: 0, y: 32 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { ...enter, delay: i * STAGGER } }),
}

export const maskLine = {
  hidden: { y: '110%' },
  show: (i = 0) => ({ y: '0%', transition: { ...enter, delay: 0.1 + i * 0.08 } }),
}
