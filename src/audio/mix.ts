/** The three buses (the place, vehicles, me), the street echo, and the way out. */
import type {Made} from './synth'

export function createMix(ctx:BaseAudioContext,made:Made){
  const gain=(value:number,to:AudioNode)=>{const g=ctx.createGain();g.gain.value=value;g.connect(to);return g}
  // Last of all a soft ceiling: untouched below half, never above 0.8 (-1.9 dB).
  const ceiling=ctx.createWaveShaper(),curve=new Float32Array(2049)
  for(let i=0;i<curve.length;i++){
    const x=i/1024-1,a=Math.abs(x)
    curve[i]=Math.sign(x)*(a<.5?a:.5+.3*Math.tanh((a-.5)/.3))
  }
  ceiling.curve=curve;ceiling.connect(ctx.destination)
  // The output level: fade in and mute. Other players' voices come in here, past the compressor.
  const output=gain(1,ceiling)
  const master=gain(1.25,output)
  const compressor=ctx.createDynamicsCompressor()
  compressor.threshold.value=-18;compressor.knee.value=12;compressor.ratio.value=2.5
  compressor.attack.value=.008;compressor.release.value=.3
  compressor.connect(master)
  const buses={place:gain(1,compressor),vehicles:gain(1,compressor),me:gain(1,compressor)}
  /** The place steps back a little under your own engine. */
  const duck=gain(1,buses.place)
  const echo=ctx.createConvolver();echo.buffer=made.street;echo.connect(compressor)
  const send=(from:AudioNode,level:number)=>{const g=gain(level,echo);from.connect(g)}
  send(buses.vehicles,.09);send(buses.me,.045);send(duck,.035)
  return {output,buses,duck}
}
