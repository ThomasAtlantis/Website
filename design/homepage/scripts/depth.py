import numpy as np, cv2
from pathlib import Path
R = Path(__file__).resolve().parents[1]
D = R.parents[1] / 'tmp' / 'homepage' / 'render'
D.mkdir(parents=True, exist_ok=True)
m=np.load(D/'mesh.npz');T=m['tri'];ids=m['water'];z=np.full((1080,1920),500.);water=np.zeros_like(z,dtype=np.uint8);print('triangles',len(T));mn=np.floor(T[:,:,:2].min(axis=1)).astype(int).clip([0,0],[1920,1080]);mx=np.ceil(T[:,:,:2].max(axis=1)).astype(int).clip([0,0],[1920,1080])
for i in np.where(((mx-mn)>0).all(axis=1))[0]:
 x,y=mn[i];r,b=mx[i];(u,v,a),(j,k,c),(g,h,d)=T[i];det=(k-h)*(u-g)+(g-j)*(v-h)
 if abs(det)<1e-4:continue
 Y,X=np.ogrid[y:b,x:r];X=X+.5-g;Y=Y+.5-h;U=((k-h)*X+(g-j)*Y)/det;V=((h-v)*X+(u-g)*Y)/det;W=1-U-V;depth=1/(U/a+V/c+W/d);sl=z[y:b,x:r];valid=(U>=-1e-6)&(V>=-1e-6)&(W>=-1e-6)&(depth<sl);sl[valid]=depth[valid];water[y:b,x:r][valid]=ids[i]*255
cv2.imwrite(str(D/'water.png'),cv2.erode(water,np.ones((3,3),np.uint8)));cv2.imwrite(str(D/'depth.png'),np.uint8(np.clip(np.round((z-182)*4),0,255)));print('river pixels',np.count_nonzero(water))
