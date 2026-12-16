const paths: Record<string, string> = {
  play: '<path fill="white" stroke="#206133" stroke-width="5" d="M18 11 Q18 4 26 8 L56 27 Q63 32 56 37 L26 56 Q18 61 18 51 Z"/>',
  coin: '<ellipse fill="#ff8a0a" cx="32" cy="34" rx="28" ry="27"/><circle cx="32" cy="30" r="27" fill="#ffdf22" stroke-width="2"/><circle cx="32" cy="30" r="20" fill="#ffac0b" stroke="#e37b07" stroke-width="2"/><path stroke="#fff798" d="M12 23Q16 10 29 9"/><path fill="#fff364" stroke="#ed8d00" stroke-width="1" d="M32 13L37 24L49 26L40 34L42 46L32 40L21 46L24 34L15 26L27 24Z"/>',
  trophy:
    '<path fill="#ffd21b" d="M19 11H3Q3 37 24 36V28Q11 26 11 18H19ZM45 11H61Q61 37 40 36V28Q53 26 53 18H45Z"/><path fill="#ffa30b" d="M27 33V46L17 51V56H47V51L37 46V33Z"/><path fill="#ffd423" d="M14 6H50Q50 40 32 40Q14 40 14 6Z"/><path fill="#ffae13" stroke="none" d="M45 8L48 8Q47 38 32 38Q42 33 45 8"/><path d="M21 12L22 20" stroke="#fff8a7"/><path fill="#fff7ad" stroke="#e78700" stroke-width="1.25" d="M32 13L35 19L41 20L36 25L37 31L32 28L26 31L28 25L23 20L29 19Z"/><rect x="14" y="52" width="36" height="9" rx="3" fill="#b35927"/>',
  gear: '<path fill="#fffdf0" d="M26 4H38L40 11L45 13L52 10L59 20L54 26L55 31L62 36L58 47L50 46L46 50L46 58L34 61L30 54L24 53L18 59L8 52L11 44L8 39L1 38L2 25L10 24L12 19L9 12L19 6L24 12L26 11Z"/><circle fill="#66b8d8" cx="32" cy="32" r="10"/>',
  map: '<path fill="#ffcd66" d="M8 14L24 5L42 13L56 6L62 49L43 58L24 51L2 59Z"/><path fill="#fff098" stroke="none" d="M10 16L23 9L22 49L5 55ZM42 15L55 10L59 47L44 54Z"/><path d="M12 46Q7 27 24 35T47 25" fill="none" stroke="#9a622e" stroke-dasharray="3 6"/><path stroke="#ef4826" stroke-width="6" d="M39 13L53 25M53 13L39 25"/><path fill="#6cca35" d="M10 30L18 14L23 22L28 19L34 29Z"/>',
  dinos:
    '<path fill="#ff9826" d="M7 32Q0 24 3 20L11 19Q7 9 10 8L20 9L26 2L36 9L14 39Z"/><path fill="#60dd49" d="M6 37Q2 11 27 9Q44 7 47 25Q63 26 61 43Q60 56 40 57L15 56Q5 53 6 37Z"/><path fill="#fff09c" d="M20 40Q45 47 61 39Q60 58 40 57Q25 57 20 40Z"/><path fill="#fff" d="M32 43L37 51L42 43Z"/><ellipse cx="26" cy="26" rx="5" ry="7" fill="#213141"/><circle fill="white" cx="27" cy="24" r="2" stroke="none"/><ellipse fill="#ff8583" cx="16" cy="35" rx="5" ry="3" stroke="none"/><circle cx="52" cy="34" r="2"/>',
  upgrades:
    '<path fill="#2283ee" d="M17 37H5L31 8L59 37H47V58H17Z"/><path fill="#48dcff" d="M17 31H4L32 3L60 31H47V51H17Z"/><path stroke="#e0ffff" stroke-width="4" d="M16 25L31 10"/><path fill="#ffdd15" stroke-width="2.8" d="M44 25L49 36L61 38L52 47L54 59L44 53L33 59L35 47L26 38L38 36Z"/>',
  close: '<path stroke-width="9" d="M16 16L48 48M48 16L16 48"/>',
  pause: '<path stroke-width="12" d="M21 15V49M43 15V49"/>',
  star: '<path d="M32 3L41 21L61 24L46 39L50 59L32 49L14 59L18 39L3 24L23 21Z" fill="#ffda14"/><path stroke="#fff89c" d="M30 16L25 25L16 27" fill="none"/>',
  lock: '<path stroke-width="7" fill="none" d="M19 33V20A13 13 0 0 1 45 20V33"/><rect x="10" y="26" width="44" height="31" rx="7" fill="#ffe38e"/><path d="M32 38V46" stroke-width="7"/>',
  heart:
    '<path d="M32 58Q-10 28 8 12Q20 1 32 17Q44 1 56 12Q74 28 32 58Z" fill="#ff455f"/><path d="M12 23Q12 15 21 15" stroke="#ffb2ae" fill="none"/>',
  bolt: '<path d="M34 4L9 35H27L21 61L55 24H36L49 4Z" fill="#ffdd13"/>',
  next: '<path fill="none" stroke-width="10" d="M23 12L42 32L23 52"/>',
  tick: '<path fill="none" stroke-width="10" d="M10 31L26 47L54 16"/>',
  berry:
    '<path fill="#69dc3b" d="M32 28Q9 22 12 3Q26 2 31 15Q36 1 55 4Q55 23 32 28Z"/><circle cx="32" cy="39" r="21" fill="#fa376c"/><path d="M19 37Q20 28 28 28" stroke="#ffbfc4" fill="none"/>',
  ice: '<path fill="#43d8fd" d="M32 3L50 32L32 60L13 32Z"/><path fill="#c5f8ff" d="M32 3V60L13 32Z"/><path fill="#74caff" d="M5 23L18 28L23 53L8 43ZM59 23L46 28L41 53L56 43Z"/>',
  wall: '<path fill="#ad5c28" d="M5 27L16 8L27 27L38 5L57 26V56H5Z"/><path fill="#ffddb0" d="M5 27L16 8L27 27ZM27 27L38 5L57 26Z"/><rect x="2" y="42" width="60" height="11" rx="4" fill="#f39e41"/><path d="M17 33V37M38 33V37" stroke-width="6"/>',
  bush: '<path fill="#57df38" d="M32 61Q-3 50 4 18Q22 19 27 33Q19 9 35 2Q51 17 36 35Q51 20 61 25Q61 53 32 61Z"/><g fill="#ff3771"><circle cx="26" cy="36" r="11"/><circle cx="43" cy="40" r="10"/><circle cx="31" cy="50" r="10"/></g>',
  coco: '<circle cx="32" cy="32" r="27" fill="#a6532b"/><path fill="none" stroke="#e3984b" stroke-width="6" d="M11 30Q13 13 30 11"/><g fill="#542533" stroke="none"><circle cx="37" cy="29" r="5"/><circle cx="47" cy="19" r="4"/><circle cx="31" cy="16" r="4"/></g>',
  boom: '<path fill="#ff6b24" d="M5 11L23 20L35 2L40 20L60 13L50 33L62 47L43 44L34 61L22 47L4 52L14 33Z"/><path fill="#ffeb38" stroke="none" d="M20 27L30 32L36 18L39 32L50 28L41 38L43 44L30 40L17 44L23 35Z"/>',
  rotate:
    '<path fill="none" d="M8 28A24 24 0 0 1 54 21M56 37A24 24 0 0 1 11 45" stroke-width="8"/><path d="M39 24L56 27L58 10M25 41L8 38L6 55" stroke-width="7" fill="none"/>',
  help: '<path d="M19 24C18 3 50 6 46 24Q45 29 32 36V40M32 52V53" stroke-width="8" fill="none"/>',
}
export function icon(name: string) {
  return `<svg aria-hidden="true" viewBox="0 0 64 64" class="ic ${name}" stroke="#243045" stroke-linecap="round" stroke-linejoin="round" stroke-width="4">${paths[name] ?? ''}</svg>`
}
