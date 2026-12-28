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
  ice: [272, 770, 738, 176],
  kiosk: [275, 954, 222, 66],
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
    fill('#d8dbd0', 0, 0, w, h)
    fill('#304b7b', 0, h - 35, w, 35)
    g.fillStyle = '#537ba9'
    g.beginPath()
    g.moveTo(w * .71, 0)
    g.lineTo(w, 0)
    g.lineTo(w, h - 35)
    g.lineTo(w * .79, h - 35)
    g.quadraticCurveTo(w * .92, h * .46, w * .71, 0)
    g.fill()
    g.fillStyle = '#2c638b'
    g.textAlign = 'center'
    g.font = '800 98px "Nirmala UI", sans-serif'
    g.fillText('\u0d2e\u0d3f\u0d7d\u0d2e', w * .40, 122, w * .57)
    g.font = 'bold 49px "Trebuchet MS", sans-serif'
    g.fillText('milma', w * .40, 174)
    weather(w, h, 475)
  })
  draw('ice', (w, h) => {
    const blue = g.createLinearGradient(0, 0, w, h)
    blue.addColorStop(0, '#4a8fb3')
    blue.addColorStop(.55, '#73acc4')
    blue.addColorStop(1, '#4f8ea7')
    g.fillStyle = blue
    g.fillRect(0, 0, w, h)
    function scoop(x: number, y: number, rx: number, ry: number, light: string, shade: string) {
      const colour = g.createRadialGradient(x - rx * .38, y - ry * .39, 4, x, y, rx)
      colour.addColorStop(0, light)
      colour.addColorStop(1, shade)
      g.fillStyle = colour
      g.beginPath()
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      g.fill()
    }
    for (const [i, x] of [88, 248, 609].entries()) {
      g.save()
      g.translate(x, 94)
      g.rotate([-.17, .15, -.11][i])
      scoop(-10, -26, 41, 34, ['#e38b7c', '#faf0bf', '#c5cb8d'][i], ['#a34447', '#bc9e65', '#677849'][i])
      scoop(20, -9, 31, 25, '#f6e5bc', '#bb985c')
      g.fillStyle = ['#c59965', '#bea08a', '#9daa84'][i]
      g.beginPath()
      g.moveTo(-39, 6)
      g.lineTo(49, 6)
      g.lineTo(30, 60)
      g.lineTo(-22, 60)
      g.closePath()
      g.fill()
      g.fillStyle = ['#a44a4c', '#9e5147', '#557551'][i]
      g.fillRect(-36, 14, 79, 13)
      g.restore()
    }
    scoop(420, 87, 60, 59, '#f1f0c9', '#9fbfa4')
    g.textAlign = 'center'
    g.fillStyle = '#3c746d'
    g.font = 'bold 22px Georgia, serif'
    g.fillText('milma', 420, 86)
    g.font = 'bold 11px sans-serif'
    g.fillText('ICE CREAM', 420, 109)
    weather(w, h, 540)
  })
  draw('kiosk', (w, h) => {
    fill('#d9d9c2', 0, 0, w, h)
    fill('#7c9a86', 0, h * .68, w, h * .32)
    g.textAlign = 'center'
    g.fillStyle = '#36594c'
    g.font = '800 29px "Nirmala UI", sans-serif'
    g.fillText('\u0d1a\u0d3e\u0d2f', w * .5, 34)
    g.font = 'bold 12px sans-serif'
    g.fillText('TEA & SNACKS', w * .5, 57)
    weather(w, h, 44)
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
