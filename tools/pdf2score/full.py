import fitz,collections,json,sys,warnings
warnings.filterwarnings('ignore')
NAMES=['Snare drum','Doffe drum',"Bongo's",'Tim Toms','Tamboerijn','Bekken','Tenor drum','Bassdrum']
HEADS={0xe12d:'n',0xe13b:'x'}; RESTS={0xe107:1.0,0xe109:.5,0xe100:'bar',0xe102:2.0}
FLAGS={0xe194,0xe190}; ACC={0xe4a0:'acc',0xe844:'acc',0xe169:'marc'}
def load():
    doc=fitz.open('full.pdf'); out=[]
    for pi,pg in enumerate(doc):
        G=[]
        for sp in pg.get_texttrace():
            for ch in sp['chars']: G.append((ch[0],ch[2][0],ch[2][1],sp['font'],sp['size']))
        D=pg.get_drawings()
        segs=[];stems=[];beams=[];trems=[];bars=[];thick=[];hl=[];curves=[]
        for d in D:
            r=d['rect'];k=''.join(i[0] for i in d['items']);w=d.get('width') or 0
            if d['type']=='s' and k=='lllll': segs.append(r)
            elif d['type']=='s' and k=='l' and r.width<1 and r.height>3:
                if abs(w-.65)<.06: stems.append(r)
                elif w>2: thick.append(r)
                else: bars.append(r)
            elif d['type']=='f' and len(k)==4: beams.append(r)
            elif d['type']=='f': trems.append(r)
            elif d['type']=='s' and k=='l' and r.height<1 and r.width>4: hl.append(r)
            elif 'c' in k: curves.append(r)
        out.append(dict(pi=pi,G=G,segs=segs,stems=stems,beams=beams,trems=trems,bars=bars,thick=thick,hl=hl,curves=curves,pg=pg))
    return out
def build():
    pages=load(); measures=[]   # list of dict per measure with per-staff events
    for P in pages:
        tops=sorted(set(round(r.y0,1) for r in P['segs']))
        assert len(tops)%8==0, (P['pi'],tops)
        for si in range(len(tops)//8):
            st=tops[si*8:si*8+8]
            xs=sorted(set((round(r.x0,1),round(r.x1,1)) for r in P['segs'] if abs(r.y0-st[0])<1))
            # samenvoegen van piepkleine stukjes (herhaaltekens)
            ms=[]
            for a,b in xs:
                if ms and b-a<8: ms[-1]=(ms[-1][0],b)
                elif ms and ms[-1][1]-ms[-1][0]<8: ms[-1]=(ms[-1][0],b)
                else: ms.append((a,b))
            for mi,(a,b) in enumerate(ms):
                M=dict(page=P['pi'],sys=si,x0=a,x1=b,y0=st[0],y1=st[-1]+20,staves={})
                for k,top in enumerate(st):
                    M['staves'][NAMES[k]]=staff_events(P,top,a,b,first=(mi==0))
                anchor(M)
                measures.append(M)
    return pages,measures
def anchor(M):
    good=[v for v in M['staves'].values() if abs(v['total']-2)<1e-6]
    A=sorted(set((round(n['x'],1),n['time']) for v in good for n in v['notes'] if not n['grace']))
    for name,v in M['staves'].items():
        if abs(v['total']-2)<1e-6: continue
        v['fixed']=[]
        for n in v['notes']:
            near=[a for a in A if abs(a[0]-n['x'])<1.2]
            if near:
                old=n['time']; n['time']=min(near,key=lambda a:abs(a[0]-n['x']))[1]
                v['fixed'].append((old,n['time']))
            else: v.setdefault('unk',[]).append(round(n['x'],1))
def staff_events(P,top,a,b,first):
    G=P['G']; inY=lambda y: top-12<y<top+32; inX=lambda x: a+1<x<b-1
    ev=[]
    heads=[g for g in G if g[0] in HEADS and inY(g[2]) and inX(g[1])]
    for g in heads:
        hx,hy=g[1],g[2]; grace=g[4]<16; hw=(6.6 if g[0]==0xe12d else 6.2)*(g[4]/20)
        c=[s for s in P['stems'] if (abs(s.x0-hx)<1.6 or abs(s.x0-hx-hw)<1.6) and s.y0-3<=hy<=s.y1+3]
        s=min(c,key=lambda s:min(abs(s.x0-hx),abs(s.x0-hx-hw))+(0 if s.y0-1<=hy<=s.y1+1 else 1)) if c else None
        nb=nt=fl=0
        if s:
            for r in P['beams']:
                if r.x0-.6<=s.x0<=r.x1+.6 and r.y1>=s.y0-.6 and r.y0<=s.y1+.6 and r.height<14: nb+=1
            for r in P['trems']:
                if r.x0-.6<=s.x0<=r.x1+.6 and r.y1>=s.y0-.6 and r.y0<=s.y1+.6: nt+=1
            fl=sum(1 for f in G if abs(f[1]-s.x0)<2 and ((f[0]==0xe194 and abs(f[2]-s.y1)<3) or (f[0]==0xe190 and abs(f[2]-s.y0)<3)))
        dot=any(d[0]==0xe127 and 3<d[1]-hx<14 and abs(d[2]-hy)<4 for d in G)
        acc=[ACC[q[0]] for q in G if q[0] in ACC and abs(q[1]+3-(hx+3.3))<6 and abs(q[2]-hy)<26]
        ev.append(dict(t='n',grace=grace,kind=HEADS[g[0]],x=hx,dy=round(hy-top,1),stem=(round(s.x0,1) if s else None),beams=nb+fl,trem=nt,dot=dot,acc=sorted(set(acc))))
    for g in G:
        if g[0] in RESTS and top-1<g[2]<top+22 and inX(g[1]) and not (g[0]==0xe100 and heads): ev.append(dict(t='r',x=g[1],dur=RESTS[g[0]]))
    ev.sort(key=lambda e:e['x'])
    # tijden: noten op dezelfde steel vormen een akkoord
    t=0; out=[]; last=None
    for e in ev:
        if e['t']=='r':
            d=2.0 if e['dur']=='bar' else e['dur']; t+=d; last=None; continue
        if e['grace']:
            out.append(dict(e,time=t,dur=0)); continue
        if last is not None and e['stem'] is not None and e['stem']==last[0]:
            out.append(dict(e,time=last[1])); continue
        d=1/2**e['beams']*(1.5 if e['dot'] else 1)
        out.append(dict(e,time=t,dur=d)); last=(e['stem'],t); t+=d
    return dict(notes=out,total=round(t,4))
if __name__=='__main__':
    pages,M=build()
    print(len(M),'maten')
    for i,m in enumerate(M):
        bad={k:(v['total'],v.get('unk')) for k,v in m['staves'].items() if abs(v['total']-2)>1e-6}
        if bad: print(i+1,'p',m['page']+1,bad)
