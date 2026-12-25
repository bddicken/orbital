import {angleIds,JointBuffer} from './angles'

type Receiver=(name:string,timestamp:string|null,value:string|null)=>void
type Connect=(receive:Receiver,onError:()=>void)=>Promise<()=>void>

// Load the optional client only after the user requests joint telemetry.
// A successful connection, subscription or heartbeat is not a reading.
const subscribe:Connect=async(receive,onError)=>{
  const {LightstreamerClient,Subscription}=await import('lightstreamer-client-web')
  const client=new LightstreamerClient('https://push.lightstreamer.com','ISSLIVE')
  const feed=new Subscription('MERGE',Object.values(angleIds),['TimeStamp','Value'])
  feed.setRequestedSnapshot('yes')
  feed.setRequestedMaxFrequency(1)
  feed.addListener({
    onItemUpdate(item){receive(item.getItemName(),item.getValue('TimeStamp'),item.getValue('Value'))},
    onSubscriptionError:onError,
  })
  client.addListener({onServerError:onError})
  client.subscribe(feed)
  client.connect()
  return ()=>{
    client.unsubscribe(feed)
    client.disconnect()
  }
}

export class Downlink {
  private session=0
  private stop?:()=>void
  private timeout?:ReturnType<typeof setTimeout>
  private buffer=new JointBuffer()
  state:'off'|'connecting'|'receiving'|'unavailable'='off'
  constructor(private start:Connect=subscribe){}
  get active(){return this.state==='connecting'||this.state==='receiving'}
  get epoch(){return this.buffer.epoch}
  get sample(){return this.state==='receiving'?this.buffer.snapshot(Date.now()):undefined}
  async connect(){
    if(this.active)return
    const session=++this.session
    this.buffer=new JointBuffer()
    this.state='connecting'
    const offline=()=>{
      if(this.session!==session)return
      this.disconnect()
      this.state='unavailable'
    }
    // Some outages leave the WebSocket running with no measurements.
    // Stop trying after 30 seconds, or a minute after loss of signal.
    this.timeout=setTimeout(offline,30_000)
    try{
      const close=await this.start((id,stamp,data)=>{
        if(this.session!==session)return
        if(!this.buffer.read(id,stamp,data,Date.now()))return
        this.state='receiving'
        clearTimeout(this.timeout)
        this.timeout=setTimeout(offline,60_000)
      },offline)
      if(this.session===session)this.stop=close
      else close()
    }catch{offline()}
  }
  disconnect(){
    this.session++
    this.state='off'
    clearTimeout(this.timeout)
    this.stop?.()
    this.stop=undefined
  }
}
