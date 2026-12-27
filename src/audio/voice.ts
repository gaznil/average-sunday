/** Another player's voice, placed in the world. Kept out of the game's compressor, so that a bus does not press it down. */
export interface Voice {
  move(x:number,y:number,z:number):void
  volume(value:number):void
  /** How loud they speak now, 0 to 1. */
  level():number
  close():void
}

export function speaker(ctx:AudioContext,stream:MediaStream,to:AudioNode):Voice{
  // Chrome only delivers a remote stream to WebAudio while a media element plays it too. That one stays silent.
  const pull=new Audio()
  pull.muted=true;pull.srcObject=stream
  void pull.play().catch(()=>{})
  const source=ctx.createMediaStreamSource(stream),gain=ctx.createGain(),panner=ctx.createPanner(),meter=ctx.createAnalyser()
  panner.panningModel='HRTF';panner.distanceModel='linear'
  panner.refDistance=2.5;panner.maxDistance=26;panner.rolloffFactor=1
  meter.fftSize=512
  source.connect(meter)
  source.connect(gain).connect(panner).connect(to)
  const wave=new Float32Array(meter.fftSize)
  return {
    move(x,y,z){panner.positionX.value=x;panner.positionY.value=y;panner.positionZ.value=z},
    // Muting is at once (a hundredth of a second, so that it does not click); everything else glides.
    volume(value){gain.gain.setTargetAtTime(value,ctx.currentTime,value?.05:.01)},
    level(){
      meter.getFloatTimeDomainData(wave)
      let sum=0
      for(const v of wave) sum+=v*v
      return Math.min(1,Math.sqrt(sum/wave.length)*6)
    },
    close(){source.disconnect();gain.disconnect();panner.disconnect();pull.srcObject=null},
  }
}
