import json,random,sys,collections as C
X=[json.loads(l) for f in '01' for l in open(f'p{f}.txt') if l.endswith('}\n')]
ok=[x for x in X if x['line']]
print(len(X),'looked at',len(ok),'kept',C.Counter(x['why'] for x in X),'moves',C.Counter(len(x['line']) for x in ok),C.Counter(x['kind'] for x in ok))
# the mix: a good part of 2+ moves, at most 3 a game; the easier ones first
random.Random(4).shuffle(ok);multi=[x for x in ok if len(x['line'])>1];one=[x for x in ok if len(x['line'])==1]
n=int(sys.argv[1]);sel=[];per=C.Counter()
for x in multi[:max(20,n-len(one))]+one+multi[max(20,n-len(one)):]:
    if len(sel)<n and per[x['g']]<3: sel.append(x);per[x['g']]+=1
sel.sort(key=lambda x:x['fd']);head=sel[:5];tail=sel[5:];random.Random(9).shuffle(tail);sel=head+tail
out=[[x['g'],x['k'],[[s[0],s[1]]+([s[5]] if len(s)>5 else []) for s in x['line']]] for x in sel]
open('/home/claude/chess-trainer/puzzles-test.json','w').write('[\n'+',\n'.join(json.dumps(o,separators=(',',':')) for o in out)+'\n]\n')
print(len(out),C.Counter(len(x['line']) for x in sel),C.Counter(x['kind'] for x in sel),'endgames',sum(x['nonp']<=6 for x in sel))
for i,x in enumerate(sel): print(i+1,x['g'],x['k'],x['kind'],[s[4] for s in x['line']],'game',x['game'],[s[2:4] for s in x['line']])
