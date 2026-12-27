# Usage, from the repo root: python tools/fetch_people.py   (Microsoft Rocketbox via rocketbox-threejs, MIT; about 150 MB to download)
import io, os, sys, urllib.request, zipfile
BASE = "https://github.com/ch-bas/rocketbox-threejs/releases/download/v0.3.0/rocketbox-threejs-"
BODIES = """Business_Male_06 Business_Male_07 Male_Adult_08 Male_Adult_11 Male_Adult_12 Male_Adult_14 Male_Adult_15
Female_Adult_06 Female_Adult_10 Female_Adult_14 Female_Adult_15""".split()
OUT = "public/assets/people/"
os.makedirs(OUT, exist_ok=True)
for kind in ("mid", "low", "animations"):
    # A folder with the zips already downloaded may be given as the first argument.
    data = open(f"{sys.argv[1]}/rocketbox-threejs-{kind}.zip", "rb").read() if len(sys.argv) > 1 and os.path.exists(f"{sys.argv[1]}/rocketbox-threejs-{kind}.zip") else urllib.request.urlopen(f"{BASE}{kind}.zip", timeout=300).read()
    pack = zipfile.ZipFile(io.BytesIO(data))
    for name in pack.namelist():
        file = os.path.basename(name)
        if file.endswith(".glb") and (kind == "animations" or file.split(".")[0] in BODIES):
            open(OUT + file, "wb").write(pack.read(name))
            print(file, len(pack.read(name)) // 1024, "KB")
