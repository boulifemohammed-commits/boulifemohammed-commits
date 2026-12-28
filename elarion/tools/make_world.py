"""Writes data/world.json. Points are traced in pixels on the 1536x1024 concept map,
then converted to metres: X = east, Z = south, origin = world centre."""
import json, os
def m(px, py): return [round((px/1536-0.5)*6_000_000), round((py/1024-0.5)*4_000_000)]
coast = [(20,290),(110,215),(250,185),(420,120),(560,55),(720,35),(860,50),(1000,100),(1080,190),(1180,140),(1340,130),(1430,230),
 (1500,330),(1440,420),(1400,500),(1490,590),(1470,720),(1350,790),(1280,880),(1120,950),(960,960),(870,900),(760,880),
 (700,930),(560,940),(440,900),(330,910),(260,820),(130,780),(60,680),(90,560),(40,460),(80,380)]
regions = {  # id: several seed points so borders follow the concept map
 "verdania":[(280,300),(200,420),(420,400),(450,250)],
 "frostheim":[(720,120),(560,160),(880,130),(720,220)],
 "solhara":[(350,680),(200,620),(480,800),(600,700)],
 "ignivar":[(1200,680),(1100,780),(1320,640),(1100,620)],
 "sylvaris":[(760,420),(760,550),(900,480),(720,680)],
 "aetherion":[(1190,280),(1300,200),(1350,380),(1100,330)]}
rivers = [ # source -> mouth
 [(470,215),(420,290),(440,370),(390,440),(300,490),(200,500),(90,520)],
 [(640,230),(600,300),(540,340),(520,420),(440,450),(390,440)],
 [(880,240),(860,330),(930,420),(940,500),(860,580),(770,570),(720,640),(690,720),(720,800),(700,930)],
 [(1080,260),(1060,380),(1010,450),(940,500)]]
lakes = [{"name":"Moonwater","p":(750,578),"r":70_000},
         {"name":"Oasis of Qasraya","p":(550,790),"r":38_000},
         {"name":"Glaciera Frozen Lake","p":(680,205),"r":55_000,"frozen":True}]
world = {"seed":1337,"width":6_000_000,"depth":4_000_000,
 "coast":[m(*p) for p in coast],
 "regions":[{"id":k,"seeds":[m(*p) for p in v]} for k,v in regions.items()],
 "rivers":[[m(*p) for p in r] for r in rivers],
 "lakes":[{**l,"p":m(*l["p"])} for l in lakes],
 "volcano":{"p":m(1228,540),"radius":110_000,"height":7000},
 "islands_center":m(1215,215),
 "viewpoints":{"verdania":m(330,360),"frostheim":m(640,150),"solhara":m(345,650),
   "ignivar":m(1228,640),"sylvaris":m(760,500),"aetherion":m(1205,250)}}
for d in ("data", os.path.join("godot","data")):
    json.dump(world, open(os.path.join(os.path.dirname(__file__),"..",d,"world.json"),"w"), indent=1)
