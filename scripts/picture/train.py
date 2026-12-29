import numpy as np,jax,jax.numpy as jnp,optax,time,json,sys
from jax import lax
d=np.load('v/train.npz'); X=d['X'];Y=d['Y'].astype('int32'); t=np.load('v/test.npz'); XT=t['X'];YT=t['Y']; TEST=['staunty','california','maestro','tatiana','cardinal','alpha','gioco','fresca','dubrovny','riohacha','reillycraig','caliente','icpieces']
SH=[(3,1,16),(3,16,24),(3,24,32),(3,32,48),(3,48,64)]
def init(k):
    p={};
    for i,(s,a,b) in enumerate(SH): k,q=jax.random.split(k); p[f'w{i}']=jax.random.normal(q,(s,s,a,b))*np.sqrt(2/(s*s*a)); p[f'b{i}']=jnp.zeros(b)
    k,q=jax.random.split(k); p['w5']=jax.random.normal(q,(1024,64))*np.sqrt(2/1024); p['b5']=jnp.zeros(64); k,q=jax.random.split(k); p['w6']=jax.random.normal(q,(64,13))*.1; p['b6']=jnp.zeros(13); return p
def net(p,x,key=None):   # x: float 0..1 NHW ; pools after 0,2,4
    h=(x[...,None]-.5)*2
    for i in range(5):
        h=jax.nn.relu(lax.conv_general_dilated(h,p[f'w{i}'],(1,1),'SAME',dimension_numbers=('NHWC','HWIO','NHWC'))+p[f'b{i}'])
        if i in(0,2,4): h=lax.reduce_window(h,-jnp.inf,lax.max,(1,2,2,1),(1,2,2,1),'VALID')
    h=h.reshape(h.shape[0],-1)
    if key is not None: h=h*jax.random.bernoulli(key,.75,h.shape)/.75
    h=jax.nn.relu(h@p['w5']+p['b5']); return h@p['w6']+p['b6']
BS=256; EP=int(sys.argv[1]); N=len(X); st=N//BS*EP
opt=optax.adamw(optax.cosine_onecycle_schedule(st,1.6e-3,.08),weight_decay=1e-3); p={k:jnp.array(v) for k,v in np.load('v/net1.npz').items()}; s=opt.init(p)
@jax.jit
def step(p,s,x,y,k):
    f=lambda p:optax.softmax_cross_entropy(net(p,x,k),optax.smooth_labels(jax.nn.one_hot(y,13),.03)).mean()
    l,g=jax.value_and_grad(f)(p); u,s=opt.update(g,s,p); return optax.apply_updates(p,u),s,l
pred=jax.jit(lambda p,x:net(p,x).argmax(-1))
def ev():
    r={};
    for i,n in enumerate(TEST): r[n]=round(float((np.array(pred(p,XT[i]/np.float32(255)))==YT[i]).mean())*100,1)
    return r
rng=np.random.default_rng(5); k=jax.random.PRNGKey(9); i=0; t0=time.time()
for e in range(EP):
    o=rng.permutation(N)
    for b in range(N//BS):
        j=o[b*BS:b*BS+BS]; x=X[j].astype('float32')/255
        x=np.clip((x-.5)*rng.uniform(.6,1.2,(BS,1,1)).astype('float32')+.5+rng.uniform(-.15,.15,(BS,1,1)).astype('float32'),0,1)
        k,q=jax.random.split(k); p,s,l=step(p,s,x,Y[j],q); i+=1
        if i%500==0: print(i,st,round(float(l),3),int(time.time()-t0),flush=True)
    print('EPOCH',e,ev(),flush=True); np.savez('v/net.npz',**{a:np.array(v) for a,v in p.items()})
print('DONE')
