import unittest

import numpy as np

from screen_light import encode,decode


class WorkLight(unittest.TestCase):
    def test_lamp_survives_next_to_a_brighter_display(self):
        rng=np.random.default_rng(17)
        for count in (2,4,5,9,16):
            n=1300
            field=rng.uniform(.0001,.068,(count,n)).astype(np.float32)
            field[-1]*=.01
            strongest=np.argmax(field[:-1],axis=0)
            field[strongest,np.arange(n)]+=.036
            data=encode(field,True)
            total=decode(data,count,True).T
            np.testing.assert_allclose(total[-1],field[-1],atol=.00012)
            np.testing.assert_allclose(total[:-1].sum(axis=0),field[:-1].sum(axis=0),atol=.006)
            self.assertTrue(np.all(total[strongest,np.arange(n)]>0))

    def test_lamp_isolated_when_displays_are_off(self):
        field=np.zeros((8,300),np.float32)
        field[-1]=.043
        actual=decode(encode(field,True),8,True).T
        self.assertFalse(np.any(actual[:-1]))
        np.testing.assert_allclose(actual[-1],.043,atol=.001)


if __name__=='__main__':unittest.main()
