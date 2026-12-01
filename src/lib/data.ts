// @ts-nocheck
/* Styles, rules and catalog. Floor plans live in /floorplans (see floorplans/README.md). */
import registry from "@/floorplans/registry.generated.json";
import { TEMPLATES, autoLayout } from "./layout";

const FLOOR = { hardwood: "oak", tile: "tile", carpet: "carpet" };
/** Per-hall finishes for the 3D view. */
export const HP: Record<string, any> = Object.fromEntries(Object.values(registry.halls).map((h) => [h.id, {
  floor: FLOOR[h.style.floor], fc: h.style.floorColor, wall: h.style.wall, heat: h.style.heat === "radiator" ? "rad" : "base",
  closet: h.style.closets === "wardrobe" ? "wardrobe" : "built", win: h.style.windows, block: h.style.wallFinish === "cinderblock", wood: h.style.wood, trim: h.style.trim, confirmed: h.finishesConfirmed }]));

function expand(t) {
  const { w, d } = t.size, tpl = t.template ? TEMPLATES[t.template](w, d) : { geometry: {}, layouts: {} }, g = tpl.geometry;
  const geo = {
    w, d, n: t.occupancy,
    closets: t.closets ? t.closets.map((c) => [c.x, c.z, c.w, c.d, c.type === "wardrobe" ? "w" : undefined]) : g.closets ?? [],
    doors: t.doors ? t.doors.map((x) => [x.from, x.to]) : g.doors ?? [],
    windows: t.windows ? t.windows.map((x) => ({ wall: x.wall, c: x.center, w: x.width })) : g.windows ?? [],
    parts: t.partitions ? t.partitions.map((p) => [...p.from, ...p.to]) : g.parts ?? [],
    blocks: (t.blocks ?? []).map((b) => [b.x0, b.z0, b.x1, b.z1, b.height]),
    slopes: (t.slopes ?? []).map((s) => [s.x0, s.x1, s.z0, s.z1]),
  };
  const arr = t.layouts && t.layouts !== "auto" ? t.layouts : t.layouts === "auto" || !Object.keys(tpl.layouts).length ? { "Auto-arranged": autoLayout(geo) } : tpl.layouts;
  return { ...geo, label: t.label, arr, confirmed: t.confirmed !== false, source: t.source, radiators: t.radiators ?? [], outlets: t.outlets ?? [], builtIns: t.builtIns ?? [] };
}
/** Room types by id ("hall/type"), expanded with geometry and furniture layouts. */
export const T: Record<string, any> = Object.fromEntries(Object.entries(registry.types).map(([id, t]) => [id, expand(t)]));
/** Halls with their room numbers: rooms = [[number, typeId], ...]. */
export const HALLS: Record<string, any> = Object.fromEntries(Object.values(registry.halls).map((h) => [h.id, { name: h.name, campus: h.campus, rooms: h.rooms }]));
/* ---------- Styles ---------- */
export const STYLES: Record<string, any> ={
  c:{name:"Cozy",blurb:"Knits, warm light",pal:{bedding:"#dccbb4",accent:"#b5643c",rug:"#efe6da",art:"#7a5a44",curt:"#cdb79c"}},
  m:{name:"Clean minimal",blurb:"White, oak, calm",pal:{bedding:"#f2f0ec",accent:"#3b3b3b",rug:"#c9c4bb",art:"#2a2a2a",curt:"#e7e3dc"}},
  s:{name:"Coastal",blurb:"Navy, sand, stripes",pal:{bedding:"#eef2f6",accent:"#2c4f7c",rug:"#d8c8a8",art:"#5b86b0",curt:"#f4f1ea"}},
  p:{name:"Preppy",blurb:"Pink, green, gingham",pal:{bedding:"#f6d6dc",accent:"#3f7a55",rug:"#f4efe4",art:"#d9667a",curt:"#ffffff"}},
  b:{name:"Boho",blurb:"Terracotta, rattan",pal:{bedding:"#efe3cf",accent:"#c26a3d",rug:"#c9a77a",art:"#8b5a2b",curt:"#e9dcc4"}},
  a:{name:"Dark academia",blurb:"Plaid, books, brass",pal:{bedding:"#4b3a2f",accent:"#6b2f2f",rug:"#7a4a3a",art:"#c2a46a",curt:"#3e3a34"}},
  g:{name:"Game day",blurb:"Maroon & gold",pal:{bedding:"#8a1a24",accent:"#c9a54f",rug:"#efe6d4",art:"#8a1a24",curt:"#f2ead8"}}
};

/* ---------- Rules: BC Conditions for Residency 2026–27 ---------- */
export const RULES: any[] =[
 {id:"flame",k:"ban",s:"F.8",t:"Candles, incense, hookahs and any open flame are prohibited."},
 {id:"warmer",k:"ban",s:"F.8",t:"Wax and candle warmers are prohibited, even electric, flameless ones."},
 {id:"heat",k:"ban",s:"F.2 / F.8",t:"Space heaters, heating blankets, AC units, halogen lamps and lamps with more than three arms are prohibited."},
 {id:"cook",k:"ban",s:"F.2",t:"Upper Campus rooms allow no heat-producing appliances: kettles, toasters, air fryers, rice cookers, coffee makers with a hot plate."},
 {id:"ext",k:"ban",s:"F.4",t:"Extension cords are prohibited. Use a 3-prong, 12/14-gauge UL surge protector with a breaker switch."},
 {id:"paper",k:"ban",s:"F.4",t:"No wallpaper, contact paper or decals, even peel-and-stick."},
 {id:"loft",k:"ban",s:"F.5",t:"No lofts, bunk beds, partitions or waterbeds. Plastic or metal bed risers are OK; cinderblocks aren't."},
 {id:"couch",k:"ban",s:"F.5",t:"Futons, couches and loveseats aren't allowed in Upper Campus traditional rooms."},
 {id:"foam",k:"ban",s:"F.5",t:"Exposed-foam (egg-crate) mattress pads are prohibited; covered or encased toppers are fine."},
 {id:"micro",k:"caution",s:"F.2",t:"Microwave must be 800 W or less and plugged straight into the wall, not a power strip."},
 {id:"seat",k:"caution",s:"F.5",t:"Upholstered seating needs a TB 117-2013 flammability label, and ResLife can say no for space reasons."},
 {id:"strip",k:"caution",s:"F.4",t:"LED light strips aren't recommended: the adhesive damages walls and you're billed for it."},
 {id:"fridge",k:"info",s:"F.2",t:"One fridge per student, 3.3 cu ft max, plugged straight into the wall."},
 {id:"lights",k:"info",s:"F.4",t:"Decorative lights must be LED and UL-listed, max two 100-count strings per room, on the walls, never over doorways or touching bedding or curtains."},
 {id:"walls",k:"info",s:"F.4",t:"No nails or drilling. Wall hangings can cover at most half the walls; tapestries max 5′ × 7′; nothing hung from the ceiling or pipes."},
 {id:"window",k:"info",s:"F.4",t:"Nothing displayed so it can be seen from outside the window."},
 {id:"power",k:"info",s:"F.4",t:"Surge protectors must be UL-listed, 3-prong, 12/14-gauge, with a breaker switch."},
 {id:"furn",k:"info",s:"F.5",t:"BC's bed, desk, chair and dresser stay in the room and can't be taken apart. Bed risers are allowed."}
];
export const RULE: Record<string, any> =Object.fromEntries(RULES.map(r=>[r.id,r]));

/* ---------- Catalog: id, name, slot, per (p/r), priority, target $, amazon $, styles, query, rule ---------- */
export const C: any[] =[
 ["duv-knit","Chunky knit comforter set, Twin XL","bed","p",1,49,45,"c","chunky knit comforter twin xl"],
 ["duv-linen","Linen-look duvet set, Twin XL","bed","p",1,45,39,"m","linen duvet set twin xl"],
 ["duv-stripe","Seersucker stripe quilt set, Twin XL","bed","p",1,40,36,"s","seersucker quilt twin xl"],
 ["duv-ging","Gingham quilt set, Twin XL","bed","p",1,42,38,"p","gingham quilt twin xl"],
 ["duv-tuft","Tufted boho duvet set, Twin XL","bed","p",1,42,38,"b","tufted boho duvet twin xl"],
 ["duv-plaid","Plaid flannel duvet set, Twin XL","bed","p",1,45,42,"a","plaid flannel duvet twin xl"],
 ["duv-team","Maroon & gold quilt set, Twin XL","bed","p",1,39,44,"g","maroon gold quilt twin xl"],
 ["duv-basic","Microfiber comforter set, Twin XL","bed","p",1,25,22,"*","microfiber comforter set twin xl"],
 ["topper","Encased memory foam topper, Twin XL","topper","p",2,59,49,"*","memory foam mattress topper with cover twin xl","foam-ok"],
 ["risers","Bed risers, plastic (set of 4)","risers","p",2,15,13,"*","plastic bed risers set of 4","furn"],
 ["pillows","Throw pillow pair","pillows","p",2,20,18,"*","throw pillow set"],
 ["lamp-desk","LED desk lamp with USB port","desklamp","p",1,20,18,"*","led desk lamp usb"],
 ["ubed","Under-bed storage bins (2)","ubed","p",1,22,25,"*","under bed storage bins"],
 ["hamper","Collapsible laundry hamper","hamper","p",1,12,10,"*","collapsible laundry hamper"],
 ["power","Heavy-duty UL surge protector, breaker switch","power","p",1,18,15,"*","heavy duty surge protector 14 gauge ul circuit breaker","power"],
 ["art","Gallery frame set (6) + removable strips","wall","p",2,30,25,"m s p a","gallery frame set","walls"],
 ["tapestry","Macramé wall hanging (under 5′×7′)","wall","p",2,28,24,"b c","macrame wall hanging","walls"],
 ["pennant","Banner + photo clip string","wall","p",2,18,15,"g","photo clip string banner","window"],
 ["hutch","Desk hutch shelf","deskstore","p",3,30,28,"m p a g","desk hutch shelf"],
 ["cart","3-tier rolling cart","deskstore","p",3,20,18,"c b s","3 tier rolling cart"],
 ["fridge","Compact mini fridge, 3.2 cu ft","fridge","r",1,150,139,"*","mini fridge 3.2 cu ft","fridge"],
 ["hooks","Removable adhesive hook pack","hooks","r",1,10,9,"*","command hooks variety pack","walls"],
 ["rug-shag","Faux sheepskin rug, 5×7","rug","r",2,60,52,"c","faux sheepskin area rug 5x7"],
 ["rug-flat","Flatwoven cotton rug, 4×6","rug","r",2,35,32,"m s p g","flatwoven cotton rug 4x6"],
 ["rug-jute","Jute-look rug, 5×7","rug","r",2,55,48,"b","jute look area rug 5x7"],
 ["rug-vint","Vintage-look rug, 5×7","rug","r",2,65,58,"a","vintage persian look rug 5x7"],
 ["curtains","Blackout curtains + tension rod","curtains","r",2,30,26,"*","blackout curtains tension rod"],
 ["mirror","Over-the-door mirror","mirror","r",2,25,22,"*","over the door mirror"],
 ["micro","Compact microwave, 700 W","micro","r",2,70,65,"*","compact microwave 700 watt","micro"],
 ["fairy","LED fairy lights, UL-listed (100-count)","lights","r",3,12,10,"c b s p","ul listed led fairy lights 100 count","lights"],
 ["candles","Scented candle trio","candles","r",3,15,14,"c a","scented candle set","flame"],
 ["candles-led","Flameless LED candle set","candles","r",3,18,15,"","flameless led candles"],
 ["lamp-floor","LED arc floor lamp","floorlamp","r",3,45,52,"c m a b","led arc floor lamp"],
 ["bean","Bean bag chair","seat","r",3,60,55,"c g","bean bag chair","seat"],
 ["butterfly","Butterfly chair","seat","r",3,50,48,"b s a","butterfly chair","seat"],
 ["pouf","Floor cushion pouf","seat","r",3,35,32,"m p","floor pouf cushion","seat"],
 ["plant","Faux potted plant","plant","r",3,18,15,"b s m c p","faux potted plant"],
 ["ledstrip","Adhesive LED strip lights","x1","r",9,20,16,"","led strip lights","strip"],
 ["wax","Wax melt warmer","x2","r",9,22,18,"","wax melt warmer","warmer"],
 ["lamp-5","5-arm tree floor lamp","x3","r",9,40,36,"","5 arm floor lamp","heat"],
 ["lamp-halo","Halogen torchiere lamp","x4","r",9,35,40,"","halogen torchiere lamp","heat"],
 ["heater","Mini space heater","x5","r",9,30,28,"","space heater","heat"],
 ["blanket","Heated throw blanket","x6","r",9,40,35,"","heated throw blanket","heat"],
 ["ac","Portable AC unit","x7","r",9,280,260,"","portable air conditioner","heat"],
 ["kettle","Electric kettle","x8","r",9,25,22,"","electric kettle","cook"],
 ["airfryer","Compact air fryer","x9","r",9,50,45,"","compact air fryer","cook"],
 ["extcord","Extension cord, 10 ft","x10","r",9,10,8,"","extension cord","ext"],
 ["wallpaper","Peel-and-stick wallpaper","x11","r",9,30,25,"","peel and stick wallpaper","paper"],
 ["loft","Bed loft kit","x12","r",9,120,110,"","bed loft kit","loft"],
 ["futon","Futon loveseat","x13","r",9,180,160,"","futon loveseat","couch"],
 ["eggcrate","Egg-crate foam pad (uncovered)","x14","p",9,20,18,"","egg crate foam mattress pad","foam"]
].map(a=>({id:a[0],name:a[1],slot:a[2],per:a[3],pri:a[4],t:a[5],a:a[6],styles:a[7],q:a[8],rule:a[9]&&RULE[a[9]]?a[9]:null}));
export const CAT: Record<string, any> =Object.fromEntries(C.map(i=>[i.id,i]));
export const SWAP: Record<string, any> ={candles:"candles-led",wax:"candles-led","lamp-5":"lamp-floor","lamp-halo":"lamp-floor",eggcrate:"topper",extcord:"power"};
export const isBan=(it: any): boolean=>!!(it.rule&&RULE[it.rule].k==="ban");

