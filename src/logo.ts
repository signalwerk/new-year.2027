// Hand-lettered two-row wordmark with a paw cutout.
const letters: Record<string, string> = {
  D: 'M8 2 Q-1 3 0 13 L2 88 Q2 98 12 99 C77 106 91 80 90 46 C89 11 66 -6 8 2Z M35 30 C60 25 65 70 35 69Z',
  I: 'M8 0 H34 Q42 0 42 9 L41 92 Q41 100 33 100 H9 Q1 100 1 92 L0 9 Q0 0 8 0Z',
  N: 'M9 1 L25 0 Q34 0 38 8 L61 47 L58 9 Q57 1 65 1 H82 Q91 1 91 11 L90 91 Q90 100 81 100 H65 Q56 100 52 92 L30 57 L33 92 Q33 100 25 100 H8 Q0 100 0 92 L0 10 Q0 1 9 1Z',
  O: 'M52 -2 C86 -2 103 17 103 51 C103 84 82 102 51 102 C17 102 0 81 0 50 C0 18 19 -2 52 -2Z',
  R: 'M9 2 Q0 3 0 13 V92 Q0 100 9 100 H25 Q34 100 34 92 L34 71 L50 96 Q55 104 66 100 L81 96 Q91 93 84 83 L68 61 C102 33 82 -10 9 2Z M35 26 C62 22 59 50 35 47Z',
  U: 'M8 0 H26 Q34 0 34 9 V58 C34 77 56 77 56 58 L55 9 Q55 0 64 0 H83 Q91 0 91 9 V56 C91 116 0 118 0 57 L0 8 Q0 0 8 0Z',
  M: 'M12 0 H27 Q35 0 38 7 L54 39 L70 7 Q73 0 81 0 H96 Q104 0 104 9 L109 91 Q110 100 101 100 H84 Q76 100 76 92 L74 55 L63 75 Q59 83 49 80 Q46 80 42 73 L32 55 L32 92 Q32 100 24 100 H6 Q-2 100 -1 92 L4 9 Q4 0 12 0Z',
  B: 'M9 2 Q0 3 0 12 V88 Q0 99 10 99 C93 107 102 70 74 48 C95 22 78 -7 9 2Z M33 23 C57 18 55 44 33 40Z M33 59 C61 54 58 83 33 78Z',
  L: 'M9 0 H28 Q36 0 36 9 V69 L62 68 Q72 68 72 76 V91 Q72 100 64 100 H8 Q0 100 0 92 V9 Q0 0 9 0Z',
  E: 'M9 0 H65 Q74 0 74 8 V19 Q74 27 66 27 H34 V37 H57 Q65 37 65 45 V53 Q65 61 57 61 H34 V72 H67 Q75 72 75 80 V92 Q75 100 67 100 H9 Q0 100 0 92 V9 Q0 0 9 0Z',
}
function row(str: string, positions: number[][], first: boolean) {
  const outline = str
    .split('')
    .map((key, i) => {
      const [x, y, a] = positions[i]
      return `<g transform="translate(${x} ${y}) rotate(${a} 45 50)"><path fill-rule="evenodd" d="${letters[key]}"/></g>`
    })
    .join('')
  const id = first ? 'dino' : 'rumble'
  return `<defs><g id="${id}">${outline}</g></defs>
    <use href="#${id}" y="10" stroke="#412236" stroke-width="21"/>
    <use href="#${id}" stroke="#412236" stroke-width="21"/>
    <use href="#${id}" y="9" stroke="#8b3422" fill="#8b3422" stroke-width="8"/>
    <use href="#${id}" y="4" fill="${first ? '#ed681c' : '#e49a46'}" stroke="#54202a" stroke-width="6"/>
    <use href="#${id}" fill="url(#${id}Fill)" stroke="#54202a" stroke-width="5" paint-order="stroke"/>
    ${positions.map(([x, y, a], i) => `<path transform="translate(${x} ${y}) rotate(${a} 45 50)" d="${i === 3 && first ? 'M15 23 Q26 8 43 8' : 'M7 17 Q5 7 13 7 H22'}" stroke="#fff9c8" stroke-width="5" fill="none" opacity=".85"/>`).join('')}`
}
export const logo = `<svg class="logo" aria-label="Dino Rumble" role="img" viewBox="0 0 580 345" stroke-linejoin="round" stroke-linecap="round">
<defs>
<linearGradient id="dinoFill" x2="0" y2="1"><stop stop-color="#fff888"/><stop offset=".2" stop-color="#ffe62d"/><stop offset=".62" stop-color="#ffcb0d"/><stop offset="1" stop-color="#ff9219"/></linearGradient>
<linearGradient id="rumbleFill" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".6" stop-color="#fff9db"/><stop offset="1" stop-color="#ffe492"/></linearGradient>
<g id="sprout" stroke="#412236" stroke-width="9"><path fill="#a5ee26" d="M0 0 Q-74 -1 -82 -73 Q-11 -73 0 0Z"/><path fill="#51cc26" d="M0 0 Q-64 38 -102 -12 Q-40 -43 0 0Z"/><path fill="#1a9b42" stroke="none" d="M0 0 Q-37 23 -95 -10 Q-30 -6 0 0Z M-6 -9 L-56 -52 L-32 -15Z"/></g>
</defs>
<g transform="rotate(-5 290 168)">
<use href="#sprout" transform="translate(85 127) rotate(11) scale(.85)"/>
<use href="#sprout" transform="translate(495 112) scale(-.87 .87) rotate(18)"/>
<g transform="translate(63 28) scale(1.36 1.49)">
${row(
  'DINO',
  [
    [0, 5, -6],
    [94, 0, -2],
    [142, 0, 1],
    [235, 5, 7],
  ],
  true,
)}
<g fill="#542532" transform="translate(283 57) rotate(15)">
<ellipse rx="7.5" ry="11" cy="-17"/><ellipse rx="7" ry="10" transform="translate(-18 -9) rotate(-27)"/><ellipse rx="7" ry="10" transform="translate(18 -9) rotate(27)"/>
<path d="M-17 13 Q0 -10 17 13 C29 35 7 26 0 26 C-8 26 -28 34 -17 13"/>
</g>
</g>
<g transform="translate(26 177)">
${row(
  'RUMBLE',
  [
    [0, 12, -7],
    [90, 4, -3],
    [185, 0, -1],
    [297, 0, 2],
    [389, 5, 4],
    [466, 11, 8],
  ],
  false,
)}
</g></g></svg>`
