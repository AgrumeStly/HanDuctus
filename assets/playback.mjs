// One transport per reader. Only the manuscript adapter uses milliseconds.
const stamp=seconds=>new Date(seconds*1000).toISOString().slice(seconds>=3600?11:14,22)

export class Playback {
  constructor(){
    this.generation=0
    this.playing=false
  }

  attach(player,units){
    this.pause()
    if(this.player)this.player.playback=null
    this.player=player
    this.units=units
    const u=player.ui
    // Keep the same live controls, including the user's speed, across editions.
    if(this.controls){
      const {transport,seek}=this.controls
      transport.disabled=u.transport.disabled
      for(const key of ['min','max','step','value'])seek[key]=u.seek[key]
      u.transport.replaceWith(transport)
      Object.assign(u,this.controls)
    }else{
      const keys=['transport','toggle','replay','seek','clock','end','rate']
      this.controls=Object.fromEntries(keys.map(k=>[k,u[k]]))
      u.rate.replaceChildren(...[.25,.5,1,2,4].map(r=>new Option(r+'×',r,false,r===1)))
      u.toggle.onclick=()=>this.playing?this.pause():this.play()
      u.replay.onclick=()=>this.play({restart:true})
      u.seek.oninput=()=>this.seek(+u.seek.value)
      u.end.onclick=()=>this.seek(+u.seek.max)
      u.rate.onchange=null
      u.seek.setAttribute('aria-label','播放進度')
      u.rate.setAttribute('aria-label','播放倍率')
    }
    player.playback=this
    this.update()
  }

  update(){
    const {toggle,clock,seek}=this.controls
    toggle.textContent=this.playing?'暫停':'播放'
    clock.textContent=stamp((+seek.value-Number(seek.min))/this.units)+' / '+stamp((+seek.max-Number(seek.min))/this.units)
  }

  pause(){
    this.generation++
    this.playing=false
    cancelAnimationFrame(this.frame)
    if(this.controls)this.controls.toggle.textContent='播放'
  }

  fail(error,token){
    if(token!==this.generation)return
    this.pause()
    this.player.ui.error.textContent=error.message
  }

  async seek(time){
    this.pause()
    const token=this.generation
    try{
      await this.player.seek(time)
      if(token===this.generation)this.update()
    }catch(error){this.fail(error,token)}
  }

  async play({restart=false,study=false,stopAt}={}){
    if(this.controls.transport.disabled)return
    this.pause()
    const token=this.generation
    const {seek,rate}=this.controls
    const end=stopAt??Number(seek.max)
    let time=+seek.value
    this.playing=true
    this.update()
    // Range inputs round decimal seconds when serializing their value.
    if(restart||time>=end-1e-8){
      time=+seek.min
      try{await this.player.seek(time,study)}
      catch(error){return this.fail(error,token)}
      if(token!==this.generation)return
    }
    let previous=performance.now()
    const tick=async()=>{
      const now=performance.now()
      time=Math.min(end,time+(now-previous)*Number(rate.value)*this.units/1000)
      try{
        await this.player.seek(time,study)
        if(token!==this.generation)return
        this.update()
        if(time>=end)return this.pause()
        // Network and decoding delays must not skip the opening of a page.
        const done=performance.now()
        previous=done-now>16?done:now
        this.frame=requestAnimationFrame(tick)
      }catch(error){this.fail(error,token)}
    }
    this.frame=requestAnimationFrame(tick)
  }
}
