// Inline illustrations scale with the HUD, including the smallest shop prices.
const start = '<svg viewBox="0 0 64 64" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"'
// The same silhouettes mark teams on the board, in the coach and in the guide.
export const teams = {
  ally: {
    color: '#087cdf',
    edge: '#093570',
    shape: 'M32 3L59 12V29Q59 48 32 61Q5 48 5 29V12Z',
    symbol: 'M32 11L38 23L52 25L42 35L44 49L32 42L20 49L22 35L12 25L26 23Z',
  },
  foe: {
    color: '#ed2944',
    edge: '#761433',
    shape: 'M18 4H46L60 18V41L32 61L4 41V18Z',
    symbol:
      'M21 41Q13 40 13 29C13 6 51 6 51 29Q51 40 43 41V47H37V42H34V47H30V42H27V47H21ZM18 24Q17 39 29 32V29ZM46 24L35 29V32Q47 39 46 24Z',
  },
  pip: {
    color: '#56a721',
    edge: '#285924',
    shape: 'M32 3Q61 3 61 29Q61 48 32 61Q3 48 3 29Q3 3 32 3Z',
    symbol:
      'M16 37C16 23 25 12 32 12S48 24 48 37Q48 51 32 51Q16 51 16 37ZM24 28a4 4 0 1 0 8 0a4 4 0 1 0-8 0M34 38a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z',
  },
}
export type Team = keyof typeof teams
const badge = ({ color, edge, shape, symbol }: typeof teams.ally) =>
  '<path stroke="' +
  edge +
  '" stroke-width="6" fill="' +
  color +
  '" d="' +
  shape +
  '"/><path fill="white" fill-rule="evenodd" d="' +
  symbol +
  '"/>'
const glyphs = {
  egg: '<path d="M8 39C8 22 20 3 32 3S56 22 56 39Q56 60 32 60Q8 60 8 39" stroke="#55291c" stroke-width="4" fill="#ffefb4"/><path d="M13 45Q44 52 46 17Q53 26 53 40Q52 57 32 57Q17 57 13 45" fill="#fbc04d"/><g fill="#ff8723"><ellipse cx="25" cy="21" rx="7" ry="8"/><circle cx="42" cy="34" r="8"/><circle cx="21" cy="42" r="5"/></g><path d="M15 33Q15 23 23 15" stroke="#fff" stroke-width="5" fill="none"/>',
  lineup:
    '<g stroke="#292443" stroke-width="3.5"><rect x="7" y="11" width="29" height="44" rx="6" transform="rotate(-14 20 31)" fill="#68a7ff"/><rect x="26" y="11" width="29" height="44" rx="6" transform="rotate(14 40 31)" fill="#95ec51"/><rect x="14" y="6" width="36" height="49" rx="6" fill="#fff2b2"/><path d="M32 14L36 24L46 25L38 32L41 42L32 36L23 42L26 32L18 25L28 24Z" stroke="#a25218" fill="#ffb823"/></g>',

  ally: badge(teams.ally),
  foe: badge(teams.foe),
  pip: badge(teams.pip),
  berry:
    '<g stroke="#612034" stroke-width="3.5"><path d="M31 29Q4 34 7 12Q22 8 31 20Q28 5 46 3Q53 15 40 23Q49 13 59 19Q59 35 36 33Z" fill="#68c820"/><circle cx="20" cy="36" r="14" fill="#ff3870"/><circle cx="44" cy="33" r="14" fill="#ef164e"/><circle cx="34" cy="46" r="15" fill="#de1150"/></g><circle cx="31" cy="43" r="10" fill="#ff4065"/><g fill="#ffe3d8"><circle cx="16" cy="31" r="4"/><circle cx="42" cy="28" r="4"/><circle cx="28" cy="41" r="4"/></g><path d="M13 16L24 20L18 15Z M34 16L41 8L41 12Z" fill="#ceff49"/>',
  nestEgg:
    '<path d="M8 39C8 22 20 3 32 3S56 22 56 39Q56 60 32 60Q8 60 8 39" stroke="#321c19" stroke-width="4" fill="#fff8d6"/><path d="M13 45Q44 52 46 17Q53 26 53 40Q52 57 32 57Q17 57 13 45" fill="#e8ce90"/><g fill="#10ba9d"><ellipse cx="25" cy="21" rx="7" ry="8"/><circle cx="42" cy="34" r="8"/><circle cx="21" cy="42" r="5"/></g><path d="M15 33Q15 23 23 15" stroke="#fff" stroke-width="5" fill="none"/>',
  wave: '<path d="M16 12Q27 2 41 11Q52 17 59 11L55 40Q47 47 34 39Q20 33 12 40Z" fill="#f76032" stroke="#552b1e" stroke-width="4"/><path d="M19 14Q28 9 39 15Q47 20 56 16L54 25Q46 31 35 24Q28 18 17 24Z" fill="#ffab2f"/><path d="M10 57L17 8" stroke="#552b1e" stroke-width="9"/><path d="M10 55L17 10" stroke="#ffd185" stroke-width="4"/><circle cx="17" cy="8" r="6" fill="#ffdc49" stroke="#633522" stroke-width="3"/>',
  sound:
    '<path d="M6 25H16L32 12V52L16 39H6Z"/><path d="M41 23Q50 32 41 41M50 15Q65 32 50 49" stroke-width="6" fill="none"/>',
  muted: '<path d="M6 25H16L32 12V52L16 39H6Z"/><path d="M42 25L56 39M42 39L56 25" stroke-width="6"/>',
  pause:
    '<rect x="13" y="11" width="14" height="42" rx="4"/><rect x="37" y="11" width="14" height="42" rx="4"/>',
  play: '<path d="M15 11Q15 5 22 9L56 29Q60 32 56 35L22 55Q15 59 15 53Z"/>',
  speed: '<path d="M5 13L30 32L5 51ZM32 13L57 32L32 51Z"/>',
  x: '<path d="M14 14L50 50M14 50L50 14" stroke-width="11"/>',
  star: '<path d="M32 4L41 21L61 24L46 39L50 59L32 49L14 59L18 39L3 24L23 21Z" stroke="#a2501c" stroke-width="4" fill="#ffcf26"/><path d="M32 10L33 32L10 26L26 25Z" fill="#fffc89"/>',
  map: '<path fill="#fff6c5" d="M4 12L23 4L41 11L57 7L61 50L43 57L23 50L7 58Z" stroke="#542e1e" stroke-width="4"/><path d="M23 7L41 13L43 54L23 48Z" fill="#ebba6b"/><path d="M8 18L19 12L20 24L32 21L34 32L13 42ZM35 43L55 31L57 47L43 52Z" fill="#8ccb39"/><path d="M14 47C36 38 13 32 39 32" stroke="#964721" stroke-width="3" stroke-dasharray="3 5" fill="none"/><path fill="#ff413c" stroke-width="3" stroke="#762623" d="M44 34S32 22 32 15A12 12 0 0 1 56 15Q56 22 44 34Z"/><circle fill="#fff6dc" cx="44" cy="15" r="5"/>',
  rally:
    '<path d="M14 12L51 5L46 22L61 36L16 42Z" fill="#48beff" stroke="#124978" stroke-width="4"/><path fill="#fff" d="M34 13L37 20L44 21L38 26L39 34L32 30L25 34L27 26L22 21L30 20Z"/><path d="M16 57L12 8" stroke="#592716" stroke-width="9"/><path d="M16 57L12 8" stroke="#ffcf75" stroke-width="5"/><circle cx="12" cy="8" r="6" fill="#ffdd57"/>',
  lock: '<path d="M17 30V20A15 15 0 0 1 47 20V30" fill="none" stroke-width="7"/><rect x="9" y="25" width="46" height="33" rx="6"/>',
}
export type Icon = keyof typeof glyphs
export const icon = (name: Icon) =>
  start +
  ' class="icon ' +
  name +
  '" ' +
  (['sound', 'muted', 'play', 'speed', 'pause', 'x', 'lock'].includes(name)
    ? 'fill="currentColor" stroke="currentColor" stroke-width="3"'
    : '') +
  '>' +
  glyphs[name] +
  '</svg>'

function title() {
  const words = [
    '<text x="96" y="79" textLength="144" lengthAdjust="spacingAndGlyphs" font-size="90">DIN</text>',
    '<text x="137" y="120" textLength="249" lengthAdjust="spacingAndGlyphs" font-size="47">DEFENDERS</text>',
  ]
  const style = (text: string, paint: string, stroke: string, width: number, y = 0) =>
    '<g transform="translate(0 ' +
    y +
    ')" fill="' +
    paint +
    '" stroke="' +
    stroke +
    '" stroke-width="' +
    width +
    '" paint-order="stroke">' +
    text +
    '</g>'
  return `<svg aria-label="Dino Defenders" role="img" class="logo" viewBox="0 0 276 144" text-anchor="middle" stroke-linejoin="round">
    <defs>
      <linearGradient id="lime" x2="0" y2="1"><stop stop-color="#f2ff82"/><stop offset=".5" stop-color="#acfa33"/><stop offset="1" stop-color="#52be20"/></linearGradient>
      <linearGradient id="gold" x2="0" y2="1"><stop stop-color="#ffffa4"/><stop offset=".44" stop-color="#ffe74c"/><stop offset="1" stop-color="#ff971c"/></linearGradient>
    </defs>
    <g transform="rotate(-4 138 72)">
      <path d="M45 96Q10 86 7 47Q25 46 42 63M208 77Q218 36 259 34Q260 57 243 68Q258 63 268 71Q257 95 215 98" stroke="#402a1d" stroke-width="8" fill="#5fc723"/>
      ${words.map((w, i) => style(w, '#3d231c', '#3d231c', i ? 16 : 18, 6) + style(w, '#3d231c', '#3d231c', i ? 15 : 17)).join('')}
      ${style(words[0], '#26762c', '#26762c', 3, 5)}
      ${style(words[0], 'url(#lime)', '#f6ffba', 2)}
      <g transform="translate(201,51) rotate(15)">
        <path d="M-31 5C-31-16 -16-40 0-40S31-16 31 5C31 46-31 46-31 5Z" fill="#ffe495" stroke="#41241c" stroke-width="10"/>
        <path d="M-27-1C-23-18-14-35 0-35S26-12 23 4C20 30-33 29-27-1" fill="#fff9da"/>
        <circle cx="-4" cy="-21" r="9" fill="#85d136"/><circle cx="17" cy="1" r="10" fill="#58bb2e"/><circle cx="-15" cy="9" r="10" fill="#85d136"/>
      </g>
      ${style(words[1], '#bf4e0a', '#42251d', 10, 4)}
      ${style(words[1], '#be5311', '#be5311', 3, 3)}
      ${style(words[1], 'url(#gold)', '#fff9ab', 1.75)}
    </g></svg>`
}
export const logo = title()
