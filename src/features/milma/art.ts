import {random} from '../../world/street/kit'

export const artCells = {
  plain: [1008, 8, 10, 10],
  sign: [4, 4, 992, 230],
  counter: [4, 240, 650, 260],
  cash: [662, 240, 344, 234],
  packet: [666, 480, 68, 28],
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
    g.fillText('milma', w * .50, 158)
    g.font = '600 32px "Nirmala UI", sans-serif'
    g.fillText('പാലും ചായയും', w * .50, 203)
    g.textAlign = 'right'
    g.font = '600 18px sans-serif'
    g.fillText('CALTEX MILK BOOTH', w - 24, 144)
    g.font = '14px sans-serif'
    g.fillText('RETAIL DEALER', w - 24, 166)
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
    fill('#fef4de', 0, 0, w, h)
    fill('#aaa19d', 0, 0, w, 3)
    fill('#bbb1a3', 0, h - 3, w, 3)
    fill('#fff', w * .17, 5, w * .62, 8)
    g.fillStyle = '#d0b89d'
    g.beginPath()
    g.ellipse(w * .55, h * .63, 13, 6, -.1, 0, Math.PI * 2)
    g.fill()
  })
}
