"""Prepare an original adult crew member. Run from the project root."""
from pathlib import Path
import argparse
from fit import Person
from rig import Rig
from watch import instrument
from eyes import eyeballs, eyelashes
from mouth import mouth
from export import Export
from maps import Textiles
from outfit import uncovered, top, trousers, socks, insignia
from dermis import complexion,detail
from groom import Scalp
from brows import eyebrows


def build(name,style,update):
    folder = Path('.work/crew')/name
    model = Person(age=.295,details={
        'head/head-age-incr':.16,'head/head-square':.136,
        'nose/nose-width2-incr':.094,'chin/chin-width-incr':.15,
        'expression/units/caucasian/mouth-corner-puller':.23,
        'expression/units/caucasian/mouth-upward-retraction':.096,
        'expression/units/caucasian/eyebrows-left-extern-up':.066,
        'expression/units/caucasian/eyebrows-right-extern-up':.095,
    })
    rig = Rig(model)
    maps = Textiles(folder)
    out = Export(folder,rig)

    def material(fn,*args):
        import json
        record = folder/(fn.__name__+'-'+str(args[-1:]).replace('/','-')+'.json')
        if not update and record.exists():
            return json.loads(record.read_text())
        result = fn(*args)
        record.write_text(json.dumps(result))
        return result

    shirt = top(model,rig)
    pants = trousers(model,rig)
    out.add('polo',shirt,material(maps.shirt,(38,67,101)))
    out.add('embroidered',insignia(model,shirt),maps.patches())
    out.add('trousers',pants,material(maps.cargo,(143,131,103)))
    out.add('socks',socks(model,rig),material(maps.socks))
    skin = uncovered(model,rig)
    dermis = material(maps.face_arms,skin,model,'middleage_caucasian_male')
    globe,ocular=eyeballs(model,rig)
    dermis.update(complexion(skin,model,globe))
    if update or not Path('public/models/crew/skin.webp').is_file():
        detail()
    out.add('face',skin,dermis)
    out.add('mouth',*mouth(model,rig))
    out.add('iris',globe,dict(material(maps.irises,'brown'),ocular=ocular))
    out.add('lashes',*eyelashes(model,rig))
    out.add('brows',*eyebrows(model,rig,skin,dermis['color']))
    where = 'hair/'+style
    mat = maps.feature(where,1536,.389,.65)
    if style=='short02':
        scalp = Scalp(model,skin,style)
        scalp.shade(skin,dermis['color'])
        part = rig.bind(scalp.g,'head')
        mat.update(scalp.coat(),rough=.722,alpha=.55,
                   normal=maps.store('comb',scalp.packed,1024,91),strength=.035)
        out.add('strands',*scalp.strands(rig))
    else:
        part = rig.bind(model.fit(where),'head')
    out.add('hair',part,mat)
    for label,(geom,mat) in zip(('timepiece','dial'),instrument(rig,model)):
        out.add(label,geom,mat)
    out.write()


if __name__=='__main__':
    p = argparse.ArgumentParser()
    p.add_argument('name',nargs='?',default='flight')
    p.add_argument('--hair',default='short02')
    p.add_argument('--refresh',action='store_true')
    args=p.parse_args()
    build(args.name,args.hair,args.refresh)
