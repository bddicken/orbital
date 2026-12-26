// Time the graphics processor spends on a frame, where the browser offers
// it. The result arrives a few frames later and never blocks this thread.
// Presentation intervals only reveal a frame that was already late.
interface TimerQuery {TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number}

export class GpuClock {
  private ext:TimerQuery|null=null
  private active?:WebGLQuery
  private pending:WebGLQuery[]=[]
  private lost=false
  private marker:WebGLSync|null=null
  constructor(private gl:WebGL2RenderingContext){
    this.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const canvas=gl.canvas as HTMLCanvasElement
    canvas.addEventListener?.('webglcontextlost',()=>{
      // These handles belong to the lost context.
      this.lost=true
      this.marker=null
      this.active=undefined
      this.pending.length=0
    })
    canvas.addEventListener?.('webglcontextrestored',()=>{
      this.lost=false
      this.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    })
  }
  get available(){return !!this.ext&&!this.lost}
  begin(){
    const {gl,ext}=this
    if(!ext||this.lost||this.active||this.pending.length>=6)return
    const query=gl.createQuery()
    if(!query)return
    gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
    this.active=query
  }
  // Only when skipping refreshes. A fence is useful even on devices
  // without timer queries, and presentation submits it without a flush.
  mark(){
    const {gl}=this
    if(!this.lost&&!this.marker)this.marker=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  }
  finished(){
    const {gl,marker}=this
    if(!marker)return false
    this.marker=null
    const state=gl.clientWaitSync(marker,0,0)
    gl.deleteSync(marker)
    return state===gl.ALREADY_SIGNALED||state===gl.CONDITION_SATISFIED
  }
  end(){
    const {gl,ext,active}=this
    if(!ext||!active)return
    this.active=undefined
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    this.pending.push(active)
  }
  /** Milliseconds for the oldest finished frame, if one is ready. */
  read(){
    const {gl,ext,pending}=this
    if(!ext||this.lost||!pending.length)return
    const query=pending[0]
    if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))return
    pending.shift()
    // A disjoint result spans a throttled or interrupted GPU.
    const valid=!gl.getParameter(ext.GPU_DISJOINT_EXT)
    const ms=valid?gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6:undefined
    gl.deleteQuery(query)
    return ms
  }
}
