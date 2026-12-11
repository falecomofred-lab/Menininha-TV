// A API do iptv-org devolve os nomes dos paises em ingles. Traduzimos os mais
// frequentes para o portugues; o resto continua com o nome original.
export const PT = {
  US: 'Estados Unidos', IN: 'India', RU: 'Russia', DE: 'Alemanha', BR: 'Brasil',
  ES: 'Espanha', IT: 'Italia', DO: 'Republica Dominicana', CL: 'Chile',
  SE: 'Suecia', TR: 'Turquia', GB: 'Reino Unido', FR: 'Franca',
  NL: 'Holanda', PE: 'Peru', AR: 'Argentina', MX: 'Mexico', CA: 'Canada',
  UA: 'Ucrania', CN: 'China', HU: 'Hungria', ID: 'Indonesia', IR: 'Ira',
  CO: 'Colombia', PL: 'Polonia', PK: 'Paquistao', EC: 'Equador',
  BO: 'Bolivia', HN: 'Honduras', RO: 'Romenia', VN: 'Vietna', GR: 'Grecia',
  KR: 'Coreia do Sul', VE: 'Venezuela', CZ: 'Republica Tcheca',
  TH: 'Tailandia', CR: 'Costa Rica', BG: 'Bulgaria', RS: 'Servia',
  GT: 'Guatemala', PY: 'Paraguai', PT: 'Portugal', IQ: 'Iraque',
  SA: 'Arabia Saudita', NG: 'Nigeria', PH: 'Filipinas', SK: 'Eslovaquia',
  AU: 'Australia', BE: 'Belgica', KE: 'Quenia', AE: 'Emirados Arabes Unidos',
  MN: 'Mongolia', KZ: 'Cazaquistao', SV: 'El Salvador', JP: 'Japao',
  CH: 'Suica', AT: 'Austria', NO: 'Noruega', DK: 'Dinamarca',
  FI: 'Finlandia', IL: 'Israel', EG: 'Egito', MA: 'Marrocos', ZA: 'Africa do Sul',
  NZ: 'Nova Zelandia', IE: 'Irlanda', UY: 'Uruguai', CU: 'Cuba', PA: 'Panama',
  NI: 'Nicaragua', PR: 'Porto Rico', HR: 'Croacia', SI: 'Eslovenia',
  LT: 'Lituania', LV: 'Letonia', EE: 'Estonia', BY: 'Bielorrussia',
  GE: 'Georgia', AM: 'Armenia', AZ: 'Azerbaijao', TW: 'Taiwan',
  MY: 'Malasia', SG: 'Singapura', BD: 'Bangladesh', LK: 'Sri Lanka',
  NP: 'Nepal', AF: 'Afeganistao', SY: 'Siria', LB: 'Libano', JO: 'Jordania',
  QA: 'Catar', KW: 'Kuwait', DZ: 'Argelia', TN: 'Tunisia', LY: 'Libia',
  SD: 'Sudao', ET: 'Etiopia', GH: 'Gana', SN: 'Senegal', CI: 'Costa do Marfim',
}

/** Remove acentos para a busca funcionar com ou sem eles. */
export function semAcento(t) {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Nome em portugues quando conhecido, senao o nome original da API. */
export function nomePais(p) {
  return PT[p.code] || p.name
}
