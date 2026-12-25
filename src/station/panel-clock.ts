// The six upper digits show UTC. The lower three show the calendar
// day and weekday. Each mask drives seven separate LED bars in the
// service-module instrument. This clock shares the orbit time source.
const bars=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f]

export class PanelClock {
  readonly masks=new Int32Array(9)
  private instant=new Date(0)
  private last=NaN
  update(when:number){
    const second=Math.floor(when/1000)
    if(second===this.last||!Number.isFinite(second))return
    this.last=second
    const date=this.instant
    date.setTime(second*1000)
    this.pair(0,date.getUTCHours())
    this.pair(2,date.getUTCMinutes())
    this.pair(4,date.getUTCSeconds())
    this.pair(6,date.getUTCDate())
    this.masks[8]=bars[date.getUTCDay()||7]
  }
  private pair(i:number,x:number){
    this.masks[i]=bars[Math.floor(x/10)]
    this.masks[i+1]=bars[x%10]
  }
}
