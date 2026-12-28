"""Prepare an original adult crew member. Run from the project root."""
from pathlib import Path
import argparse
from cast import crew
from rig import Rig
from watch import instrument
from eyes import eyeballs, eyelashes
from mouth import mouth
from export import Export
from maps import Textiles
from outfit import uncovered, top, trousers, socks, insignia, gather
from dermis import complexion,detail
from groom import Scalp
from brows import eyebrows
from yarn import textiles
import ponytail


def build(name,style,update):
    folder = Path('.work/crew')/name
    member = crew.get(name,crew['flight'])
    model = member.fit()
    style = style or member.style
    rig = Rig(model)
    if style=='ponytail01':ponytail.joints(rig,model)
    maps = Textiles(folder)
    out = Export(folder,rig)

    def material(fn,*args):
        import json
        record=folder/(fn.__name__+'.json')
        cache_key=repr(member) if fn==maps.face_arms else repr(args[-1:])
        if fn == maps.cargo:cache_key = 'tape-1'+cache_key
        if fn == maps.socks:cache_key = 'knit-2'+cache_key
        if not update and record.exists():
            entry=json.loads(record.read_text())
            if entry.get('key')==cache_key:return entry['material']
        result=fn(*args)
        record.write_text(json.dumps(dict(key=cache_key,material=result)))
        return result

    pants = trousers(model,rig,3 if name=="mina" else 2)
    shirt = top(model,rig,pants,tucked=name=='flight')
    if name == 'flight':
        gather(shirt,pants)
    out.add('polo',shirt,material(maps.shirt,member.shirt))
    out.add('embroidered',insignia(model,shirt),maps.patches(member.sleeve))
    out.add('trousers',pants,material(maps.cargo,member.trousers))
    out.add('socks',socks(model,rig),material(maps.socks))
    skin = uncovered(model,rig)
    dermis = material(maps.face_arms,skin,model,member.skin)
    globe,ocular=eyeballs(model,rig)
    dermis.update(complexion(skin,model,globe,member.beard))
    if update or not Path('public/models/crew/skin.webp').is_file():
        detail()
    if update or not all((Path('public/models/crew')/file).is_file() for file in ('pique.webp','ripstop.webp')):
        textiles()
    out.add('face',skin,dermis)
    out.add('mouth',*mouth(model,rig))
    out.add('iris',globe,dict(material(maps.irises,member.iris),ocular=ocular))
    out.add('lashes',*eyelashes(model,rig))
    out.add('brows',*eyebrows(model,rig,skin,dermis['color'],member.seed-8))
    where = 'hair/'+style
    mat = maps.feature(where,1536,.389,.65)
    if style in ('short02','short04','ponytail01','afro01'):
        scalp = Scalp(model,skin,style)
        scalp.shade(skin,dermis['color'])
        part = rig.bind(scalp.g,'head')
        mat.update(scalp.coat(),rough=.722,alpha=.55,
                   normal=maps.store('comb',scalp.packed,1024,91),strength=.035)
        fibres,properties=scalp.strands(rig,member.seed)
        if style=='ponytail01':out.add('elastic',*ponytail.gather(rig,scalp,fibres))
        out.add('strands',fibres,properties)
    else:
        part = rig.bind(model.fit(where),'head')
    out.add('hair',part,mat)
    for label,(geom,mat) in zip(('timepiece','dial'),instrument(rig,model)):
        out.add(label,geom,mat)
    out.write()


if __name__=='__main__':
    p = argparse.ArgumentParser()
    p.add_argument('name',nargs='?',default='flight')
    p.add_argument('--hair')
    p.add_argument('--refresh',action='store_true')
    args=p.parse_args()
    build(args.name,args.hair,args.refresh)
