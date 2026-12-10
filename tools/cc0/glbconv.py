import json,struct,numpy as np,base64,sys
def load(fn):
    b=open(fn,'rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);bin_=b[20+l+8:]
    CT={5126:'<f4',5123:'<u2',5121:'<u1',5125:'<u4'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
    def acc(i):
        a=j['accessors'][i];bv=j['bufferViews'][a['bufferView']];dt=np.dtype(CT[a['componentType']]);n=NC[a['type']]
        off=bv.get('byteOffset',0)+a.get('byteOffset',0);st=bv.get('byteStride',0)
        if st and st!=dt.itemsize*n:
            raw=np.frombuffer((bin_[off:off+a['count']*st]).ljust(a['count']*st,b'\0'),np.uint8).reshape(-1,st)[:,:dt.itemsize*n].copy();arr=raw.view(dt).reshape(a['count'],n)
        else: arr=np.frombuffer(bin_,dt,a['count']*n,off).reshape(a['count'],n).copy()
        if a.get('normalized'): arr=arr.astype('f4')/np.iinfo(dt).max
        return arr
    return j,acc
def q2m(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def trs(t,r,s):
    M=np.eye(4);M[:3,:3]=q2m(r)*np.array(s);M[:3,3]=t;return M
def nodeTRS(n):
    if 'matrix' in n: raise Exception('matrix')
    return list(n.get('translation',[0,0,0])),list(n.get('rotation',[0,0,0,1])),list(n.get('scale',[1,1,1]))
def interp(times,vals,t,quat):
    if t<=times[0]: return vals[0]
    if t>=times[-1]: return vals[-1]
    i=np.searchsorted(times,t)-1;f=(t-times[i])/(times[i+1]-times[i]);a,b=vals[i],vals[i+1]
    if quat:
        if np.dot(a,b)<0:b=-b
        r=a*(1-f)+b*f;return r/np.linalg.norm(r)
    return a*(1-f)+b*f
def convert(fn,anims,bakeAnim,bakeT):
    j,acc=load(fn);N=j['nodes'];par={}
    for i,n in enumerate(N):
        for c in n.get('children',[]):par[c]=i
    rest=[nodeTRS(n) for n in N]
    def worlds(loc):
        W=[None]*len(N)
        def w(i):
            if W[i] is None:
                M=trs(*loc[i]);W[i]=w(par[i])@M if i in par else M
            return W[i]
        for i in range(len(N)):w(i)
        return W
    W0=worlds(rest);sk=j['skins'][0];J=sk['joints'];IBM=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    jidx={n:k for k,n in enumerate(J)}
    P=[];NR=[];JO=[];WE=[];IDX=[];LAB=[]
    for ni,n in enumerate(N):
        if 'mesh' not in n:continue
        for pr in j['meshes'][n['mesh']]['primitives']:
            A=pr['attributes'];p=acc(A['POSITION']).astype('f8');nn=acc(A['NORMAL']).astype('f8');base=sum(len(x) for x in P)
            if 'JOINTS_0' in A:
                jo=acc(A['JOINTS_0']).astype(int);we=acc(A['WEIGHTS_0']).astype('f8')
            else:
                M=W0[ni];p=(M[:3,:3]@p.T).T+M[:3,3];R=M[:3,:3];nn=(R@nn.T).T;nn/=np.linalg.norm(nn,axis=1,keepdims=True)
                a=par.get(ni)
                while a is not None and a not in jidx:a=par.get(a)
                jo=np.zeros((len(p),4),int);jo[:,0]=jidx[a];we=np.zeros((len(p),4));we[:,0]=1
            we/=we.sum(1,keepdims=True)
            P.append(p);NR.append(nn);JO.append(jo);WE.append(we);IDX.append(acc(pr['indices']).reshape(-1)+base)
            dom=jo[np.arange(len(p)),we.argmax(1)];LAB.append([ (N[ni]['name'] if 'JOINTS_0' not in A else N[J[d]]['name']) for d in dom])
    P=np.vstack(P);NR=np.vstack(NR);JO=np.vstack(JO);WE=np.vstack(WE);IDX=np.concatenate(IDX);LAB=sum(LAB,[])
    # nodes needed: joints + ancestors
    need=set()
    for jn in J:
        a=jn
        while a is not None:need.add(a);a=par.get(a)
    order=sorted(need,key=lambda i:(lambda d:d)(len([0 for _ in iter(lambda:None,1)]) if False else 0))
    # topological order
    order=[];seen=set()
    def visit(i):
        if i in seen:return
        if i in par and par[i] in need:visit(par[i])
        seen.add(i);order.append(i)
    for i in sorted(need):visit(i)
    pos={n:k for k,n in enumerate(order)}
    nodes=[{'n':N[i]['name'],'p':pos[par[i]] if i in par and par[i] in need else -1,'t':rest[i][0],'r':rest[i][1],'s':rest[i][2]} for i in order]
    joints=[pos[x] for x in J]
    AN={}
    for a in j['animations']:
        if a['name'] not in anims and a['name']!=bakeAnim:continue
        tr=[]
        for ch in a['channels']:
            s=a['samplers'][ch['sampler']];tn=ch['target']['node'];pth=ch['target']['path']
            if tn not in pos:continue
            tr.append({'b':pos[tn],'p':pth,'t':acc(s['input']).reshape(-1).round(4).tolist(),'v':acc(s['output']).reshape(-1).round(4).tolist()})
        AN[a['name']]=tr
    # bake
    loc=[list(map(list,r)) for r in rest]
    for tr in AN[bakeAnim]:
        ni=order[tr['b']];t=np.array(tr['t']);k={'translation':3,'rotation':4,'scale':3}[tr['p']];v=np.array(tr['v']).reshape(-1,k)
        val=interp(t,v,bakeT*t[-1],tr['p']=='rotation');loc[ni][{'translation':0,'rotation':1,'scale':2}[tr['p']]]=list(val)
    W1=worlds(loc);SM=np.array([W1[J[k]]@IBM[k] for k in range(len(J))])
    ph=np.hstack([P,np.ones((len(P),1))]);BP=np.zeros((len(P),3));BN=np.zeros((len(P),3))
    for c in range(4):
        M=SM[JO[:,c]];BP+=WE[:,c:c+1]*np.einsum('nij,nj->ni',M,ph)[:,:3];BN+=WE[:,c:c+1]*np.einsum('nij,nj->ni',M[:,:3,:3],NR)
    BN/=np.linalg.norm(BN,axis=1,keepdims=True)
    for k,x in enumerate([r for r in AN if r not in anims]):AN.pop(x)
    return dict(P=P,NR=NR,JO=JO,WE=WE,IDX=IDX,LAB=LAB,nodes=nodes,joints=joints,IBM=IBM,anims=AN,BP=BP,BN=BN)
if __name__=='__main__':
    r=convert('Wizard.glb',['Idle','Spell1'],'Spell1',0.45)
    print(len(r['P']),len(r['IDX'])//3,r['P'].min(0),r['P'].max(0),r['BP'].min(0),r['BP'].max(0))
    from collections import Counter;print(Counter(r['LAB']))
    print([ (n['n'],n['p']) for n in r['nodes']][:6]);print({k:len(v) for k,v in r['anims'].items()})
