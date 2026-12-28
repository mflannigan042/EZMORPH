"""Our own wood: planks whose grain is the contour lines of a random height map. No photo is read."""
import numpy as np, sys
from scipy.ndimage import gaussian_filter as blur, map_coordinates
from PIL import Image, ImageDraw
from draw import field, ss
def plank(w,h,seed,knots=1.2,scale=1.,cath=1.,lines=1.):
    """One board, w x h, grain along x. Returns tone (0 dark .. 1 light) and knot darkness."""
    r=np.random.default_rng(seed);y,x=np.mgrid[0:h,0:w].astype(float);u=scale
    slope=r.uniform(-.02,.02);H=(y+slope*x)/(9.5*u)+1.5*field(h,w,1,seed+1,(26*u,300*u))+.45*field(h,w,1,seed+2,(9*u,150*u))+.10*field(h,w,1,seed+3,(2.2*u,40*u))
    for _ in range(r.poisson(1.1*cath*w/(900*u))+(cath>1)):   # cathedral arches: long low hills in the map
        cx,cy=r.uniform(0,w),h*r.uniform(.2,.8);sx,sy=r.uniform(180,420)*u,r.uniform(.16,.30)*h;H+=r.choice([-1,1])*r.uniform(3,6.5)*np.exp(-np.abs((x-cx)/sx)**1.6-((y-cy)/sy)**2)
    K=np.zeros((h,w));C=np.zeros((h,w))
    for _ in range(r.poisson(knots*w/(900*u))):
        cx,cy=r.uniform(.03,.97)*w,h*r.uniform(.18,.82);s=r.uniform(7,17)*u;d=np.sqrt(((x-cx)/1.35)**2+(y-cy)**2)+s*.10*field(h,w,1,seed+int(cx),(6*u,6*u))
        H+=r.choice([-1,1])*r.uniform(4,7)*np.exp(-(((x-cx)/(s*4.6))**2+((y-cy)/(s*1.9))**2)**.72);K=np.maximum(K,1-ss(s*.55,s*1.05,d));C=np.maximum(C,np.exp(-(d/(s*2.3))**2)*.55)
        crack=np.exp(-((y-cy-(x-cx)*r.uniform(-.1,.1))/(1.1*u))**2)*np.exp(-np.abs(x-cx)/(s*1.1));K=np.maximum(K,crack*.8)
    ph=H-np.floor(H);ring=ph**2.6*(1-ss(.93,1,ph))           # soft rise, sharp dark edge: late wood
    fine=.5*field(h,w,1,seed+7,(.8,34*u))+.5*field(h,w,1,seed+8,(1.6*u,90*u));pore=np.clip(field(h,w,1,seed+9,(.7,16*u))-1.5,0,1.5)
    t=.70-.34*lines*ring*(1+.25*field(h,w,1,seed+4,(30*u,120*u)))+.050*fine+.055*field(h,w,1,seed+5,(40*u,260*u))-.13*pore-.42*C
    return np.clip(t,0,1),K
def dye(t,K,ramp,knot):
    R=np.array(ramp,float)/255;p=np.clip(t,0,1)*(len(R)-1);i=np.minimum(p.astype(int),len(R)-2);f=(p-i)[...,None];c=R[i]*(1-f)+R[i+1]*f
    return c*(1-K[...,None])+np.array(knot,float)/255*K[...,None]*(.7+.5*t[...,None])
def edge(h,w,l=3.,left=True,right=True,u=1.):
    y,x=np.mgrid[0:h,0:w].astype(float);n=.8*u*field(h,w,1,77,(3,40));d=np.minimum(y,h-1-y)+n
    if left:d=np.minimum(d,x)
    if right:d=np.minimum(d,w-1-x)
    lite=np.exp(-((y-4.2*u)/(1.8*u))**2)*.10;return ss(0,l*u*1.9,d)*(.80+.20*ss(0,13*u,d)),lite
WARM=[(38,18,16),(92,44,28),(150,82,48),(196,118,68),(226,152,94)];GOLD=[(34,18,8),(88,50,22),(146,90,42),(192,130,66),(224,172,100)]
def boards(W,H,rows,ramp,knot,seed,joints=True,**k):
    r=np.random.default_rng(seed);c=np.zeros((H,W,3));ys=np.linspace(0,H,rows+1);ys[1:-1]+=r.uniform(-.07,.07,rows-1)*H/rows;ys=ys.astype(int);last=-1;nails=[]
    for i in range(rows):
        y0,y1=ys[i],ys[i+1];cuts=[0,W]
        if joints:
            while True:
                q=r.uniform(.12,.88)
                if abs(q-last)>.17:break
            last=q;cuts=[0,int(q*W),W]
        for a,b in zip(cuts,cuts[1:]):
            t,K=plank(b-a,y1-y0,seed*131+i*17+a,**k);col=dye(t,K,ramp,knot)*r.uniform(.84,1.10)*np.array([1,r.uniform(.94,1.04),r.uniform(.88,1.08)])*np.clip(.62/max(.3,t.mean()),.9,1.28)
            e,l=edge(y1-y0,b-a,left=a>0,right=b<W,u=W/2000);c[y0:y1,a:b]=(col+l[...,None]*np.array([1,.8,.55]))*e[...,None]
            if joints:
                for X in ([a+W*.011] if a else [])+([b-W*.011] if b<W else [])+([r.uniform(a+(b-a)*.3,a+(b-a)*.7)] if b-a>W*.35 else []):nails+= [(X+r.normal(0,W*.002),y0+(y1-y0)*q2) for q2 in (r.uniform(.2,.3),r.uniform(.7,.8)) if r.random()<.62]
    return c,nails
def dots(c,pts,s):
    H,W=c.shape[:2]
    for x,y in pts:
        x0,x1,y0,y1=max(0,int(x-s*4)),min(W,int(x+s*4)),max(0,int(y-s*4)),min(H,int(y+s*4));yy,xx=np.mgrid[y0:y1,x0:x1];d=np.hypot(xx-x,yy-y);c[y0:y1,x0:x1]*=(1-.80*(1-ss(s*.6,s*1.15,d))-.22*np.exp(-(d/(s*2.2))**2))[...,None]
        c[y0:y1,x0:x1]+=(.12*np.exp(-((xx-x+s*.35)**2+(yy-y+s*.35)**2)/(s*.35)**2))[...,None]
def boot(W,H,x,y,L,ang,seed,a):
    """A worn sole print: rows of lugs in a sole shape, broken up by noise."""
    S=2;im=Image.new('L',(int(L*1.3)*S,int(L*1.3)*S),0);d=ImageDraw.Draw(im);r=np.random.default_rng(seed);m=im.width/2;l=L*S
    for i in range(15):
        v=i/14;k=.5*np.interp(v,[0,.12,.3,.45,.62,.8,1],[.20,.31,.35,.25,.19,.28,.18])*l
        if .47<v<.60:continue
        for j in range(-2,3):
            q=k*j/2.3;px,py=m+q,m+(v-.5)*l*.94+abs(j)*l*.012;s=l*.030
            if abs(q)>k:continue
            sh=[(px-s*1.25,py),(px,py-s*.85),(px+s*1.25,py),(px,py+s*.85)] if (i+j)%2 else [(px-s,py-s*.55),(px+s,py-s*.55),(px+s*.7,py+s*.6),(px-s*.7,py+s*.6)]
            if r.random()<.93:d.polygon(sh,fill=int(r.uniform(150,255)))
    im=im.rotate(ang,Image.BICUBIC).resize((im.width//S,im.height//S),Image.LANCZOS);M=np.zeros((H,W));A=np.asarray(im)/255.;x0,y0=int(x-A.shape[1]/2),int(y-A.shape[0]/2)
    yy=slice(max(0,y0),min(H,y0+A.shape[0]));xx=slice(max(0,x0),min(W,x0+A.shape[1]));M[yy,xx]=A[yy.start-y0:yy.stop-y0,xx.start-x0:xx.stop-x0];return M*a
def grade(c,seed,con=.30):
    H,W=c.shape[:2];c=np.clip(c,0,1);c=c+(c*c*(3-2*c)-c)*con;c+=np.random.default_rng(seed).normal(0,.012,(H,W,1));return Image.fromarray((np.clip(c,0,1)*255+.5).astype('uint8'))
def rustic(W=2000,H=2000):
    c,n=boards(W,H,13,WARM,(34,14,14),5,knots=.9,scale=1.15,cath=.8,lines=.85);dots(c,n,6.5);y,x=np.mgrid[0:H,0:W].astype(float)
    wear=np.clip(.80+.34*field(H,W,1,41,(7,30))+.35*field(H,W,40,42),0,1);P=sum(boot(W,H,*p) for p in [(640,1330,400,97,1,1.15),(1130,1340,410,-82,2,1.25),(1400,1290,380,-70,3,.6),(400,1720,370,82,4,.85),(800,1750,370,-86,6,.75)])
    g=np.clip(.35*field(H,W,1,44,(5,46))+.30*field(H,W,60,45),0,1)*.45;P=blur(P,3.2);P=ss(.16,.80,P*(1+.30*field(H,W,3,48)+.35*field(H,W,1,49,(1.5,16))))*np.clip(P*1.5,0,1.1);D=np.clip(P*wear*.66+blur(P,16)*.20+g*.55,0,.80);c=c*(1-D)[...,None]+np.array([.12,.05,.05])*(D*.5)[...,None]
    v=np.exp(-(((x/W-.52)/.50)**2*.95+((y/H-.44)/.60)**2*.75));c=c*(.30+.88*v)[...,None]+np.array([.040,.022,.052])*(1-v)[...,None];return grade(c,1)
def strip(kind,L,B,seed):
    """One side of a frame: a single long board."""
    ramp,kn,kw=(WARM,(34,14,14),dict(knots=1.4,scale=B/150,cath=.9,lines=.9)) if kind=='rustic' else (GOLD,(26,12,6),dict(knots=1.8,scale=B/105,cath=2.4))
    t,K=plank(L,B,seed,**kw);return dye(t,K,ramp,kn)
def board(kind,L=3072,B=256):
    """The long board a border is laid from. Its top edge is the outside of the frame and its bottom edge the photo's side."""
    c=strip(kind,L,B,31 if kind=='rustic' else 57);q=(np.arange(B)+.5)[:,None]/B
    if kind=='rustic':d=np.minimum(q,1-q);sh=ss(0,.035,d)*(.82+.18*ss(0,.13,d));lite=0
    else:
        sh=.80+.32*np.sin(np.pi*q**.8)-.42*np.exp(-((q-.80)/.022)**2)-.35*np.exp(-((q-.10)/.02)**2)-.30*(q>.965)
        lite=((np.exp(-((q-.83)/.018)**2)*.16+np.exp(-((q-.135)/.018)**2)*.12)*np.ones((1,L)))[...,None]*np.array([1,.8,.5])
    return grade(c*(sh*np.ones((1,L)))[...,None]+lite,4,.26)
if __name__=='__main__':
    # python wood.py  -> planks.png (background) and the two boards
    rustic().save('planks.png');board('rustic').save('board-rustic.png');board('cabin').save('board-cabin.png')
