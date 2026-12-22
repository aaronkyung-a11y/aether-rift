"""Render original mono Foley for Aether Rift. Optional rebuild with
python tools/bake-contact.py (NumPy, SciPy and ffmpeg with libmp3lame).
The shipped table and MP3 need no Python or ffmpeg on the client.
"""
from pathlib import Path
import json
import subprocess
import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[1] / 'public'
FS = 32000
rng = np.random.default_rng(1849237)
rand = rng.uniform
samples = lambda sec: int(round(sec * FS))


def rms(x):
    return np.sqrt(np.mean(x * x)) + 1e-12


def band(x, lo, hi):
    return signal.sosfilt(signal.butter(2, [lo,hi], fs=FS, btype='bandpass', output='sos'), x)


class Stem:
    def __init__(self, seconds):
        self.x = np.zeros(samples(seconds))

    def add(self, at, x, level):
        n = samples(at)
        end = min(n+len(x), len(self.x))
        if n < end:
            self.x[n:end] += level*x[:end-n]

    def hiss(self, at, level, lo, hi, attack, decay):
        # A short, varying-pressure vent rather than a sustained oscillator.
        t = np.arange(samples(6*decay+attack))/FS
        x = band(rng.standard_normal(len(t)), lo, hi)
        marks = np.arange(-.01,t[-1]+.02,.007)
        fluct = np.interp(t, marks, rand(.52,1.34,len(marks)))
        env = np.minimum(1,t/attack)**.86*np.exp(-np.maximum(t-attack, 0)/decay)
        self.add(at, x/rms(x)*env*fluct, level)

    def slide(self, at, level, start, stop, life, width=.42):
        # A variable aperture in the pressure relief valve. Several wide
        # moving formants in a noisy spray prevent an electronic pitch bend.
        times = np.arange(samples(life))/FS
        p = times/life
        centre = start*(stop/start)**(p**.68)
        noise = rng.standard_normal(len(times))
        texture = np.zeros_like(times)
        for hz in np.geomspace(min(start,stop),max(start,stop),7):
            w = np.exp(-.5*(np.log(hz/centre)/width)**2)
            material = band(noise, hz*.81, hz*1.41)
            texture += w*material/rms(material)
        env = np.minimum(1.,p*9)**.75 * (1-p)**1.08
        self.add(at, texture/rms(texture)*env,level)

    def resonance(self, at, level, fundamentals, decay, ratio=1.):
        # Dispersion and unequal decay times mimic several coupled plates.
        for hz, weight in fundamentals:
            f = hz*ratio*rand(.962,1.041)
            life = decay*rand(.75,1.2)*(150/f)**.24
            t = np.arange(samples(6*life))/FS
            x = np.exp(-t/life)*(1-np.exp(-t*2*f))*np.sin(2*np.pi*f*t+rand(-.34,.34))
            self.add(at, x, weight*level*rng.choice([-1,1]))

    def chips(self, at, amount, level, lo, hi, seconds, width=.002):
        # Non-periodic grain cloud with its tightest cluster at first contact.
        t = rand(0,1,amount)**1.65
        x = band(rng.standard_normal(samples(seconds+.06)),lo,hi)
        env = np.zeros_like(x)
        for u in t:
            start = samples(u*seconds)
            n = samples(rand(.45,2)*width)
            env[start:start+n] += np.hanning(n)*rand(.25,1)*(1-u*.65)
        self.add(at, x/rms(x)*env, level)

    def latch(self, at, level, freq):
        # Catches close in two parts, with different noise sources at the
        # instant of contact and as the teeth seat against their retaining pin.
        self.hiss(at, level*.72, 340*freq, 4900*freq, .00047,.005)
        self.hiss(at+.002, level*.81, 185*freq, 850*freq,.001,.009)
        self.resonance(at, level*.63, [(169,1),(341,.64),(683,.37),(1027,.25),(2221,.16)],.031,freq)
        self.chips(at+.008,7,level*.27,1700,7900,.033,.0015)

    def finish(self, strength, room):
        x = self.x
        # Scattered early wall reflections and a diffuse, damped tail.
        t = np.arange(samples(room*5))/FS
        impulse = band(rng.standard_normal(len(t)),124,2800)*np.exp(-t/room)
        impulse *= np.minimum(t/.033,1)
        impulse[:samples(.012)] = 0
        impulse /= np.linalg.norm(impulse)
        for delay, gain in zip([.019,.033,.049,.073,.107],[.087,-.107,.073,.064,-.049]):
            impulse[samples(delay*rand(.9,1.18))] += gain*3
        tail = signal.fftconvolve(x, impulse)[:len(x)]
        x = band(x+.22*tail,37,11900)
        # Smooth only the hottest peaks. Match 80-ms window energy, then
        # check the decoded export for overs instead of trusting the encoder.
        n = samples(.08)
        energy = np.cumsum(np.r_[0.,x*x])
        level = np.sqrt((energy[n:]-energy[:-n]).max()/n)
        x = np.tanh(x*strength/level)*.92
        n = samples(.022)
        x[-n:] *= np.cos(np.linspace(0,np.pi/2,n))**2
        return x


# Mechanical identities. Lyra has a quick sliding heel lock, Bastion a
# deep two-stage ram, Rhea a pair of light catches and Sol a pressure dump.
PLATE = [(66,.83),(91,1),(127,.61),(184,.40),(277,.25),(527,.12),(1231,.085)]
BODY = [1.04,.78,1.17,.91]


def mechanism(s, at, i, g):
    f = BODY[i]
    if i==0:
        s.slide(at, .71*g, 2600,670,.143,.33)
        s.latch(at+rand(.032,.061),.68*g,f)
    if i==1:
        s.slide(at+.016,.69*g,738,177,.19,.43)
        s.latch(at,.74*g,f)
        s.latch(at+rand(.047,.071),.84*g,.72)
    if i==2:
        s.latch(at,.49*g,f)
        s.latch(at+rand(.013,.022),.36*g,1.48)
        s.slide(at+.021,.58*g,870,2990,.115,.32)
    if i==3:
        s.latch(at,.60*g,.88)
        s.slide(at+.003,.82*g,1720,331,.172,.41)
        s.chips(at+.041,14,.25*g,780,4100,.089)


def plant(s,i,hard):
    f = BODY[i] * rand(.97,1.03)
    depth = 1.47 if hard else 1.
    # First edge of the heel, spread of the sole, then load into the strut.
    s.latch(.001,.59 if hard else .30,f)
    s.hiss(.001,.50 if hard else .38,190*f,1940*f,.0017 if hard else .005,.016*depth)
    s.hiss(.004,1.,53*f,245*f,.0039 if hard else .007,.039*depth)
    s.hiss(.007,.48,137*f,810*f,.004,.03*depth)
    s.resonance(.003, .45, PLATE,.042*depth,f)
    s.chips(.001,16,.44 if hard else .23,1600,7400,.053*depth,.0026)
    roll = rand(.016,.028)/f
    s.hiss(roll,.65,110*f,730*f,.003,.023*depth)
    s.latch(roll+.003,.53 if hard else .31,f*.86)
    mechanism(s,roll+rand(.028,.049)/f,i,1.38 if hard else 1.11)
    if hard:
        s.hiss(.009,1.27,40,133,.018,.123)
        s.hiss(.007,.40,1160,6300,.001,.067)
        s.chips(.027,58,.40,1300,8700,.26,.0037)
        s.hiss(.075,.48,130,800,.031,.098)
        s.resonance(.082,.46,PLATE,.091,f*.84)
        s.latch(rand(.115,.146),.5,f*.82)
        s.hiss(.101,.29,620,3900,.047,.16)
        s.slide(.205,.61,1610,244,.48)
        s.slide(.109,.33,370,1060,.27)
        s.chips(.167,22,.21,435,3100,.35,.005)
        s.latch(.217/f,.46,f*.92)
        s.latch(.324/f,.22,f*.77)
        return s.finish(.38,.17)
    s.hiss(.034,.41,89*f,480*f,.021,.057)
    s.slide(.003,.36,143*f,479*f,.125,.52)
    return s.finish(.28,.062)


def brake(s,i):
    f = BODY[i]
    s.latch(.002,.49,f)
    s.hiss(.006,.79,52,258,.014,.095)
    s.hiss(.003,.51,200,1600,.007,.098)
    s.slide(.02,1.,1710*f,156*f,.334,.24)
    s.slide(.022,.46,3120*f,780*f,.31,.26)
    s.chips(.002,131,.51,340,4050,.21,.004)
    s.chips(.002,92,.32,1940,7210,.265,.0023)
    # Decelerating stick-slip. Each release excites the casing.
    t = .012
    while t < .26:
        s.resonance(t,.42*(1-t*3),PLATE,.027,f)
        t += rand(.009,.018)*(1+8*t)
    mechanism(s,rand(.218,.264),i,1.13)
    s.hiss(.159,.27,700,3450,.026,.064)
    return s.finish(.31,.115)


def clash(s):
    # Thick blade stops abruptly, glances upward, breaks loose, and leaves
    # several very soft partials in the background of the impact.
    steel = [(212,.9),(422,.68),(723,.50),(1260,.45),(2190,.44),(3820,.26),(5333,.17)]
    s.latch(.001,.94,1.43)
    s.hiss(.001,1.1,430,8500,.0006,.012)
    s.hiss(.001,1.05,105,1270,.002,.033)
    s.hiss(.004,1.28,54,209,.004,.071)
    s.resonance(.002,.96,PLATE,.084)
    s.resonance(.002,.73,steel,.121)
    s.resonance(.004,.44,steel,.174,1.31)
    s.chips(.008,69,.54,1400,7100,.151,.003)
    s.hiss(.009,.43,1140,5110,.011,.046)
    s.hiss(.042,.31,202,1950,.033,.098)
    s.hiss(.055,.58,52,152,.036,.093)
    s.latch(.063,.69,.85)
    s.resonance(.082,.28,steel,.37,1.16)
    s.slide(.011,.39,1070,4090,.137,.21)
    s.resonance(.033,.36,[(1771,.68),(2679,.71),(4150,.37)],.54,1.)
    s.chips(.122,21,.24,1450,6760,.37,.004)
    return s.finish(.43,.21)


def surface(s,z):
    # Ordered like public/operations.js. This layer is mixed with the
    # chassis in real time so a unit keeps its timbre between arenas.
    if z in (0,5):
        s.resonance(.001,.91,PLATE,.053,1.63)
        s.chips(.008,24,.5,700,4510,.085)
        s.hiss(.001,.76,280,1590,.001,.018)
        if z==5:
            s.hiss(.006,.58,1400,7200,.011,.054)
            s.chips(.019,47,.65,770,4340,.18,.0046)
    if z in (1,7):
        s.hiss(.001,.38,370,2900,.001,.038)
        s.chips(.001,43,.55,1250,7200,.112,.003)
        for t in [.002,.006,.017,.045,.073]:
            s.resonance(t,.46,[(750,1),(1321,.54),(2100,.45),(3760,.22)],
                        .041 if z==1 else .101,rand(1.08,2.1) if z==1 else rand(.51,.86))
    if z in (2,3,4,6):
        # Basalt, concrete, coarse sand, regolith.
        n,f,q = {2:(39,1.,.004),3:(31,.91,.002),4:(132,1.31,.003),6:(80,.72,.004)}[z]
        s.chips(.001,n,.64,380*f,4870*f,.131,q)
        s.hiss(.003,.63,260*f,1650*f,.003,.026*f)
        s.hiss(.004,.35,1170*f,5230*f,.004,.056)
        if z in (2,3):
            s.chips(.02,15,.33,185,1090,.114,.008)
            s.resonance(.004,.35,PLATE,.045,2.82 if z==3 else 1.75)
    return s.finish(.259,.075)


def bake():
    sections = [
        ('step',4,4,.32,lambda s,i: plant(s,i,False)),
        ('land',4,3,.94,lambda s,i: plant(s,i,True)),
        ('brake',4,3,.53,brake),
        ('parry',1,4,.92,lambda s,i: clash(s)),
        ('surface',8,3,.26,surface)
    ]
    pad = np.zeros(samples(.05))
    out, cues = [pad], {}
    n = len(pad)
    for name, sets, count, seconds, render in sections:
        groups = cues[name] = []
        for i in range(sets):
            group = []
            for _ in range(count):
                x = render(Stem(seconds),i)
                group.append([n/FS,seconds])
                out.extend([x,pad])
                n += len(x)+len(pad)
            groups.append(group)
    path = ROOT/'contact.mp3'
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','f32le',
                    '-ar',str(FS),'-ac','1','-i','-','-codec:a','libmp3lame',
                    '-b:a','112k',str(path)],input=np.concatenate(out).astype('<f4').tobytes(),check=True)
    sheet = '// Generated by tools/bake-contact.py. Times in seconds.\nexport const contactCues={\n'
    for key, groups in cues.items():
        sheet += '  '+key+':'+json.dumps(groups,separators=(',',':'))+',\n'
    (ROOT/'contact-cues.js').write_text(sheet+'};\n')
    decoded = np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(path),
                                                    '-f','f32le','-']),dtype='<f4')
    assert len(decoded)==n
    print(path.name, n/FS,'s',len(path.read_bytes()),'bytes',float(np.max(abs(decoded))),'peak')
    for name,groups in cues.items():
        stats = []
        for group in groups:
            for at,duration in group:
                x = decoded[samples(at):samples(at+duration)]
                latency = np.flatnonzero(abs(x)>.08)[0]/FS*1000
                stats.append([latency, rms(x[:samples(.08)]), rms(x[-samples(.01):]),max(abs(x))])
        a = np.array(stats)
        print(name,'min/max onset (ms), 80ms RMS, tail RMS, peak', a.min(0).round(4),a.max(0).round(4))
        assert a[:,0].max()<6 and a[:,1].min()>.13 and a[:,2].max()<.02 and a[:,3].max()<1


if __name__ == '__main__':
    bake()
