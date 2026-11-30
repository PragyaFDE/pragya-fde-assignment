// Pixel art, drawn as text. Each letter is a colour from the palette, '.' is transparent.
// Most sprites are symmetric, so we only draw the LEFT half and mirror it.

export const C = {
  k: '#14162e', // outline
  w: '#f4f1de', // cream / coat
  s: '#f2c29b', // skin
  h: '#cfd2e6', // grey hair
  d: '#5b3a29', // dark hair / door wood
  g: '#2a2f5c', // glasses frame
  l: '#8ecae6', // lens / window glass
  t: '#2ec4b6', // teal
  b: '#ef476f', // pink hoodie
  p: '#3a3f7a', // trousers
  r: '#ef476f', // roof / tie
  y: '#ffd166', // gold
  c: '#8ecae6', // Echo body
  e: '#ffffff', // eye white
  m: '#ef476f', // Echo mouth
  o: '#06d6a0', // leaf green
  n: '#1b7a5a', // dark leaf
  u: '#7a4a2b', // trunk
  x: '#ff6b6b', // angry red
}

function mirror(rows) {
  return rows.map((r) => r + [...r].reverse().join(''))
}

export function Sprite({ data, palette = C, scale = 4, symmetric = true, className, style, label }) {
  const rows = symmetric ? mirror(data) : data
  const w = Math.max(...rows.map((r) => r.length))
  const h = rows.length
  const rects = []
  rows.forEach((row, y) => {
    // merge runs of the same colour into one rectangle (fewer DOM nodes)
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      let run = 1
      while (row[x + run] === ch) run++
      if (ch !== '.' && palette[ch]) {
        rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run + 0.02} height={1.02} fill={palette[ch]} />)
      }
      x += run
    }
  })
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={w * scale}
      height={h * scale}
      shapeRendering="crispEdges"
      className={className}
      style={style}
      role="img"
      aria-label={label}
    >
      {rects}
    </svg>
  )
}

// ─── Characters ───────────────────────────────────────────────────────────

export const PROFESSOR = [
  '.....kkk',
  '....khhh',
  '...khhhh',
  '...khhss',
  '...ksggg',
  '...ksglg',
  '...kssss',
  '....kssm',
  '.....kss',
  '...kwwwt',
  '..kwwwtr',
  '..kwwwtr',
  '.kwwwwwr',
  '.kwwwwww',
  '.kwwwwww',
  '.kswwwww',
  '..kwwwpp',
  '..kwwwpp',
  '...kpppp',
  '...kppk.',
  '..kkkk..',
]

export const PLAYER = [
  '.....kkk',
  '....kttt',
  '...ktttt',
  '..kkkkkk',
  '...kdsss',
  '...ksess',
  '...kssss',
  '....ksss',
  '...kbbbb',
  '..kbbbbb',
  '.kbbbbbw',
  '.ksbbbbw',
  '..kbbbbb',
  '...kpppp',
  '...kpppk',
  '...kppk.',
  '..kkkk..',
]

// Echo, your voice-agent companion, grows as you level up: Ears → Brain → Mouth.
// Gold side pads = the Ears. Antenna = the Brain. Pink smile = the Mouth.
const echoBody = (mouth) => [
  '...kkkk',
  '..kcccc',
  '.kccccc',
  'kykcccc',
  'kykcekc',
  'kykcekc',
  'kykcccc',
  mouth ? '.kccckm' : '.kccccc',
  '..kcccc',
  '...kkkk',
  '...kk..',
]
export const ECHO = {
  1: ['.......', '.......', '.......', ...echoBody(false)],
  2: ['......y', '.....yy', '......k', ...echoBody(false)],
  3: ['......y', '.....yy', '......k', ...echoBody(true)],
}
export const ECHO_STAGE_NAME = { 1: 'Echo (Ears)', 2: 'Echo (Ears + Brain)', 3: 'Echo (Ears + Brain + Mouth)' }
export const echoStage = (level) => (level >= 5 ? 3 : level >= 3 ? 2 : 1)

export const EGG = [
  '....kk',
  '...kww',
  '..kwww',
  '.kwwyw',
  '.kwwww',
  'kwywww',
  'kwwwww',
  '.kwwww',
  '..kkkk',
]

export const WILD_REQUEST = [
  'kkkkkkkk',
  'kwkwwwww',
  'kwwkwwww',
  'kwwwkwww',
  'kwwwwkww',
  'kwwwwwkk',
  'kwwwwwww',
  'kwwkxwww',
  'kwwwwwww',
  'kwwwwkkk',
  'kkkkkkkk',
  '..kk....',
]

// ─── Town ─────────────────────────────────────────────────────────────────

export const HOUSE = [
  '..........kk',
  '........kkrr',
  '......kkrrrr',
  '....kkrrrrrr',
  '..kkrrrrrrrr',
  'kkrrrrrrrrrr',
  'kkkkkkkkkkkk',
  '.kwwwwwwwwww',
  '.kwkkkkwwwww',
  '.kwkllkwwwww',
  '.kwkllkwwwww',
  '.kwkkkkwwwkk',
  '.kwwwwwwwwkd',
  '.kwwwwwwwwkd',
  '.kwwwwwwwwkd',
  'kkkkkkkkkkkk',
]

export const TOWER = [
  '.......y',
  '......ky',
  '.......k',
  '......kk',
  '......kw',
  '.....kwk',
  '.....kwk',
  '.....kkw',
  '....kwkk',
  '....kwkw',
  '...kkwkk',
  '...kwkkw',
  '..kkkwkk',
  '..kwwwww',
  '..kwkkkk',
  '..kwkllk',
  '..kwkkkk',
  'kkkkkkkk',
]

export const ARENA = [
  '..k.k.k.k.k.',
  '..kkkkkkkkkk',
  '..krrrrrrrrr',
  '..kkkkkkkkkk',
  '.kwwwwwwwwww',
  '.kwkwkwkwkww',
  '.kwkwkwkwkww',
  'kwwwwwwwwwww',
  'kwkwkwkwkkkk',
  'kwkwkwkwkkdd',
  'kwwwwwwwkkdd',
  'kkkkkkkkkkkk',
]

export const BOARD = [
  'kkkkkkkk',
  'kuuuuuuu',
  'kuwwwuww',
  'kuwkwuwk',
  'kuwwwuww',
  'kuuuuuuu',
  'kkkkkkkk',
  '..ku....',
  '..ku....',
  '..kk....',
]

// An open book: the Primer Library.
export const BOOK = [
  '.kk.....',
  'kwwkk...',
  'kwwwwkk.',
  'kwkkwwwk',
  'kwwwwwwk',
  'kwkkkwwk',
  'kwwwwwwk',
  'kwkkwwwk',
  'kwwwwwwk',
  'kttwwwwk',
  '.kkttwwk',
  '...kkttk',
  '.....kkk',
]

export const TREE = [
  '....kk',
  '..kkon',
  '.konoo',
  'konooo',
  'kooono',
  'konooo',
  '.koooo',
  '..kkkk',
  '....ku',
  '....ku',
  '...kkk',
]

export const LOCK = ['.kkk', 'kk.k', 'k..k', 'kkkk', 'kyyy', 'kyyk', 'kyyy', 'kkkk']
