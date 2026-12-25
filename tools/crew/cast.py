"""Fictional adult crew. All dimensions refer to the standing rest pose."""
from dataclasses import dataclass
from fit import Person


@dataclass(frozen=True)
class Member:
    anatomy:dict
    skin:str
    style:str
    shirt:tuple
    trousers:tuple
    sleeve:str
    iris:str='brown'
    beard:float=0.
    seed:int=424

    def fit(self):
        return Person(**self.anatomy)


crew={
    'flight':Member(dict(age=.295,details={
        'head/head-age-incr':.16,'head/head-square':.136,
        'nose/nose-width2-incr':.094,'chin/chin-width-incr':.15,
        'expression/units/caucasian/mouth-corner-puller':.23,
        'expression/units/caucasian/mouth-upward-retraction':.096,
        'expression/units/caucasian/eyebrows-left-extern-up':.066,
        'expression/units/caucasian/eyebrows-right-extern-up':.095,
    }),'middleage_caucasian_male','short02',(38,67,101),(143,131,103),'us',beard=1.),
    'mina':Member(dict(sex='female',age=.311,ancestry=(.128,.84,.032),
        height=1.657,muscle=.317,build=.073,details={
            'head/head-oval':.17,'chin/chin-height-incr':.036,
            'nose/nose-volume-decr':.072,'asym/asym-cheek-1-l':.044,
            'expression/units/caucasian/mouth-corner-puller':.214,
            'expression/units/caucasian/eyebrows-left-extern-up':.098,
        }),'middleage_asian_female','ponytail01',(35,89,105),(71,77,88),'jp',seed=375),
    'rae':Member(dict(sex='female',age=.252,ancestry=(.176,.096,.728),
        height=1.719,muscle=.456,build=.094,details={
            'head/head-diamond':.147,'chin/chin-width-incr':.088,
            'nose/nose-scale-vert-incr':.094,'asym/asym-cheek-1-r':.121,
            'expression/units/caucasian/mouth-corner-puller':.307,
            'expression/units/caucasian/eyebrows-right-extern-up':.081,
        }),'middleage_african_female','afro01',(143,52,53),(162,147,121),'us',iris='brown',seed=823),
    'lev':Member(dict(sex='male',age=.563,ancestry=(.827,.132,.041),
        height=1.757,muscle=.414,build=.161,details={
            'head/head-rectangular':.152,'head/head-age-incr':.192,
            'nose/nose-scale-vert-incr':.185,'chin/chin-bones-incr':.223,
            'chin/chin-cleft-incr':.128,'chin/chin-prominent-incr':.092,
            'asym/asym-cheek-1-l':.095,
            'expression/units/caucasian/mouth-corner-puller':.094,
            'expression/units/caucasian/eyebrows-left-extern-up':.186,
        }),'middleage_caucasian_male','short04',(64,89,137),(63,65,68),'ru',
          iris='blue',beard=1.39,seed=911)
}
