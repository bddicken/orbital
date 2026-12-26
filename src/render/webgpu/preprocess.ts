// Three expands ShaderChunk includes and unrolls light loops before handing
// the material to the backend. Resolve the remaining ES feature switches
// before collecting the inputs that actually belong to this variant.
type Define={value:string;args?:string[]}
type Defines=Map<string,Define>
const word=/\b[A-Za-z_]\w*/g

function expand(source:string,defs:Defines,level=0):string{
  if(level>24)throw Error('Recursive shader macro')
  const names=new RegExp(word,'g')
  let result='',start=0
  for(let match;(match=names.exec(source));){
    const macro=defs.get(match[0])
    if(!macro)continue
    let {value}=macro
    if(macro.args){
      let cursor=names.lastIndex
      while(/\s/.test(source[cursor]))cursor++
      if(source[cursor]!=='(')continue
      const args=new Map<string,string>()
      let depth=1,begin=++cursor
      for(;cursor<source.length;cursor++){
        const c=source[cursor]
        if(c==='(')depth++
        if(c===')')depth--
        if(!depth||c===','&&depth===1){
          args.set(macro.args[args.size],source.slice(begin,cursor).trim())
          if(!depth)break
          begin=cursor+1
        }
      }
      if(depth)throw Error('Unclosed shader macro '+match[0])
      names.lastIndex=cursor+1
      value=value.replace(word,id=>args.get(id)??id)
    }
    result+=source.slice(start,match.index)+(value===match[0]||!/\w/.test(value)?value:expand(value,defs,level+1))
    start=names.lastIndex
  }
  return start?result+source.slice(start):source
}

// Integer expressions in #if/#elif. Never execute shader text as script.
const precedence:Record<string,number>={'||':1,'&&':2,'==':3,'!=':3,'<':4,'<=':4,'>':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6}
function condition(expr:string,defs:Defines){
  expr=expr.replace(/\bdefined\s*(?:\(\s*(\w+)\s*\)|(\w+))/g,(_,a,b)=>defs.has(a||b)?'1':'0')
  const tokens=expand(expr,defs).match(/\w+|[|]{2}|&&|[=!<>]=|\S/g)??[]
  let i=0
  function read(min:number):number{
    const token=tokens[i++]
    let n:number
    if(token==='('){
      n=read(0)
      if(tokens[i++]!==')')throw Error('Invalid shader condition '+expr)
    }else if(token==='!')n=+!read(7)
    else if(token==='-')n=-read(7)
    else n=token==='true'?1:Number(token)||0
    while(precedence[tokens[i]]>=min){
      const op=tokens[i++],b=read(precedence[op]+1)
      switch(op){
        case '||':n=+(!!n||!!b);break
        case '&&':n=+(!!n&&!!b);break
        case '==':n=+(n===b);break
        case '!=':n=+(n!==b);break
        case '<':n=+(n<b);break
        case '<=':n=+(n<=b);break
        case '>':n=+(n>b);break
        case '>=':n=+(n>=b);break
        case '+':n+=b;break
        case '-':n-=b;break
        case '*':n*=b;break
        case '/':n=Math.trunc(n/b);break
        case '%':n%=b;break
      }
    }
    return n
  }
  const value=read(0)
  if(i<tokens.length)throw Error('Unsupported shader condition '+expr)
  return !!value
}

export function preprocess(source:string){
  const defs:Defines=new Map([['GL_ES',{value:'1'}],['GL_FRAGMENT_PRECISION_HIGH',{value:'1'}]])
  const stack:{parent:boolean;taken:boolean}[]=[]
  let active=true,block=''
  const output:string[]=[]
  const flush=()=>{
    if(block)output.push(expand(block,defs))
    block=''
  }
  for(const line of source.replace(/\\\r?\n/g,'').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,' ').split('\n')){
    const directive=/^\s*#\s*(\w+)\s*(.*)/.exec(line)
    if(!directive){
      if(active&&line.trim())block+=line+'\n'
      continue
    }
    const [,key,raw]=directive,rest=raw.trim()
    switch(key){
      case 'if':case 'ifdef':case 'ifndef':{
        const yes:boolean=active&&(key==='if'?condition(rest,defs):defs.has(rest)===(key==='ifdef'))
        stack.push({parent:active,taken:yes})
        active=yes
        break
      }
      case 'elif':case 'else':{
        const branch=stack[stack.length-1]
        active=branch.parent&&!branch.taken&&(key==='else'||condition(rest,defs))
        if(active)branch.taken=true
        break
      }
      case 'endif':active=stack.pop()!.parent;break
      case 'define':if(active){
        flush()
        const [,name,args,value]=/^(\w+)(?:\(([^)]*)\))?\s*(.*)/.exec(rest)!
        defs.set(name,{args:args?.split(',').map(s=>s.trim()),value})
      }break
      case 'undef':if(active){flush();defs.delete(rest)}break
      case 'version':case 'extension':case 'pragma':case 'line':break
      default:if(active)throw Error('Unexpected GLSL directive #'+key+' '+rest)
    }
  }
  if(stack.length)throw Error('Unclosed GLSL conditional')
  flush()
  return output.join('').replace(/\bprecision\s+\w+\s+\w+\s*;/g,'').replace(/\b(?:lowp|highp|mediump)\s+/g,'')
}
