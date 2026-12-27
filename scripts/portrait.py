"""Build the close-range head mesh from local, unmodified MakeHuman CC0 files.
Run with the source mesh, .target and diffuse files in one directory.
See docs/historical-sources.md for their origin and names.
"""
from pathlib import Path
from sys import argv
from subprocess import run
import struct

src = Path(argv[1])
out = Path("public/assets/people")
out.mkdir(parents=True, exist_ok=True)
vertices, uv, body = [], [], []
group = ""
for row in (src / 'base.obj').read_text().splitlines():
    data = row.split()
    if not data:
        continue
    if data[0] == 'v':
        vertices.append(list(map(float, data[1:])))
    if data[0] == 'vt':
        uv.append(tuple(map(float, data[1:])))
    if data[0] == 'g':
        group = data[1]
    if data[0] == 'f' and group == 'body':
        body.append([tuple(int(k)-1 for k in pair.split('/')[:2]) for pair in data[1:]])

def blend(age):
    result = [list(v) for v in vertices]
    targets = [('asian-male-young', 1-age), ('asian-male-old', age),
               ('universal-male-young-maxmuscle-averageweight', .32)]
    for name, weight in targets:
        for line in (src / (name+'.target')).read_text().splitlines():
            if not line.strip() or line.startswith('#'):
                continue
            index, *delta = line.split()
            v = result[int(index)]
            for axis in range(3):
                v[axis] += float(delta[axis])*weight
    return result

first, second = blend(.08), blend(.53)
remap, points, triangles = {}, [], []
for face in body:
    if min(first[i][1] for i, _ in face)<5.56:
        continue
    indices = []
    for i, t in face:
        if (i,t) not in remap:
            remap[i,t] = len(points)
            u,v = uv[t]
            coords = ((u-.75)*4, (v-.25)*2) if u>.75 and .25<=v<.75 else (-1.,-1.)
            points.append(first[i] + [a-b for a,b in zip(second[i],first[i])] + list(coords))
        indices.append(remap[i,t])
    for k in range(2,len(indices)):
        triangles.extend([indices[0],indices[k-1],indices[k]])

with (out / 'portrait.bin').open('wb') as f:
    f.write(struct.pack('<II', len(points),len(triangles)))
    for values in points:
        f.write(struct.pack('<8f', *values))
    f.write(struct.pack('<%dH'%len(triangles),*triangles))
run(['cwebp','-quiet','-q','94','-crop','1536','512','512','1024',str(src/'skin.png'),'-o',str(out/'face.webp')],check=True)
print(len(points),'vertices,', len(triangles)//3, 'triangles')

# Morph displacements stored in 0.01 mm increments. Use the original UV
# seam remap so all levels of detail can fetch the very same head shape.
styles = [
    {'head-square':.76,'chin-width-incr':.62,'chin-bones-incr':.32,'nose-scale-horiz-incr':.4},
    {'head-rectangular':.6,'chin-height-incr':.38,'nose-scale-depth-incr':.58,'mouth-angles-down':.4},
    {'head-round':.55,'head-fat-incr':.47,'cheek-volume-incr':.48,'nose-scale-depth-decr':.55},
    {'head-diamond':.6,'cheek-bones-incr':.66,'cheek-volume-decr':.48,'mouth-scale-horiz-incr':.3},
    {'head-age-incr':.32,'eye-bag-incr':.68,'cheek-volume-decr':.44,'mouth-laugh-lines-in':.8},
    {'chin-width-incr':.48,'head-square':.4,'cheek-bones-incr':.55,'nose-scale-depth-incr':.44,'mouth-scale-horiz-incr':.66},
]
with (out/'profiles.bin').open('wb') as f:
    for style in styles:
        deltas = {}
        for key,weight in style.items():
            for prefix in (['l-','r-'] if key.startswith(('cheek-','eye-')) else ['']):
                text=(src/(prefix+key+'.target')).read_text()
                assert 'CC0' in text[:580]
                for row in text.splitlines():
                    if not row.strip() or row.startswith('#'):
                        continue
                    i,*xyz=row.split()
                    d=deltas.setdefault(int(i),[0,0,0])
                    for k in range(3):
                        d[k]+=float(xyz[k])*weight
        for i,_ in remap:
            v=deltas.get(i,(0,0,0))
            f.write(struct.pack('<3h',*[round(n*10000) for n in v]))
for name in ['young','old']:
    run(['cwebp','-quiet','-q','92','-crop','1536','512','512','1024',
         str(src/(name+'.png')),'-o',str(out/(name+'.webp'))],check=True)

# Expression weights share the same remap as the head variants. The first
# six entries of the GPU atlas remain reserved for static identity.
expressions = [
    {'eye-*-closure': .70},
    {'eye-*-slit': .57, 'eyebrows-*-down': .78, 'nose-*-dilatation': .52},
    {'mouth-open': .62, 'mouth-parling': .45},
    {'mouth-compression': .61, 'eyebrows-*-inner-up': .42},
    {'mouth-corner-puller': .43, 'eyebrows-*-inner-up': .24},
]
with (out/'expressions.bin').open('wb') as f:
    for style in expressions:
        delta = {}
        for key, weight in style.items():
            for side in (['left', 'right'] if '*' in key else ['']):
                text=(src/(key.replace('*',side)+'.target')).read_text()
                assert 'CC0' in text[:580]
                for row in text.splitlines():
                    if not row.strip() or row.startswith('#'):
                        continue
                    i,*xyz=row.split()
                    d=delta.setdefault(int(i),[0,0,0])
                    for k in range(3):
                        d[k]+=float(xyz[k])*weight
        for i,_ in remap:
            v=delta.get(i,(0,0,0))
            f.write(struct.pack('<3h',*[round(n*10000) for n in v]))
