from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont, ImageOps

out=Path("captures/cars-final")
refs=Path("../../refs/photos/vehicles")
credit={r["file"]:r for r in json.loads((refs/"found.json").read_text(encoding="utf-8"))}
models={
 "hatch":("Kite / Swift hatchback",["hatch-3.jpg","hatch-4.jpg"]),
 "sedan":("Plover / Dzire sedan",["sedan-4.jpg","sedan-5.jpg","sedan-6.jpg"]),
 "van":("Jetty / Omni van",["van-5.jpg"]),
 "auto":("Kannur autorickshaw",["auto-1.jpg","auto-5.jpg","auto-2.jpg"]),
 "mpv":("Estuary / Innova MPV",[]),
 "classic":("Regent / Ambassador saloon",[]),
 "scooter":("Activa-style scooter",["scooter-1.jpg","scooter-2.jpg","scooter-3.jpg"]),
 "bike":("Splendor-style commuter",["bike-2.jpg","bike-3.jpg"]),
 "bus":("Kannur private bus",["bus-1.jpg","bus-2.jpg"]),
 "carrier":("Light goods carrier",["goods-1.jpg","goods-2.jpg"]),
}
font=ImageFont.truetype("arial.ttf",20)
small=ImageFont.truetype("arial.ttf",14)
for model,(title,photos) in models.items():
 shots=[out/f".stage-{model}-{i}.jpg" for i in range(3)]
 if not all(p.exists() for p in shots): continue
 sheet=Image.new("RGB",(1484,675),"#171c21")
 draw=ImageDraw.Draw(sheet)
 draw.text((14,12),title,fill="white",font=font)
 for i,(shot,label) in enumerate(zip(shots,["Front three-quarter","Side","Rear three-quarter"])):
  x=14+i*490
  sheet.paste(Image.open(shot),(x,43))
  draw.text((x,330),label,fill="#e1e6eb",font=small)
 for i,name in enumerate(photos):
  x=14+i*490
  photo=ImageOps.contain(Image.open(refs/name).convert("RGB"),(480,278))
  sheet.paste(photo,(x,360))
  r=credit[name]
  draw.text((x,640),f"{name} | {r['author']} | {r['licence']}",fill="#e1e6eb",font=small)
 if not photos:
  draw.text((14,380),"External photo reference linked in references.md.",fill="#e1e6eb",font=font)
 sheet.save(out/f"{model}.jpg",quality=87,optimize=True)
with (out/"references.md").with_name("photo-sources.md").open("w",encoding="utf-8") as f:
 f.write("\n### Comparison photo sources\n")
 for name in sorted({p for _,photos in models.values() for p in photos}):
  r=credit[name]
  f.write(f"- [{name}]({r['page']}) · {r['author']} · {r['licence']}\n")

