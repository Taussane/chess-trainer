import io,contextlib,json,collections as C,math
with contextlib.redirect_stdout(io.StringIO()): import an
W=lambda c:100/(1+math.exp(-0.00368208*c));P=json.load(open('/home/claude/chess-trainer/master-pass.json'))
def before(r):   # winning chances before the opponent's last move, for the side to play now
    try: v=P[r['g']].split(' ')[r['k']-1].split(':')[1]
    except Exception: return None
    return 100-((100 if v[1]!='-' else 0) if v[0]=='m' else W(int(v)))
def cut(r,first,nxt,lo):
    w=r['w'];n=0
    if w[0]<W(lo) or r['fd']<6 or (w[1:2]or[0])[0]>=85: return None
    for i,l in enumerate(r['line']):
        if l[1]<(nxt if i else first): break
        n+=1
    return dict(r,line=r['line'][:n]) if n else None
def rule(first,nxt,lo): return an.distinct([x for x in(cut(r,first,nxt,lo) for r in an.NR) if x])
def desc(D,nm):
    N=len(D);b=[before(r) for r in D]
    print(nm,N,'->',round(N/106*1179),'2+',round(sum(len(r['line'])>1 for r in D)/106*1179),'avg moves %.1f'%(sum(len(r['line']) for r in D)/N),'quiet',round(100*sum(not(r['cap'] or r['giv']) for r in D)/N),'endg',round(100*sum(r['nonp']<=6 for r in D)/N),'missed',round(100*sum(not r['hit'] for r in D)/N),
     'best>=+2',round(100*sum(r['w'][0]>=W(200) for r in D)/N),'equalish',round(100*sum(W(-50)<=r['w'][0]<=W(50) for r in D)/N),'behind<-0.5',round(100*sum(r['w'][0]<W(-50) for r in D)/N),
     'after opp error>=10',round(100*sum(x is not None and r['w'][0]-x>=10 for r,x in zip(D,b))/N),'median gap',sorted(r['line'][0][1] for r in D)[N//2],
     'lichess rule',sum(r['w'][0]>=W(200) and r['line'][0][1]>=35 and x is not None and r['w'][0]-x>=30 and len(r['line'])>1 for r,x in zip(D,b)),'lichess gap only',sum(r['w'][0]>=W(200) and r['line'][0][1]>=35 for r in D))
if __name__=='__main__':
    for a in((5,5,-9999),(5,5,-150),(10,10,-150),(10,5,-150),(10,5,-200),(15,5,-150)): desc(rule(*a),a)
