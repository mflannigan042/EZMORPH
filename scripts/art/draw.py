"""Our own drawing of flowers and a worn slate surface. Everything is made from maths and random numbers; no photo is read."""
import numpy as np, sys, time
from scipy.ndimage import gaussian_filter as blur, map_coordinates
from PIL import Image, ImageDraw
rng=np.random.default_rng(11)
def field(h,w,s,seed,ax=None):
    r=np.random.default_rng(seed);sg=ax or (s,s);k=max(1,int(min(sg)/3));n=r.standard_normal((h//k+3,w//k+3));n=blur(n,[a/k for a in sg],mode='wrap');n/=n.std()+1e-9
    if k==1:return n[:h,:w]
    y,x=np.mgrid[0:h,0:w]/k;return map_coordinates(n,[y,x],order=1)
NT=field(512,512,9,5);NS=field(512,512,1,6,(26,1.3));NF=field(512,512,1,8,(9,.8))
def tex(t,a,b):return map_coordinates(t,[a%511,b%511],order=1)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
L3=np.array([-.42,-.50,.76]);L3/=np.linalg.norm(L3)
class Art:
    def __init__(s,w,h):s.w,s.h=w,h;s.c=np.zeros((h,w,3));s.a=np.zeros((h,w))
    def box(s,cx,cy,R):
        x0,x1=max(0,int(cx-R)),min(s.w,int(cx+R)+1);y0,y1=max(0,int(cy-R)),min(s.h,int(cy+R)+1)
        return None if x1<=x0 or y1<=y0 else (slice(y0,y1),slice(x0,x1))
    def put(s,b,al,rgb,shade=.55,soft=5,off=(3,5)):
        if shade:
            sh=blur(al,soft);sh=np.roll(sh,(off[1],off[0]),(0,1));s.c[b]*=1-np.clip(sh*shade,0,1)[...,None]
        A=s.a[b];o=al+A*(1-al);s.c[b]=np.where(o[...,None]>1e-4,(rgb*al[...,None]+s.c[b]*(A*(1-al))[...,None])/np.maximum(o,1e-4)[...,None],s.c[b]);s.a[b]=o
    def petal(s,cx,cy,ang,L,W,cols,cup=.5,fold=.5,ruff=.06,curl=.6,rim=.25,dark=1.,shade=.6,soft=None,notch=0.,open_=.55,crk=1.):
        R=np.hypot(L*1.15,W*.62)+4;b=s.box(cx,cy,R)
        if b is None:return
        yy,xx=np.mgrid[b];X=xx-cx;Y=yy-cy;c,n=np.cos(ang),np.sin(ang);v=(X*c+Y*n)/L;x=(-X*n+Y*c)
        q=rng.uniform(0,400,4);x=x+W*.075*tex(NT,v*24+q[0],x/W*16+q[1])
        u=x/(W/2);tip=1+ruff*(tex(NT,np.full_like(u,q[2]),u*26+q[3])+.22*tex(NT,np.full_like(u,q[1]),u*70+q[0]))-notch*np.exp(-(u/.16)**2)
        vv=v/tip;w=np.clip(vv,1e-4,1)**open_*np.sqrt(np.clip(1-np.clip(vv,0,1)**5,0,1))*1.02
        d=np.minimum((w-np.abs(u))*W/2,(1-vv)*L*1.2);d=np.where(vv<0,-9,d);al=ss(-.7,.8,d)
        k=rng.uniform(2.2,4.2);ph=rng.uniform(0,6.3)
        z=W*(cup*.34*u*u*(.4+vv)+fold*.05*np.sin(u*k+ph+vv*2)*vv+fold*.035*tex(NT,vv*26+q[1],u*20+q[2])+.011*crk*tex(NT,vv*60+q[3],u*60+q[0])+.0022*crk*tex(NS,vv*60+q[2],u*34+q[1])-curl*.55*np.clip(vv-.72,0,1)**2*1.6+ .10*np.sin(np.clip(vv,0,1)*2.4))
        gy,gx=np.gradient(z);nz=1/np.sqrt(gx*gx+gy*gy+1);lit=np.clip((-gx*L3[0]-gy*L3[1]+L3[2])*nz,0,1.2)
        B,M,T=[np.array(t,float)/255 for t in cols];t=np.clip(vv,0,1)[...,None]
        rgb=np.where(t<.5,B+(M-B)*(t/.5),M+(T-M)*((t-.5)/.5))
        vein=.055*tex(NS,vv*70+q[0],u*46+q[3])*(.4+.6*np.clip(vv,0,1))+.02*tex(NF,vv*150+q[1],u*120+q[2])
        f=(.40+.84*lit**1.25)*(1+vein*.7)*dark*(.50+.50*ss(0,.55,vv))
        rgb=rgb*f[...,None];e=np.exp(-np.maximum(d,0)/(.018*L+1.1))*ss(.3,.9,vv)*rim*np.clip(lit*1.3-.2,0,1);rgb=rgb+(T*1.12+.05-rgb)*np.clip(e,0,1)[...,None]
        s.put(b,al,np.clip(rgb,0,1),shade,soft or max(3,L*.07),(L*.03+1,L*.045+1))
    def leaf(s,cx,cy,ang,L,W,col,bend=.2,dark=1.,side=1,shade=.5):
        b=s.box(cx+np.cos(ang)*L*.5,cy+np.sin(ang)*L*.5,L*.75+6)
        if b is None:return
        yy,xx=np.mgrid[b];X=xx-cx;Y=yy-cy;c,n=np.cos(ang),np.sin(ang);v=(X*c+Y*n)/L;x=-X*n+Y*c
        x=x-bend*L*(v*(1-v))*1.0;q=rng.uniform(0,400,3);u=x/(W/2);vc=np.clip(v,0,1)
        w=np.sin(np.pi*vc**rng.uniform(.80,1.0))**rng.uniform(.85,1.05)*(1+.03*tex(NT,vc*30+q[0],np.sign(u)*9+q[1]))
        d=np.where((v<0)|(v>1),-9,(w-np.abs(u))*W/2);al=ss(-.6,.8,d)
        C=np.array(col,float)/255;half=np.where(u*side>0,1.10,.80);round_=1-.32*np.abs(u)/(w+.05)*(u*side<0)
        sv=np.sin((vc*8-np.abs(u)*1.5)*np.pi*2)*ss(16,40,W);f=half*round_*(1+.028*sv*(np.abs(u)<w*.9)+.075*tex(NT,vc*50+q[1],u*18+q[2])+.02*tex(NT,vc*170+q[0],u*70))*dark*(.80+.26*vc)
        rgb=C*f[...,None];r=np.exp(-(x/(W*.030+.55))**2)*(1-vc*.75);rgb=rgb+(np.array([.72,.74,.60])*min(1.1,dark+.15)-rgb)*(r*.62)[...,None]
        sheen=np.exp(-((u*side-.42)/.24)**2)*np.sin(np.pi*vc)*.10*dark;rgb=rgb+sheen[...,None]*np.array([.9,1.,.95])
        e=np.exp(-np.maximum(d,0)/1.3)*.16*dark;rgb=rgb+e[...,None]*np.array([.8,.85,.7]);s.put(b,al,np.clip(rgb,0,1),shade,4,(3,5))
    def stem(s,P,w0,w1,c0,c1,dark=1.):
        P=np.array(P);x0,y0=np.maximum(0,P.min(0).astype(int)-12);x1,y1=P.max(0).astype(int)+12;x1=min(s.w,x1);y1=min(s.h,y1)
        if x1<=x0 or y1<=y0:return
        b=(slice(y0,y1),slice(x0,x1));yy,xx=np.mgrid[b];best=np.full(yy.shape,1e9);T=np.zeros(yy.shape);S=np.zeros(yy.shape)
        for i in range(len(P)-1):
            a,q=P[i],P[i+1];dv=q-a;l=dv@dv+1e-6;t=np.clip(((xx-a[0])*dv[0]+(yy-a[1])*dv[1])/l,0,1);dx=xx-a[0]-t*dv[0];dy=yy-a[1]-t*dv[1];D=np.hypot(dx,dy);m=D<best;best=np.where(m,D,best);T=np.where(m,(i+t)/(len(P)-1),T);S=np.where(m,(-dx*.5-dy*.8),S)
        w=w0+(w1-w0)*T;al=ss(-.6,.7,w-best);C=np.array(c0,float)/255*(1-T[...,None])+np.array(c1,float)/255*T[...,None]
        rgb=C*((.78+.42*np.clip(S/np.maximum(w,.6),-1,1))*(1+.10*tex(NT,T*300,best*3))*dark)[...,None];s.put(b,al,np.clip(rgb,0,1),.4,3,(2,4))
def curve(p0,p1,p2,n=26):t=np.linspace(0,1,n)[:,None];return (1-t)**2*np.array(p0,float)+2*t*(1-t)*np.array(p1,float)+t*t*np.array(p2,float)
SAGE=(150,158,134);MID=(103,113,88);DEEP=(58,68,52);DARK=(36,43,34)
def branch(A,p0,p1,p2,n,L,W,cols,dark=1.,w0=3.4,wood=(112,82,56),green=(120,126,92),spread=.78,start=.16,bare=0):
    P=curve(p0,p1,p2);A.stem(P,w0,1.1,wood,green,dark);jobs=[]
    for i in range(n):
        t=start+(1-start)*(i+.3)/n;j=min(len(P)-2,int(t*(len(P)-1)));f=t*(len(P)-1)-j;p=P[j]*(1-f)+P[j+1]*f;a=np.arctan2(*(P[j+1]-P[j])[::-1])
        for sd in (-1,1):
            if rng.random()<bare+.13:continue
            k=(1-.42*t)*rng.uniform(.82,1.16)*(.78+.5*np.sin(np.pi*min(1,t+.12)));jobs.append((p,a+sd*spread*rng.uniform(.45,1.45)*(1-.3*t)+rng.normal(0,.10),L*k*rng.uniform(.85,1.12),W*k*rng.uniform(.66,1.12),sd))
    for p,a,l,w,sd in jobs:
        c=np.array(cols[rng.integers(len(cols))],float)*rng.uniform(.88,1.12);A.leaf(p[0],p[1],a,l,w,c,rng.uniform(-.42,.42),dark*rng.uniform(.70,1.14),1 if rng.random()<.6 else -1)
    e=P[-1];A.leaf(e[0],e[1],np.arctan2(*(P[-1]-P[-3])[::-1]),L*.72,W*.62,cols[0],0,dark)
def red(A,x,y,R):
    O=[(150,12,30),(214,24,52),(240,62,84)];I=[(120,8,12),(210,32,32),(246,84,70)]
    for k in range(8):a=k/8*6.283+rng.uniform(-.16,.16)+.3;A.petal(x,y,a,R*rng.uniform(.95,1.10),R*rng.uniform(.98,1.2),O,.5,.9,.055,.9,.34,.94,.55,notch=rng.uniform(0,.07))
    for k in range(8):a=k/8*6.283+rng.uniform(-.2,.2)+.1;A.petal(x,y,a,R*rng.uniform(.76,.90),R*rng.uniform(.80,1.02),I,.8,1.2,.06,1.2,.45,.98,.8,notch=rng.uniform(0,.09))
    for k in range(7):a=k/7*6.283+rng.uniform(-.3,.3);o=R*.05;A.petal(x+np.cos(a)*o,y+np.sin(a)*o,a,R*rng.uniform(.54,.70),R*rng.uniform(.62,.86),I,1.2,1.9,.07,1.5,.65,.98,.95,notch=rng.uniform(0,.12))
    for k in range(11):a=k/11*6.283*2+rng.uniform(-.4,.4);o=R*rng.uniform(.02,.16);A.petal(x+np.cos(a)*o,y+np.sin(a)*o,a+rng.uniform(-.7,.7),R*(.46-.022*k)*rng.uniform(.9,1.1),R*(.44-.018*k)*rng.uniform(.85,1.1),[(92,4,8),(188,18,20),(240,74,56)],1.7,1.7,.08,1.6,.75,.9,1.25)
def wine(A,x,y,R):
    N=9
    for r in range(N):
        f=1-r/N*.86;m=max(5,int(9-r*.45))
        for k in range(m):
            a=k/m*6.283+r*1.13+rng.uniform(-.13,.13);q=.55+.55*(r/N)
            A.petal(x+R*.03*r/N,y+R*.02*r/N,a,R*f*rng.uniform(.95,1.05),R*f*rng.uniform(.80,1.02),[(30,2,6),(int(62+52*q),4,10),(int(104+78*q),int(8+14*q),int(16+12*q))],1.0,.7,.045,1.7,.62,.80+.16*(r/N),1.0,soft=R*.045)
    for k in range(9):a=rng.uniform(0,6.28);o=R*rng.uniform(.02,.15);A.petal(x+np.cos(a)*o,y+np.sin(a)*o,a+rng.uniform(-1,1),R*rng.uniform(.14,.25),R*rng.uniform(.13,.22),[(18,0,4),(112,6,18),(186,26,40)],1.6,1.4,.08,1.6,.75,.82,1.4,soft=3)
def pink(A,x,y,R):
    O=[(186,86,108),(232,146,160),(250,200,204)];I=[(142,34,62),(214,110,134),(248,184,192)]
    for a,l,w in [(-1.0,1.02,1.12),(.05,1.08,1.05),(.98,1.10,1.02),(2.02,1.06,1.06),(3.05,1.0,1.05),(4.15,1.04,1.06)]:A.petal(x,y,a,R*l,R*w,O,.55,1.2,.06,1.0,.35,1.0,.5,notch=rng.uniform(.06,.14))
    for k in range(5):a=k/5*6.283+.5+rng.uniform(-.2,.2);A.petal(x,y,a,R*rng.uniform(.74,.86),R*rng.uniform(.72,.9),O,.8,1.5,.08,1.2,.45,1.0,.7,notch=rng.uniform(.03,.12))
    for k in range(9):a=k/9*6.283+rng.uniform(-.3,.3);o=R*.07;A.petal(x-R*.05+np.cos(a)*o,y+np.sin(a)*o,a,R*rng.uniform(.42,.60),R*rng.uniform(.36,.54),I,1.4,1.8,.10,1.4,.6,.98,.95)
    for k in range(9):a=rng.uniform(1.6,5.6);o=R*rng.uniform(.06,.2);A.petal(x-R*.06+np.cos(a)*o,y+np.sin(a)*o,a+rng.uniform(-.8,.8),R*rng.uniform(.2,.34),R*rng.uniform(.18,.3),[(120,16,44),(204,84,112),(246,170,182)],1.7,1.8,.1,1.5,.7,.95,1.1)
    for k in range(26):
        a=rng.uniform(0,6.283);r=R*.15*np.sqrt(rng.random());px,py=x+R*.05+np.cos(a)*r,y+R*.05+np.sin(a)*r;A.petal(px,py,a,R*.055,R*.045,[(120,84,30),(196,158,72),(240,214,130)],.4,0,.02,0,.2,1,.7,soft=2)
def flowers(w=760,h=2600):
    A=Art(w,h);B=[SAGE,MID,MID,DEEP];D=[DEEP,DARK,MID];S=[SAGE,SAGE,MID]
    # deep layer, in shade
    for a in [((-20,470),(90,330),(150,130),8,96,34),((-20,860),(120,800),(120,560),8,92,34),((-20,1330),(130,1220),(330,1130),9,98,36),((-20,1880),(60,1690),(120,1480),9,96,36),((-20,2050),(200,1990),(420,1900),10,100,36),((-20,2380),(140,2250),(330,2330),9,92,34),((-20,1580),(130,1500),(300,1610),8,88,33),((-20,650),(70,560),(90,420),7,88,32),((-20,1120),(90,1040),(250,1010),8,90,33),((-20,1500),(100,1420),(180,1280),7,92,34),((-20,1760),(110,1720),(280,1800),8,92,34),((-20,2180),(120,2120),(330,2150),9,94,34),((-20,2300),(60,2140),(50,1990),7,90,34)]:branch(A,*a,D,.62)
    # main branches
    branch(A,(-20,740),(150,600),(470,190),13,118,38,B,.86,4.2);branch(A,(150,590),(260,590),(500,640),8,92,30,S,.98,2.6)
    branch(A,(250,380),(360,330),(560,300),7,86,28,[SAGE,MID],.92,2.4)
    branch(A,(-20,1330),(180,1010),(560,860),13,112,38,B,1.0,4.6,wood=(134,92,58));branch(A,(330,890),(440,800),(590,730),7,92,34,[MID,DEEP],.92,2.6)
    branch(A,(90,1180),(200,1060),(420,1090),7,124,42,S,1.12,2.8);branch(A,(-20,1010),(50,880),(120,740),7,96,34,B,.80,2.6)
    branch(A,(300,1960),(290,1690),(430,1440),11,104,36,S,1.12,3.);branch(A,(300,1760),(430,1740),(620,1650),7,124,42,[SAGE,DEEP,MID],1.0,2.8)
    branch(A,(-10,2260),(150,1950),(250,1760),8,92,33,B,.84,4.4,wood=(140,100,68));branch(A,(250,2170),(430,2130),(640,2000),11,108,36,[MID,DEEP,SAGE],.94,3.)
    branch(A,(-20,2520),(200,2300),(470,2190),11,110,38,D,.86,4.6,wood=(128,84,52));branch(A,(300,2260),(400,2300),(470,2480),6,112,42,[DEEP,MID],.86,2.6)
    branch(A,(120,2400),(240,2400),(360,2540),7,84,34,[DEEP,DARK,SAGE],.74,2.4)
    # leaves that come out from under each flower
    for fx,fy,R,ls in [(300,790,118,[(-.35,96,SAGE),(.15,88,MID),(.75,100,DEEP),(2.3,96,MID),(2.9,92,DEEP),(-2.7,90,MID)]),(352,1300,186,[(-.55,120,DEEP),(-.15,112,MID),(.42,124,DEEP),(1.2,122,SAGE),(1.65,126,SAGE),(2.1,116,MID),(2.8,120,DEEP),(-2.5,110,DEEP)]),(330,2010,150,[(-.85,104,DEEP),(-.3,100,MID),(.3,112,SAGE),(.8,108,MID),(1.5,104,DEEP),(2.2,110,MID),(2.8,100,SAGE),(-2.2,96,DEEP)])]:
        for a,l,c in ls:
            for q in (0,.24):a2=a+q+rng.normal(0,.08);A.leaf(fx+np.cos(a2)*R*.72,fy+np.sin(a2)*R*.72,a2+rng.normal(0,.3),l*rng.uniform(.85,1.1),l*.36*rng.uniform(.8,1.1),c,rng.uniform(-.3,.3),rng.uniform(.72,1.02))
    wine(A,300,790,118);red(A,352,1300,186);pink(A,330,2010,150)
    # one shared light: dimmer at both ends, as if lit from the middle right
    w,h=A.w,A.h;y=np.linspace(0,1,h)[:,None];x=np.linspace(0,1,w)[None];g=(.62+.42*np.sin(np.pi*np.clip(y*1.02,0,1))**.8)*(.80+.24*np.clip(x*1.6,0,1))
    c=np.clip(A.c*g[...,None],0,1);c=np.dstack([blur(c[...,i],.55) for i in range(3)]);gr=(c@[.3,.59,.11])[...,None];c=gr+(c-gr)*.93;c=c+.012*(1-c);c=np.clip(c+rng.normal(0,.010,(h,w,1)),0,1)
    return Image.fromarray((np.dstack([c,A.a])*255+.5).astype('uint8'),'RGBA')
def slate(w=1600,h=2400):
    y,x=np.mgrid[0:h,0:w].astype(float);y/=h;x/=w
    base=np.array([.430,.482,.540]);k=np.exp(-(((y-.52)/.30)**2)*.9)*(.80+.26*np.exp(-((x-.55)/.42)**2))
    k=k*(1+.055*field(h,w,170,1)+.018*field(h,w,60,2));k=.125+.88*k
    warm=np.clip(1-k*1.6+.10*field(h,w,140,3),0,1)[...,None];c=base*k[...,None]*(1-warm*.55)+np.array([.165,.160,.128])*warm*.70*(0.6+k[...,None])
    m=.014*field(h,w,1,4,(90,2.2))+.028*field(h,w,1.1,6)+.030*field(h,w,5,61)+.013*field(h,w,16,7)+.020*field(h,w,1,62,(60,22));c*=(1+m*1.15)[...,None]
    r=np.random.default_rng(21)
    for bx,by,s,a in [(.56,.47,.034,.17),(.66,.525,.036,.20),(.52,.62,.044,.19),(.70,.715,.040,.13),(.60,.41,.03,.08)]:
        d=np.hypot((x-bx),(y-by)*h/w)*(1+.10*field(h,w,30,int(bx*999)));c+=(np.exp(-(d/s)**2.6)*a)[...,None]*np.array([.80,.95,1.12])*(1+.16*field(h,w,9,9))[...,None]*.62
    stain=np.zeros((h,w))
    for bx,by,sx,sy,a in [(.57,.10,.09,.085,.42),(.60,.245,.10,.045,.95),(.50,.255,.035,.030,.85),(.67,.395,.05,.012,.5),(.55,.555,.09,.022,.42),(.655,.70,.018,.02,.6),(.78,.86,.10,.075,.42),(.33,.225,.03,.02,.45)]:stain+=a*np.exp(-(((x-bx)/sx)**2+((y-by)/sy)**2))
    stain=np.clip(stain*(.72+.22*field(h,w,1,31,(1.6,46))+.34*field(h,w,16,32)),0,1);c=c*(1-stain*.80)[...,None]+np.array([.110,.088,.062])*(stain*.62)[...,None]
    S=2;im=Image.new('L',(w*S,h*S),0);d=ImageDraw.Draw(im);im2=Image.new('L',(w*S,h*S),0);d2=ImageDraw.Draw(im2)
    def line(D,px,py,a,l,v,wd):
        pts=[];bd=r.normal(0,.10)
        for t in np.linspace(0,1,14):pts.append(((px+np.cos(a+bd*t)*l*t)*S,(py+np.sin(a+bd*t)*l*t)*S))
        D.line(pts,fill=int(v),width=wd)
    for _ in range(1150):
        a=r.choice([1.57,1.57,1.2,2.0,.9,.35])+r.normal(0,.22);line(d,r.uniform(-50,w),r.uniform(-100,h),a,r.exponential(150)+20,r.uniform(24,120),r.integers(1,3))
    for _ in range(330):line(d2,r.uniform(0,w),r.uniform(0,h),1.57+r.normal(0,.5),r.exponential(110)+15,r.uniform(18,80),r.integers(1,3))
    for bx,by,n,sx,sy in [(.60,.235,120,.10,.045),(.67,.39,46,.05,.012),(.55,.555,80,.09,.022),(.58,.30,40,.05,.02)]:
        for _ in range(n):line(d,(bx+r.normal(0,sx*.6))*w-60,(by+r.normal(0,sy*.6))*h,r.normal(0,.035),r.exponential(70)+40,r.uniform(50,170),r.integers(1,4))
    for _ in range(300):
        px,py=r.uniform(0,w),r.uniform(0,h)
        if r.random()<.35:px,py=(.33+r.normal(0,.02))*w,(.225+r.normal(0,.014))*h
        q=min(3.2,r.exponential(.9)+.5);d.ellipse([(px-q)*S,(py-q)*S,(px+q)*S,(py+q)*S],fill=int(r.uniform(60,190)))
    dk=np.asarray(im.resize((w,h),Image.LANCZOS))/255.;lt=np.asarray(im2.resize((w,h),Image.LANCZOS))/255.;dk=blur(dk,.6);c=c*(1-dk*.72)[...,None]+(lt*.20)[...,None]*np.array([.85,.95,1.])*(.3+k[...,None])
    c+=r.normal(0,.010,(h,w,1));c=np.clip(c,0,1);return Image.fromarray((c*255+.5).astype('uint8'))
if __name__=='__main__':
    t=time.time()
    if 'f' in sys.argv[1]:flowers().save('flowers.png');print('flowers',round(time.time()-t));
    if 's' in sys.argv[1]:slate().save('slate.png');print('slate',round(time.time()-t))
