import unittest

import numpy as np
from scipy.sparse import csr_matrix,eye

from occupant_sun import project,compress
from probe_volume import cosine,sphere


class ScatteredSun(unittest.TestCase):
    def test_window_and_probe_indices_preserve_chromatic_direction(self):
        rays=np.float32([[0,1,0],[0,-1,0],[1,0,0],[-1,0,0]])
        rho=np.float32([[.82,.15,.1],[.16,.1,.8],[.69,.62,.5]])
        sky=csr_matrix(np.float32([[.37,0],[0,.74],[.89,0]]))
        rows=np.int32([0,1,7])
        angle,site,values=project(2,cosine(rays),rows,np.arange(3),rho,sky,np.int32([19,107]))
        np.testing.assert_array_equal(angle,[19,19,107])
        np.testing.assert_array_equal(site,[0,1,0])
        np.testing.assert_allclose(values[0],.37*cosine(rays[:1])[0,:,None]*rho[0],atol=1.e-7)
        np.testing.assert_allclose(values[2],.74*cosine(rays[1:2])[0,:,None]*rho[1],atol=1.e-7)
        self.assertLess(values[1,1,0],0)

    def test_rounding_a_faint_region_preserves_its_integrated_energy(self):
        n=2048
        sector=np.arange(n)
        power=2.**-17
        _,_,values=project(1,cosine(sphere(2))*2,np.zeros(n,dtype=int),sector,
                           np.full((n,3),power*2,np.float32),eye(n,dtype=np.float32),sector)
        self.assertEqual(len(values),n//8)
        np.testing.assert_allclose(values[:,0].sum(axis=0),n*power,rtol=.001)

    def test_compression_retains_each_exposure_and_signed_shape(self):
        values=cosine(sphere(64))[:,:,None]*np.float32([.58,.77,.89])[None,None,:]
        values*=np.geomspace(.002,1.6,len(values))[:,None,None]
        code,labels,levels=compress(values,len(values))
        self.assertLess(code.min(),0)
        dc=values[:,0].mean(axis=1)
        recovered=np.exp2(-14+levels.astype(float)*13/255)
        np.testing.assert_allclose(recovered,dc,rtol=.018)
        directions=code[labels].astype(float)
        directions/=directions[:,0].mean(axis=1)[:,None,None]
        np.testing.assert_allclose(directions,values/dc[:,None,None],atol=.044)


if __name__=='__main__':unittest.main()
