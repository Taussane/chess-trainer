# Feasibility: one-good-move positions in the master games, and the lines they start.
import chess,chess.engine,json,random,math,sys,time,os
SH,N,MAXMIN=int(sys.argv[1]),int(sys.argv[2]),float(sys.argv[3])
R='/home/claude/chess-trainer/';O='/home/claude/work/puz/'
G=json.load(open(R+'app/data/GAME_MOVES.txt'));ids=sorted(G,key=lambda x:int(x[1:]));random.Random(7).shuffle(ids)
LOOK,FULL=60000,1000000;GAP=5
e=chess.engine.SimpleEngine.popen_uci(R+'engine/stockfish');e.configure({'Hash':64,'Threads':1})
def win(s):
    s=s.relative
    if s.is_mate(): return 100. if s.mate()>0 else 0.
    return 100/(1+math.exp(-0.00368208*s.score()))
def st(s):
    s=s.relative; return 'm%d'%s.mate() if s.is_mate() else s.score()
def go(b,nodes,n=3,track=False):
    byd={};last={}
    with e.analysis(b,chess.engine.Limit(nodes=nodes),multipv=n,game=object()) as a:
        for i in a:
            if 'pv' in i and 'score' in i and not i.get('upperbound') and not i.get('lowerbound'):
                k=i.get('multipv',1);last[k]=i
                if k==1: byd[i['depth']]=i['pv'][0]
    L=sorted(({'m':i['pv'][0],'w':win(i['score']),'s':st(i['score'])} for i in last.values()),key=lambda x:-x['w'])
    ds=sorted(byd);fd=ds[-1] if ds else 0
    for d in reversed(ds):
        if byd[d]!=L[0]['m']: break
        fd=d
    return L,fd
def gap(L): return 100. if len(L)<2 else L[0]['w']-L[1]['w']
t0=time.time();F=O+f'{SH}.jsonl';done=set()
if os.path.exists(F): done={json.loads(l)['g'] for l in open(F)}
out=open(F,'a')
for g in ids[SH::N]:
    if g in done: continue
    if time.time()-t0>MAXMIN*60: break
    t1=time.time();b=chess.Board();res=[];np=0;prev=None;prevcap=False
    for k,san in enumerate(G[g].split()):
        try: mv=b.parse_san(san)
        except Exception: break
        if k>=8 and b.legal_moves.count()>=4:
            np+=1;L,fd=go(b,LOOK)
            if gap(L)>=4 and L[0]['w']>=20:
                L,fd=go(b,FULL)
                if gap(L)>=GAP and L[0]['w']>=20:
                    m=L[0]['m'];recap=prevcap and m.to_square==prev.to_square
                    line=[];c=b.copy();LL=L
                    while True:
                        x=LL[0]['m'];line.append([c.san(x),round(gap(LL),1),round(LL[0]['w'],1),c.legal_moves.count()]);c.push(x)
                        if c.is_game_over() or len(line)>=8: break
                        r,_=go(c,FULL//2,1);rs=c.san(r[0]['m']);c.push(r[0]['m'])
                        if c.is_game_over(): break
                        LL,_=go(c,FULL//2)
                        if gap(LL)<GAP: break
                        line[-1].append(rs)
                    res.append({'k':k,'fen':b.fen(),'s':[l['s'] for l in L],'w':[round(l['w'],1) for l in L],'san':b.san(m),'game':san,'hit':m==mv,'recap':recap,'chk':b.is_check(),'cap':b.is_capture(m),'giv':b.gives_check(m),'fd':fd,'pc':len(b.piece_map()),'nonp':sum(p.piece_type not in(1,6) for p in b.piece_map().values()),'line':line})
        prevcap=b.is_capture(mv);prev=mv;b.push(mv)
    out.write(json.dumps({'g':g,'n':np,'sec':round(time.time()-t1),'r':res})+'\n');out.flush()
e.quit()
