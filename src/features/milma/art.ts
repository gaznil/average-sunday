import {random} from '../../world/street/kit'

export const artCells = {
  plain: [1008, 8, 10, 10],
  sign: [4, 4, 992, 230],
  counter: [4, 240, 650, 260],
  cash: [662, 240, 344, 234],
  packet: [4, 520, 128, 164],
  bottle: [140, 520, 124, 144],
  cement: [270, 520, 240, 240],
  iron: [520, 520, 240, 240],
  crate: [770, 520, 240, 240],
  wood: [4, 770, 260, 240],
} as const

export function paint(g: CanvasRenderingContext2D) {
  const rand = random(282)
  const fill = (colour: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = colour
    g.fillRect(x, y, w, h)
  }
  function draw(cell: keyof typeof artCells, paintCell: (w: number, h: number) => void) {
    const [x, y, w, h] = artCells[cell]
    g.save()
    g.translate(x, y)
    g.beginPath()
    g.rect(0, 0, w, h)
    g.clip()
    paintCell(w, h)
    g.restore()
  }
  function wave(w: number, h: number, base: number) {
    const blue = g.createLinearGradient(0, 0, w, h)
    blue.addColorStop(0, '#2085af')
    blue.addColorStop(.53, '#439fba')
    blue.addColorStop(1, '#2981a6')
    g.fillStyle = blue
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#eee9db'
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(w, 0)
    g.lineTo(w, h * (base + .04))
    g.bezierCurveTo(w * .82, h * (base - .21), w * .72, h * (base + .3), w * .57, h * (base + .05))
    g.bezierCurveTo(w * .37, h * (base - .26), w * .37, h * (base + .16), w * .24, h * (base + .09))
    g.bezierCurveTo(w * .12, h * (base + .01), w * .09, h * (base - .12), 0, h * base)
    g.fill()
  }
  function weather(w: number, h: number, count: number) {
    const wash = g.createLinearGradient(0, 0, 0, h)
    wash.addColorStop(0, '#3b33244a')
    wash.addColorStop(.14, '#95826a00')
    wash.addColorStop(.77, '#95826a00')
    wash.addColorStop(1, '#59483260')
    g.fillStyle = wash
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < count; i++) {
      const x = rand(0, w), y = rand(0, h)
      fill(i % 3 ? '#f5efe319' : '#65432c22', x, y, rand(.6, 5.3), rand(.6, 9))
    }
    for (let i = 0; i < 18; i++) {
      const x = rand(0, w), y = i % 2 ? rand(0, 4) : rand(h - 7, h)
      fill('#75503a90', x, y, rand(3, 20), rand(1, 5))
    }
  }
  draw('plain', (w, h) => fill('#fff', 0, 0, w, h))
  draw('sign', (w, h) => {
    wave(w, h, .24)
    g.fillStyle = '#fff8ea'
    g.textAlign = 'center'
    g.font = '900 104px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'
    g.fillText('milma', w * .50, 166)
    // Front-facing cow, drawn here as a solid silhouette and broad ears.
    g.save()
    g.translate(w * .5, 63)
    g.beginPath()
    g.arc(0, 0, 32, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#2d738f'
    g.beginPath()
    g.moveTo(-13, -12)
    g.quadraticCurveTo(-24, -17, -25, -22)
    g.quadraticCurveTo(-29, -11, -18, -6)
    g.quadraticCurveTo(-31, -10, -27, 1)
    g.quadraticCurveTo(-23, 9, -13, 4)
    g.quadraticCurveTo(-13, 21, 0, 23)
    g.quadraticCurveTo(13, 21, 13, 4)
    g.quadraticCurveTo(23, 9, 27, 1)
    g.quadraticCurveTo(31, -10, 18, -6)
    g.quadraticCurveTo(29, -11, 25, -22)
    g.quadraticCurveTo(24, -17, 13, -12)
    g.quadraticCurveTo(0, -18, -13, -12)
    g.fill()
    g.fillStyle = '#faf0d7'
    for (const x of [-9, 9]) {
      g.beginPath()
      g.arc(x, 1, 2.5, 0, Math.PI * 2)
      g.arc(x * .54, 15, 2, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
    g.font = '600 32px "Nirmala UI", sans-serif'
    g.fillText('നമുക്ക് വളരാം', w * .50, 203)
    g.textAlign = 'right'
    g.font = '600 18px sans-serif'
    g.fillText('DEALER CODE  ·  8214', w - 24, 144)
    g.font = '14px sans-serif'
    g.fillText('DEALER  ·  MALABAR CORNER', w - 24, 166)
    weather(w, h, 390)
  })
  draw('counter', (w, h) => {
    wave(w, h, .50)
    weather(w, h, 370)
    for (let i = 0; i < 32; i++) {
      const x = rand(0, w), y = rand(0, h)
      g.strokeStyle = i % 2 ? '#e6ddcc80' : '#6c503761'
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + rand(4, 26), y + rand(-5, 2))
      g.stroke()
    }
  })
  draw('cash', (w, h) => {
    fill('#eae0c4', 0, 0, w, h)
    g.textAlign = 'center'
    g.translate(w * .5, 70)
    g.rotate(-.033)
    g.fillStyle = '#263855'
    g.font = 'bold italic 66px "Segoe Print", cursive'
    g.fillText('NO GPAY', 0, 0, w - 22)
    g.font = 'bold italic 45px "Segoe Print", cursive'
    g.fillText('CASH ONLY', 0, 64, w - 24)
    g.font = 'bold 37px "Nirmala UI", sans-serif'
    g.fillText('പണം മാത്രം', 0, 120)
    weather(w, h, 90)
  })
  draw('packet', (w, h) => {
    fill('#fff5e5', 0, 0, w, h)
    fill('#938578', 0, 0, w, 11)
    fill('#b9aba1', 0, h - 12, w, 12)
    fill('#4d392a', 7, 25, w - 14, 34)
    g.fillStyle = '#fff6dd'
    g.font = 'bold 24px serif'
    g.fillText('KADAL', 24, 51)
    g.fillStyle = '#906339'
    for (const [x, y, a] of [[43, 95, -.4], [76, 88, .3], [65, 111, -.2]]) {
      g.beginPath()
      g.ellipse(x, y, 26, 10, a, 0, Math.PI * 2)
      g.fill()
    }
    g.font = 'bold 15px sans-serif'
    g.fillText('CRISPS', 34, 141)
    weather(w, h, 70)
  })
  draw('bottle', (w, h) => {
    fill('#f4ecd9', 0, 0, w, h)
    fill('#2d6558', 0, 28, w, 70)
    g.fillStyle = '#f8eddc'
    g.font = 'bold 26px serif'
    g.fillText('THIRA', 19, 69)
    g.font = '13px sans-serif'
    g.fillText('LIME SODA', 27, 87)
    fill('#ad8c56', 0, 104, w, 5)
  })
  for (const [cell, base, stain] of [
    ['cement', '#8d8b80', '#35362d'], ['iron', '#878174', '#7f3d24'],
    ['crate', '#e1e4df', '#899499'], ['wood', '#815b3d', '#382e25'],
  ] as const) draw(cell, (w, h) => {
    fill(base, 0, 0, w, h)
    for (let i = 0; i < 840; i++) {
      g.globalAlpha = rand(.07, .27)
      fill(i % 3 ? stain : '#e0d7c6', rand(0, w), rand(0, h),
        rand(.5, cell === 'wood' ? 55 : 11), rand(.4, cell === 'iron' ? 33 : 4))
    }
    g.globalAlpha = 1
    weather(w, h, 120)
  })
}
