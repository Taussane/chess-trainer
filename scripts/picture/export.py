import numpy as np
d=np.load('/home/claude/work/v/net.npz'); o=b''
for i in range(7):
    w=d[f'w{i}']; b=d[f'b{i}'].astype('<f4'); f=w.reshape(-1,w.shape[-1]); s=(np.abs(f).max(0)/127+1e-12).astype('<f4'); o+=s.tobytes()+b.tobytes()+np.clip(np.round(f/s),-127,127).astype('int8').tobytes()
    while len(o)%4: o+=b'\0'
open('/home/claude/chess-trainer/picture-net.bin','wb').write(o); print(len(o))
