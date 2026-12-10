import os
from glbconv import *
r=convert(os.path.join(os.path.dirname(os.path.abspath(__file__)),'Wizard.glb'),['Idle','Spell1'],'Spell1',0.42)
P=r['P'];L=r['LAB'];n=len(P)
reg=np.zeros(n,np.uint8)
for i,(l,p) in enumerate(zip(L,P)):
    x,y,z=p
    if l in('Head','Neck'):reg[i]=3 if y>2.72 else 0
    elif l.startswith(('Fist','Thumb')):reg[i]=0
    elif l.startswith('Foot'):reg[i]=6
    elif l.startswith('LowerLeg'):reg[i]=2
    elif l=='Face':reg[i]=4 if z>0.0 and y<2.7 else 3
    elif l=='Pouch':reg[i]=9
    elif l.startswith('ShoulderPad'):reg[i]=5
    elif l=='Wizard_Staff':reg[i]=8 if z>0.5 else 7
    else:reg[i]=1
# normalize: scale so height=1, feet at 0
H=P[:,1].max();s=1.0/H
def q16(a,m):return np.clip(np.round(a/m*32767),-32767,32767).astype('<i2')
M=3.2
out={'h':float(H),'s':s,'nodes':r['nodes'],'joints':r['joints'],'ibm':r['IBM'].transpose(0,2,1).reshape(-1).round(5).tolist(),
 'pos':base64.b64encode(q16(r['P'],M).tobytes()).decode(),'nrm':base64.b64encode(np.round(r['NR']*127).astype('i1').tobytes()).decode(),
 'ji':base64.b64encode(r['JO'].astype('u1').tobytes()).decode(),'jw':base64.b64encode(np.round(r['WE']*255).astype('u1').tobytes()).decode(),
 'idx':base64.b64encode(r['IDX'].astype('<u2').tobytes()).decode(),'reg':base64.b64encode(reg.tobytes()).decode(),
 'bpos':base64.b64encode(q16(r['BP'],M*1.5).tobytes()).decode(),'bnrm':base64.b64encode(np.round(r['BN']*127).astype('i1').tobytes()).decode(),'bq':M*1.5,'q':M,
 'anims':r['anims']}
js='/* Quaternius RPG Character Pack · Wizard (CC0 1.0, quaternius.com) — 程序转换：tools/cc0_char.py */\nwindow.CC0_CHAR='+json.dumps(out,separators=(',',':'))+';\n'
import os;D=os.path.dirname(os.path.abspath(__file__));open(os.path.join(D,'../../web/js/cc0-char.js'),'w').write(js+open(os.path.join(D,'rt.js')).read());print(len(js),np.bincount(reg))
