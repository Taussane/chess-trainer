import json,collections as C,random
X=[json.loads(l) for f in '01' for l in open(f+'.jsonl') if l.endswith('}\n')]
n=sum(x['n'] for x in X);A=[dict(r,g=x['g']) for x in X for r in x['r']]
T=len(json.load(open('/home/claude/chess-trainer/app/data/GAME_MOVES.txt')))
def kind(r):
    w=r['w'];b,s=w[0],w[1] if len(w)>1 else 0
    return 'win' if b>=70 and s<70 else 'increase/keep win' if b>=70 else 'save' if b<60 and s<40 and b>=35 else 'edge' if b>=50 else 'hold worse'
print(len(X),'games',n,'positions; one-good',len(A),'per game',round(len(A)/len(X),1),'sec/game',sum(x['sec'] for x in X)/len(X),'total games',T)
NR=[r for r in A if not r['recap']];print('not recapture',len(NR))
for name,S in (('all',A),('not recap',NR),('not recap, 2+ moves',[r for r in NR if len(r['line'])>1])):
    print(name,len(S),'len',sorted(C.Counter(len(r['line']) for r in S).items()),'gap>=10/15/20',[sum(r['line'][0][1]>=t for r in S) for t in(10,15,20)])
    print('  kind',C.Counter(map(kind,S)),'quiet',sum(not(r['cap'] or r['giv'] or r['chk']) for r in S),'endgame',sum(r['nonp']<=6 for r in S),'hit',sum(r['hit'] for r in S),'deep fd>=8/12',sum(r['fd']>=8 for r in S),sum(r['fd']>=12 for r in S),'in check',sum(r['chk'] for r in S))
# distinct: no puzzle inside an earlier kept line (same game, k within its moves)
def distinct(S):
    o=[];e={}
    for r in sorted(S,key=lambda r:(r['g'],r['k'])):
        if r['k']<e.get(r['g'],-1): continue
        o.append(r);e[r['g']]=r['k']+2*len(r['line'])
    return o
for g10 in (5,10,15):
  for ml in (1,2,3):
    D=distinct([r for r in NR if r['line'][0][1]>=g10 and len(r['line'])>=ml and r['fd']>=6 and not (r['w'][1:2] or [0])[0]>=85])
    print('filter gap>=%d len>=%d, not obvious'%(g10,ml),len(D),'->',round(len(D)/len(X)*T),dict(C.Counter(map(kind,D))),'quiet',sum(not(r['cap'] or r['giv']) for r in D),'endg',sum(r['nonp']<=6 for r in D),'missed by master',sum(not r['hit'] for r in D))
if __name__=='__main__':
    random.seed(3)
    D=distinct([r for r in NR if r['line'][0][1]>=10 and len(r['line'])>=2 and r['fd']>=6])
    for r in random.sample(D,min(22,len(D))): print(r['g'],r['k'],kind(r),'endg' if r['nonp']<=6 else '','fd',r['fd'],r['s'],'game',r['game'],'|',r['fen'],'|',' / '.join(f"{l[0]}({l[1]:.0f}) {l[4] if len(l)>4 else ''}" for l in r['line']))
