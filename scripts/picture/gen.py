import cairosvg,io,glob,os,random,sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter,ImageFont,ImageEnhance
from multiprocessing import Pool
L='/home/claude/work/lila/public/piece/'; OWN='/home/claude/chess-trainer/vendor/pieces/'
TRAIN=['cburnett','merida','chessnut','pirouetti','rhosgfx','fantasy','spatial','kiwen-suwi','mpchess','firi','papercut','totoy','pixel','leipzig','companion','chess7','leipzig','cburnett','merida']
TEST=['staunty','california','maestro','tatiana','cardinal','alpha','gioco','fresca','dubrovny','riohacha','reillycraig','caliente','icpieces']
P='PNBRQK'; C=['wP','wN','wB','wR','wQ','wK','bP','bN','bB','bR','bQ','bK']
S={}
def load(sets):
    for s in sets:
        if s in S: continue
        d=[]
        for c in C:
            f=[x for x in (L+s+'/'+c+'.svg',L+s+'/'+c+'.png',L+s+'/'+c+'.webp') if os.path.exists(x)][0]
            im=Image.open(io.BytesIO(cairosvg.svg2png(url=f,output_width=160,output_height=160))) if f.endswith('svg') else Image.open(f)
            d.append(im.convert('RGBA').resize((160,160)))
        S[s]=d
TX=[Image.open(f).convert('RGB').resize((640,640)) for f in glob.glob('/home/claude/work/lila/public/images/board/*') if f.endswith(('.jpg','.png')) and 'thumb' not in f and 'horsey.' not in f.split('/')[-1][:0] and 'ncf' not in f and not any(k in f for k in ('horsey.','orig')) ]
FONTS=[f for f in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if any(k in f for k in ('DejaVuSans','Liberation','Roboto','OpenSans','Lato'))]
r=random
def col(lo,hi): return tuple(r.randint(lo,hi) for _ in range(3))
def board(sets,q):
    n=8*q
    if r.random()<.5: im=ImageEnhance.Contrast(r.choice(TX).resize((n,n))).enhance(r.uniform(.8,1.5))
    else:
        base=np.array(col(0,255),float); g=r.uniform(120,255)
        light=np.clip(base*.25+g*.75+np.random.uniform(-15,15,3),0,255)
        k=r.uniform(.35,.88); dark=np.clip(light*k*(np.random.uniform(.7,1.1,3)),0,255)
        if light.mean()-dark.mean()<18: dark=light*.75
        a=np.zeros((n,n,3)); yy,xx=np.mgrid[:n,:n]; m=((yy//q+xx//q)%2)[...,None]; a=np.where(m==0,light,dark)
        if r.random()<.2: a=a+np.random.normal(0,r.uniform(1,7),(n,n,1))
        im=Image.fromarray(np.clip(a,0,255).astype('uint8'))
    d=ImageDraw.Draw(im,'RGBA')
    for _ in range(r.choice([0,0,2,2,2,3,4])):   # highlights
        x,y=r.randrange(8),r.randrange(8); c=r.choice([(255,255,0),(155,199,0),(246,246,105),(90,140,255),(235,97,80),(255,170,0),col(0,255)]); d.rectangle([x*q,y*q,x*q+q-1,y*q+q-1],fill=c+(r.randint(70,220),))
    if r.random()<.15:
        lc=col(0,120)
        for i in range(9): d.line([i*q,0,i*q,n],fill=lc); d.line([0,i*q,n,i*q],fill=lc)
    if r.random()<.6 and FONTS:   # coordinates in the corners
        f=ImageFont.truetype(r.choice(FONTS),max(7,int(q*r.uniform(.17,.28)))); cl=col(0,255); rt=r.random()<.5; tp=r.random()<.2
        for i in range(8):
            d.text((7*q+q*.8 if rt else 1,i*q+1),str(8-i),font=f,fill=cl+(230,)); d.text((i*q+(2 if rt else q*.8),0 if tp else 8*q-q*.32),'abcdefgh'[i],font=f,fill=cl+(230,))
    s=S[r.choice(sets)]; dens=r.choice([.15,.35,.5,.7,.9]); lab=np.zeros((8,8),int)
    sc=r.uniform(.78,1.06) if r.random()<.8 else r.uniform(.68,.8); dx,dy=r.uniform(-.05,.05),r.uniform(-.06,.05); w=max(4,int(q*sc*r.uniform(.92,1.06))); h=max(4,int(q*sc))
    wt,bk=(col(225,255),col(0,70)) if r.random()<.5 else (None,None); shadow=r.random()<.25; blk=r.uniform(0,.35) if r.random()<.4 else 0
    cache={}
    for y in range(8):
        for x in range(8):
            if r.random()>dens: continue
            c=r.randrange(12); lab[y,x]=c+1
            if c not in cache:
                p=s[c].resize((w,h),Image.BICUBIC); a=np.array(p).astype(float)
                if c<6 and wt: a[...,:3]*=np.array(wt)/255
                if c>=6 and blk: a[...,:3]=a[...,:3]*(1-blk)+np.array(bk if bk else (90,85,80))*blk*1.4
                if c>=6 and r.random()<.0: pass
                cache[c]=Image.fromarray(np.clip(a,0,255).astype('uint8'))
            p=cache[c]; X=int(x*q+(q-w)/2+dx*q); Y=int(y*q+(q-h)/2+dy*q)
            if shadow:
                sh=Image.new('RGBA',p.size,(0,0,0,0)); sh.putalpha(p.getchannel('A').point(lambda v:v*2//5)); im.paste(sh,(X+max(1,q//20),Y+max(1,q//20)),sh)
            im.paste(p,(X,Y),p)
    d=ImageDraw.Draw(im,'RGBA')
    for _ in range(r.choice([0,0,0,0,1,1,2,4])):   # arrows
        x0,y0,x1,y1=[r.randrange(8)*q+q/2 for _ in range(4)]; c=r.choice([(255,170,0),(21,120,27),(0,48,136),(136,32,32),(255,0,0)])+(r.randint(110,215),); wd=max(2,int(q*r.uniform(.1,.24)))
        L_=max(1,np.hypot(x1-x0,y1-y0)); ux,uy=(x1-x0)/L_,(y1-y0)/L_; hd=q*.36; d.line([x0+ux*q*.3,y0+uy*q*.3,x1-ux*hd,y1-uy*hd],fill=c,width=wd); d.polygon([(x1,y1),(x1-ux*hd-uy*hd*.6,y1-uy*hd+ux*hd*.6),(x1-ux*hd+uy*hd*.6,y1-uy*hd-ux*hd*.6)],fill=c)
    for _ in range(r.choice([0,0,0,1,4])):   # move dots, circles, badges
        x,y=r.randrange(8)*q,r.randrange(8)*q; k=r.random()
        if k<.4: z=q*.34; d.ellipse([x+z,y+z,x+q-z,y+q-z],fill=(20,85,30,120))
        elif k<.7: d.ellipse([x+1,y+1,x+q-1,y+q-1],outline=col(0,200)+(200,),width=max(1,q//14))
        else: b=q*.38; d.ellipse([x+q-b*.8,y-b*.2,x+q+b*.2,y+b*.8],fill=col(0,255)+(255,))
    return im,lab
def deg(im):
    if r.random()<.3: im=im.filter(ImageFilter.GaussianBlur(r.uniform(.2,.018*im.size[0]/8+.3)))
    if r.random()<.5: im=ImageEnhance.Contrast(im).enhance(r.uniform(.65,1.25))
    if r.random()<.5: im=ImageEnhance.Brightness(im).enhance(r.uniform(.7,1.2))
    if r.random()<.6: b=io.BytesIO(); im.save(b,'JPEG',quality=r.randint(25,92)); im=Image.open(b)
    return im.convert('L')
def tiles(im,q0,T=32):
    n=im.size[0]; q=n/8; out=np.zeros((64,T,T),'uint8'); ox,oy=r.uniform(-.05,.05)*q,r.uniform(-.05,.05)*q; k=r.uniform(.985,1.015); pad=int(q); big=Image.new('L',(n+2*pad,n+2*pad),r.randint(0,255)); big.paste(im,(pad,pad))
    side=int(8*T); reg=(pad+ox+n/2*(1-k),pad+oy+n/2*(1-k),pad+ox+n/2*(1+k),pad+oy+n/2*(1+k))
    a=np.array(big.resize((side,side),Image.BOX if n>side*1.5 else Image.BILINEAR,box=reg))
    return a.reshape(8,T,8,T).transpose(0,2,1,3).reshape(64,T,T)
def job(a):
    seed,n,sets=a; r.seed(seed); np.random.seed(seed); load(sets); X=[];Y=[]
    for _ in range(n):
        q=int(np.exp(r.uniform(np.log(16),np.log(90)))); im,l=board(sets,q); X.append(tiles(deg(im),q)); Y.append(l.ravel())
    return np.concatenate(X),np.concatenate(Y).astype('uint8')
if __name__=='__main__':
    n=int(sys.argv[1]); off=int(sys.argv[2])
    with Pool(2) as p:
        R=p.map(job,[(off+i,250,TRAIN) for i in range(n//250)],chunksize=1); np.savez('v/train.npz',X=np.concatenate([a for a,_ in R]),Y=np.concatenate([b for _,b in R]))
        R=p.map(job,[(9000+i,20,[s]) for i,s in enumerate(TEST)],chunksize=1); np.savez('v/test.npz',X=np.stack([a for a,_ in R]),Y=np.stack([b for _,b in R]))
