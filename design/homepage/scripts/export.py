from PIL import Image
import base64, json, cv2, numpy as np
from pathlib import Path
R = Path(__file__).resolve().parents[1]
D = R.parents[1] / 'tmp' / 'homepage' / 'render'
D.mkdir(parents=True, exist_ok=True)
P = D.parent / 'town'
P.mkdir(exist_ok=True)
def load(n):return Image.open(D/(n+'.png'))
def save(im,n):
 path=n+'.webp';im.save(P/path,quality=93,method=6);return path
base=load('empty');save(base,'base');data=json.loads((R/'assets/hotspots.json').read_text(encoding='utf8'));meta=json.loads((D/'coords.json').read_text());extra={'wins':[]}
# Extra margins (left, top, right, bottom) outside the existing full-strength light.
spill={'about':(144,96,144,224),'literature':(128,96,128,144),'project':(144,96,144,160)}
def patch(before,after,rect,n):
 a=before.crop(rect).convert('RGB');b=after.crop(rect).convert('RGB');err=cv2.GaussianBlur(np.abs(np.array(b,dtype=np.float32)-np.array(a,dtype=np.float32)).max(axis=2),(0,0),1.5);alpha=cv2.GaussianBlur(np.clip((err-3)/4,0,1),(0,0),1.3);assert np.sum(alpha>.5)>500
 if n in spill:
  left,top,right,bottom=spill[n];h,w=alpha.shape;Y,X=np.ogrid[:h,:w]
  # Smooth only opacity, with zero slope at both ends of each margin.
  def fade(t):
   t=np.clip(t,0,1);return t*t*(3-2*t)
  alpha*=fade(X/left)*fade((w-1-X)/right)*fade(Y/top)*fade((h-1-Y)/bottom)
 b.putalpha(Image.fromarray(np.uint8(alpha*255)));return save(b,n)
for item in data['items']:
 x,y,w,h=item['rect'];n=item['id'];l,t,r,b=spill.get(n,(0,0,0,0))
 item['rect']=[x-l,y-t,w+l+r,h+t+b];patch(base,load(n),(x-l,y-t,x+w+r,y+h+b),n)
extra['matrix']=json.loads((D/'camera.json').read_text());depth=load('depth');depth.save(D/'depth.webp',lossless=True,method=6);assert np.array_equal(np.array(depth),np.array(Image.open(D/'depth.webp').convert('L')));extra['depth']='data:image/webp;base64,'+base64.b64encode((D/'depth.webp').read_bytes()).decode()
water=Image.new('RGBA',(1920,380));water.putalpha(load('water').crop((0,0,1920,380)));extra['water']=save(water,'riverMask')
for i,(x,y) in enumerate([(274,127),(414,163),(1822,442)]):
 rect=(x-38,y-72,x+38,y+16);fn=patch(base,load('windows'),rect,'room'+str(i));extra['wins'].append([rect[0],rect[1],fn])
for k,samples in [('bus',[-18,-8.6,-5,8,16]),('car',[-18,-8,2,11])]:
 lane=meta[k]['lane'];views=[]
 for t in samples:
  im=load(k+str(t));bounds=im.getbbox();assert bounds[3]<1080;j=int((t+50)//5)*5;q=(t+50-j)/5;X,Y,Z=[a+(b-a)*q for a,b in zip(lane[j],lane[j+5])];views.append([t,round(bounds[0]-X,3),round(bounds[1]-Y,3),Z,save(im.crop(bounds),k+str(t))]);print(k,t,bounds)
 extra[k]={'views':views,'lane':lane[::5]}
mask=load('front').getchannel('A');black=Image.new('RGBA',mask.size);black.putalpha(mask);extra['mask']=save(black.crop((0,520,1920,1080)),'cover');data['motion']=extra
public=R.parents[1]/'public'; poems=json.loads((public/'data/literature/poems.json').read_text(encoding='utf8'));photos=[]
for i in (2,3):
 pic=Image.open(public/f'images/homepage/{i}.jpg').convert('RGB');pic.thumbnail((850,640));fn=f'memory{i}.webp';pic.save(P/fn,quality=82,method=6);photos.append(fn)
Image.open(public/'images/homepage/wechat_blog_qrcode.png').convert('RGB').save(P/'journal.webp',lossless=True,method=6)
data['keepsakes']={'photos':photos,'qr':'journal.webp','poems':[{k:p[k] for k in ('title','content','createdAt','_id')} for p in poems if p['category']=='诗歌']};print('poems',len(data['keepsakes']['poems']))
def script():return 'window.TOWN='+json.dumps(data,separators=(',',':'),ensure_ascii=False).replace('<',r'\u003c')+';'
(P/'assets.js').write_text(script(),encoding='utf8')
print('Exported:', P)
