from pathlib import Path
p=Path('src/world/street/car.ts')
s=p.read_text()
point=s.index('} satisfies Record<string, CarSpec>;')
s=s[:point]+'''  sedan: {
    size: [3.995,1.735,1.515,2.45], rear: 1.225, radius: .302, tyre: .181, track: .756,
    stations: [
      [-1.9975,.70,.37,.852],[-1.95,.787,.287,.937],[-1.73,.831,.267,.953],[-1.30,.862,.245,.927],
      [-.92,.866,.225,.918],[.10,.852,.208,.885],[.81,.863,.21,.868],[1.35,.851,.23,.826],
      [1.73,.796,.263,.779],[1.92,.744,.291,.718],[1.9975,.642,.33,.66],
    ],
    belt: [.877,.795,.877,-1.517], roof: [1.428,.647,.179,-.98],
    doors: [.67,-.42,-1.28], hip: [-.347,.555,.087], lamps: [.704,.616,.831],
    plate: '3162', badge: 'Plover',
  },
  van: {
    size: [3.370,1.410,1.640,1.840], rear: 1.089, radius: .256, tyre: .145, track: .61,
    stations: [
      [-1.685,.621,.362,.965],[-1.655,.684,.306,.975],[-1.54,.704,.279,.978],
      [-1.07,.705,.275,.969],[-.44,.704,.27,.964],[.39,.703,.27,.961],
      [1.08,.704,.277,.955],[1.53,.691,.306,.947],[1.642,.651,.326,.937],[1.685,.587,.362,.902],
    ],
    belt: [.943,.671,1.647,-1.638], roof: [1.576,.628,1.235,-1.583],
    doors: [1.421,.62,-.91], hip: [-.317,.65,.775], lamps: [.714,.474,.825],
    plate: '6259', badge: 'Jetty',
  },
  mpv: {
    size: [4.555,1.770,1.755,2.750], rear: 1.398, radius: .324, tyre: .205, track: .773,
    stations: [
      [-2.2775,.738,.405,.963],[-2.208,.822,.331,1.066],[-1.99,.872,.263,1.074],
      [-1.43,.885,.263,1.068],[-.8,.878,.252,1.022],[.35,.875,.249,1.011],
      [1.0,.878,.251,.996],[1.57,.858,.273,.927],[1.97,.814,.293,.865],
      [2.18,.769,.342,.801],[2.2775,.671,.397,.744],
    ],
    belt: [.993,.829,1.075,-2.166], roof: [1.685,.711,.291,-1.872],
    doors: [.854,-.345,-1.38], hip: [-.382,.745,.174], lamps: [.81,.63,1.13],
    plate: '4736', badge: 'Estuary',
  },
  classic: {
    size: [4.325,1.662,1.593,2.464], rear: 1.228, radius: .322, tyre: .164, track: .714,
    stations: [
      [-2.1625,.607,.382,.674],[-2.074,.711,.311,.781],[-1.89,.777,.287,.855],[-1.59,.795,.279,.892],
      [-1.26,.821,.257,.902],[-.72,.828,.234,.891],[.03,.823,.223,.872],[.72,.822,.247,.869],
      [1.17,.831,.267,.884],[1.66,.807,.26,.881],[1.97,.739,.299,.825],[2.1625,.603,.35,.771],
    ],
    belt: [.864,.747,.855,-1.536], roof: [1.473,.593,.376,-.931],
    doors: [.715,-.343,-1.18], hip: [-.333,.596,.118], lamps: [.715,.589,.764],
    plate: '0274', badge: 'Regent',
  },
'''+s[point:]
s=s.replace('model: CarShape | boolean','shape: CarShape')
s=s.replace("  const shape = typeof model === 'boolean' ? 'hatch' : model;\n",'')
s=s.replace('  bumper(1,.345);\n  bumper(-1,.402);\n  const grilleY = .597;','''  const van = shape === 'van', classic = shape === 'classic', mpv = shape === 'mpv';
  const [headY,headX,tailY] = spec.lamps;
  bumper(1,mpv?.427:.345,classic);
  bumper(-1,mpv?.459:.402,classic);
  const grilleY = headY - (van ? .024 : .106);
  const grilleWidth = width * (shape==='sedan' ? .52 : classic ? .43 : .39);
  const grilleHeight = shape==='sedan' ? .19 : classic ? .196 : .136;''')
s=s.replace('width*.39,.154','grilleWidth,grilleHeight').replace('width*.31,.012','grilleWidth*.84,.012').replace('grilleY+.057','grilleY+grilleHeight*.38').replace('width*.33,.007','grilleWidth*.83,.007')
s=s.replace('width*.57,.086','width*(classic?.39:.57),.086').replace('[0,.452,nose+.017]','[0,mpv?.523:.452,nose+.017]')
s=s.replace('  add("wallWhite", box(.036,.036,.012,[0,grilleY+.022,nose+.045]),1.4);','''  add("wallWhite", bevelBox(.045,.034,.009,[0,grilleY+.025,nose+.044],.009),1.4);
  if (!far) badge(add, spec.badge, grilleY-.013, nose+.05, 1, .055);''')
s=s.replace('numberPlate(add,.526,nose','numberPlate(add,mpv?.592:.526,nose').replace('numberPlate(add,.645,tail','numberPlate(add,van?.71:mpv?.787:.645,tail')
s=s.replace('const mirrorZ = front-.28;', 'const mirrorZ = front-(van?.42:.28);')
a=s.index('    const head = [')
b=s.index('    if (far) continue;',a)
s=s[:a]+'''    if (classic) {
      const [cx,cy,cz]=fitLamp(shell,[[[s*headX,headY,nose]]],1)[0][0];
      const round=(rows: [number,number][])=>lathe(rows,far?9:16).rotateX(Math.PI/2).translate(cx,cy,cz);
      add("rubber",round([[0,0],[.104,0],[.104,.026],[.077,.033]]),.55);
      add("wallGrey",round([[.104,.023],[.097,.04],[.079,.04]]),1.75);
      add("wallWhite",round([[.079,.038],[.068,.051],[0,.054]]),1.43);
    } else {
      const spread = van ? [.108,.108] : [.148,.198];
      const head = [
        [[s*(headX-spread[0]),headY-.069,0],[s*headX,headY-.081,0],[s*(headX+spread[1]),headY+(van?-.067:.012),0]],
        [[s*(headX-spread[0]),headY+.044,0],[s*headX,headY+.059,0],[s*(headX+spread[1]),headY+(van?.054:.12),0]],
      ] satisfies Point3[][];
      lamp(add,fitLamp(shell,head,1),s>0,false,far?undefined:glaze);
      if (!far && (shape==='sedan'||mpv)) {
        const [[fog]]=fitLamp(shell,[[[s*w*.72,headY-.235,0]]],1);
        add("rubber",bevelBox(.184,.108,.035,fog,.02),.59);
        add("wallWhite",box(.052,.038,.02,[fog[0],fog[1],fog[2]+.021]),1.14);
      }
    }
    const lampHeight = van ? .085 : shape==='sedan' ? .068 : classic ? .10 : .105;
    const inner=w*(shape==='sedan'?.56:.65), outer=w*.91;
    const rear = [
      [[s*inner,Math.min(tailY,.94)-lampHeight,0],[s*outer,Math.min(tailY,.95)-lampHeight*.83,0]],
      [[s*inner,Math.min(tailY,.96)+lampHeight*.5,0],[s*outer,Math.min(tailY,.98)+lampHeight*.7,0]],
    ] satisfies Point3[][];
    lamp(add,fitLamp(shell,rear,-1),s<0,true,far?undefined:glaze);
    const markerY = Math.min(tailY,.96)-lampHeight*.45;
    const marker = fitLamp(shell,[[[s*inner,markerY,0],[s*outer,markerY,0]],[[s*inner,markerY+.019,0],[s*outer,markerY+.019,0]]],-1);
    add("wallWhite",panels(marker.map(row=>row.map(([x,y,z]):Point3=>[x,y,z-.012])),s<0),1.15);
    if (mpv) {
      const x=s*.766,z=back+.085;
      add("trimRed",bevelBox(.098,.305,.054,[x,1.11,z],.019),[1.63,.64,.56]);
    }
'''+s[b:]
s=s.replace('  if (far) return;\n  add("rubber",bevelBox(width*.85', '''  if (far) return;
  badge(add,spec.badge,van?.873:.742,tail-.039,-1,.126);
  if (van) for (const x of [-.38,.38]) add("metalDark",box(.019,.023,1.34,[Math.sign(x)*.707,.795,-.158]),.8);
  if (classic) for (const sign of [-1,1]) add("wallGrey",bar([sign*.775,.78,-1.676],[sign*.825,.78,.845],.016),1.42);
  add("rubber",bevelBox(width*.85''')
# The close trim of the name is sized to the badge envelope. In polygon text, spaces can retain their advance.
s=s.replace('  "0":"111','  I:"111010010010111", T:"111010010010010", E:"111100110100111", P:"110101110100100",\n  O:"010101101101010", V:"101101101101010", R:"110101110101101", S:"111100111001111",\n  U:"101101101101111", Y:"101101010010010", G:"111100101101111", N:"101111111111101",\n  "0":"111')
s=s.replace("  const message = 'KL 13 ' + id;\n  const dot = width / (message.length * 4 + 2);","  lettering(add,'KL 13 ' + id,y,z+outward*.012,outward,width,'rubber');\n}\n\nfunction badge(add: Add, name: string, y: number, z: number, outward: number, width: number) {\n  lettering(add,name.toUpperCase(),y,z,outward,width,'wallGrey');\n}\n\nfunction lettering(add: Add, message: string, y: number, z: number, outward: number, width: number, material: SurfaceName) {\n  const dot = width / (message.length * 4 + 2);")
s=s.replace('add("rubber", new PlaneGeometry(dot*(col-start),dot*1.27)','add(material, new PlaneGeometry(dot*(col-start),dot*1.27)').replace('z+outward*.012), .41);','z), material==="rubber"?.41:1.74);')
p.write_text(s)
