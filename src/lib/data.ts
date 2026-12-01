// @ts-nocheck
/* Room, style, rule and catalog data. Rooms measured from BC IR&P space-planning PDFs (1/16" = 1'-0"). */
export const HP: Record<string, any> ={
  fenwick:{floor:"tile",fc:"#e4dccd",wall:"#efebe3",heat:"base",closet:"built",win:"wide",wood:"#b48a5e",trim:"#f7f5f0"},
  fitzpatrick:{floor:"tile",fc:"#d6d0c4",wall:"#eceae4",heat:"base",closet:"built",win:"wide",wood:"#a8825a",trim:"#f4f2ee"},
  cheverus:{floor:"oak",fc:"#b0814f",wall:"#f1ebdf",heat:"rad",closet:"wardrobe",win:"tall",wood:"#8f6a48",trim:"#ffffff"},
  williams:{floor:"oak",fc:"#c1945f",wall:"#eeebe6",heat:"rad",closet:"built",win:"tall",wood:"#a07a52",trim:"#ffffff"},
  medeiros:{floor:"carpet",fc:"#8f8b84",wall:"#ecebe7",heat:"base",closet:"built",win:"wide",wood:"#b8946a",trim:"#f6f5f2"}
};
// double layout generator: three arrangements; no lofts/bunks (F.5)
export function dl(x0,w,d,a,r0,r1){
  const L="X"+x0+"+",R="X"+(x0+w)+"-",Wl="Z"+d+"-",cx=x0+w/2;
  if(a==="l"&&w>=10.6)return{items:[["bed",L,d-3.45,r0,{h:1}],["bed",Wl,x0+3.4+3.45,r1,{h:-1,noArt:1}],["desk",R,d-5.1,r0],["desk",R,d-8.8,r1],["dresser",L,3.85,r0],["dresser",R,3.85,r1]],
    spots:{rug:[[x0+6.2,d-7.2,4.6,5]],fridge:[L,7.5],seat:[x0+5.4,4.6],lamp:[x0+w-.7,d-.6],plant:[x0+w-.75,d-2.1]}};
  if(a==="b")return{items:[["bed",L,6.05,r0,{h:-1}],["bed",R,6.05,r1,{h:-1}],["desk",L,d-3.85,r0],["desk",R,d-3.85,r1],["dresser",Wl,x0+1.45,r0],["dresser",Wl,x0+w-1.45,r1]],
    spots:{rug:[[cx,6.3,Math.min(w-5.6,5),6]],fridge:[Wl,cx],seat:[cx,d-4.4],lamp:[cx+1.8,d-.7],plant:[cx-1.8,d-.8]}};
  return{items:[["bed",L,d-5.6,r0,{h:-1}],["bed",R,d-5.6,r1,{h:-1}],["desk",Wl,x0+1.85,r0],["desk",Wl,x0+w-1.85,r1],["dresser",L,3.85,r0],["dresser",R,3.85,r1]],
    spots:{rug:[[cx,d-5.6,Math.min(w-5.4,5),6.4]],fridge:[Wl,cx],seat:[cx,5.7],lamp:[cx+1.75,d-.7],plant:[cx-1.75,d-.8]}};
}
export const ARRN: Record<string, any> ={p:"Side by side",l:"L-shape",b:"Beds by the door"};
function dbl(w,d,label="Double"){const arr={};for(const a of "plb")arr[ARRN[a]]=dl(0,w,d,a,0,1);
  return{label,w,d,n:2,closets:[[0,0,3.5,2.4],[w-3.5,0,3.5,2.4]],doors:[[w/2-1.5,w/2+1.5]],windows:[{wall:"W",c:w/2,w:4.6}],parts:[],blocks:[],slopes:[],arr}}
function quad(w,d){const bw=w/2,arr={};
  for(const a of "plb"){const A=dl(0,bw,d,a,0,1),B=dl(bw,bw,d,a,2,3);arr[ARRN[a]]={items:[...A.items,...B.items],spots:{...A.spots,rug:[...A.spots.rug,...B.spots.rug]}}}
  return{label:"Quad (two connected rooms)",w,d,n:4,closets:[[0,0,3.5,2.4],[bw-3.5,0,3.4,2.4],[bw+.1,0,3.4,2.4],[w-3.5,0,3.5,2.4]],doors:[[bw/2-1.5,bw/2+1.5],[bw+bw/2-1.5,bw+bw/2+1.5]],
    windows:[{wall:"W",c:bw/2,w:4.6},{wall:"W",c:bw+bw/2,w:4.6}],parts:[[bw,3.4,bw,d]],blocks:[],slopes:[],arr}}
function single(w,d){return{label:"Single",w,d,n:1,closets:[[0,0,3.5,2.4]],doors:[[4.6,7.4]],windows:[{wall:"W",c:w/2,w:4}],parts:[],blocks:[],slopes:[],arr:{
  "Desk by the window":{items:[["bed","L",d-5.6,0,{h:-1}],["desk","W",w-1.95,0],["dresser","R",3.85,0]],spots:{rug:[[5.8,d-6.4,3.6,5]],fridge:["R",6.3],lamp:[w-.6,d-2.6]}},
  "Bed under the window":{items:[["bed","W",3.55,0,{h:-1,noArt:1}],["desk","R",d-6,0],["dresser","L",3.85,0]],spots:{rug:[[3.6,d-6.4,4,4.4]],fridge:["L",7.1],lamp:[w-.6,d-.6],plant:[w-.7,d-2.1]}}}}}
export const T: Record<string, any> ={
  std:dbl(11.5,16.0),fit2:dbl(11.7,16.3),chev2:dbl(11.6,16.6),wil2:dbl(11.6,16.4),med2:dbl(11.8,17.3,"Bedroom (double)"),
  fit1:single(8.3,16.3),quad:quad(23.2,16.8),
  // Williams x23: L-shaped triple, partial wall splits a double side and a single nook
  wilT23:{label:"Triple (L-shaped)",w:22.2,d:16.1,n:3,closets:[[0,0,3.5,2.4],[7.9,0,3.5,2.4],[11.7,0,3.4,2.4]],doors:[[4.2,7.2]],
    windows:[{wall:"W",c:5.8,w:4.4},{wall:"W",c:17.3,w:3.2},{wall:"R",c:9.6,w:3}],parts:[[11.5,9,11.5,16.1],[11.5,2.4,11.5,6.1]],blocks:[],slopes:[],arr:{
    "As drawn":{items:[["bed","L",12.5,0,{h:-1}],["bed","X11.5-",12.5,1,{h:-1}],["bed","R",12.5,2,{h:-1}],["desk","L",7,0],["desk","W",6,1],["desk","W",16.5,2],["dresser","L",3.85,0],["dresser","X11.5-",4.3,1],["dresser","X11.5+",12.3,2]],
      spots:{rug:[[5.75,11.6,4.2,6],[16.6,10.6,4.4,5]],fridge:["X11.5+",4.3],seat:[16.4,5],lamp:[21.6,15.5],plant:[13.1,15.4]}},
    "Nook bed under window":{items:[["bed","L",12.5,0,{h:-1}],["bed","X11.5-",12.5,1,{h:-1}],["bed","W",15.05,2,{h:-1,noArt:1}],["desk","L",7,0],["desk","W",6,1],["desk","R",11.1,2],["dresser","L",3.85,0],["dresser","X11.5-",4.3,1],["dresser","R",5.8,2]],
      spots:{rug:[[5.75,11.6,4.2,6],[16.4,9.4,4.6,4.4]],fridge:["X11.5+",4.3],lamp:[21.6,15.5],plant:[19.7,3.1]}}}},
  // Williams x29: double room + single room behind a notch of closets
  wilT29:{label:"Triple (two rooms)",w:23.1,d:16.1,n:3,closets:[[6.6,0,3.4,2.4],[12.6,6.7,3.4,2.2],[17.2,6.7,3.4,2.2]],doors:[[2,4.8]],
    windows:[{wall:"W",c:3,w:3.6},{wall:"W",c:8.6,w:3.6},{wall:"W",c:18.3,w:3.2},{wall:"R",c:11.4,w:2.6}],parts:[[11.7,9,11.7,16.1]],blocks:[[11.7,0,23.1,6.7,8.5]],slopes:[],arr:{
    "As drawn":{items:[["bed","L",12.5,0,{h:-1}],["bed","X11.7-",12.5,1,{h:-1}],["bed","R",12.6,2,{h:-1}],["desk","L",6.5,0],["desk","W",5.85,1],["desk","X11.7+",13.9,2],["dresser","L",3.05,0],["dresser","X11.7-",4,1],["dresser","X11.7+",10.4,2]],
      spots:{rug:[[5.85,11.2,4.4,6],[16.6,12,4.6,5]],fridge:["W",16.2],seat:[5.85,4.6],lamp:[18.6,15.5],plant:[14.4,15.4]}}}},
  // Williams 420: attic triple with dormers and a sloped ceiling
  wilT420:{label:"Triple (attic, dormers)",w:23.9,d:16.1,n:3,closets:[[11.5,0,3.5,3.4],[8.2,0,3,2,"w"],[20.5,0,3,2,"w"]],doors:[[16.5,19.2]],
    windows:[{wall:"W",c:5.65,w:3.2},{wall:"W",c:13.9,w:2.4},{wall:"W",c:17.8,w:2.4},{wall:"W",c:21.7,w:2.4}],parts:[],blocks:[[0,10.8,3.2,16.1,5],[8.1,10.8,11.7,16.1,5]],slopes:[[0,3.2,8.3,10.8],[8.1,11.7,8.3,10.8]],arr:{
    "Dormer beds":{items:[["bed","X3.2+",12.6,0,{h:1}],["bed","R",12.6,1,{h:1}],["bed","L",5.6,2,{h:-1}],["desk","W",14.2,0],["desk","W",18.4,1],["desk","C",6,2],["dresser","Z10.8-",9.9,0],["dresser","R",6.5,1],["dresser","Z10.8-",1.6,2]],
      spots:{rug:[[12.2,5.8,5,6.6]],fridge:["R",3],seat:[9.4,6.4],lamp:[12.4,10.3],plant:[7.4,15.4]}}}}
};
const rng=(a,b,t,skip=[])=>{const o=[];for(let i=a;i<=b;i++)if(!skip.includes(i))o.push([String(i),t]);return o};
export const HALLS: Record<string, any> ={
  fenwick:{name:"Fenwick Hall",rooms:[...rng(201,213,"std"),...rng(216,222,"std"),...rng(301,313,"std"),...rng(316,322,"std")]},
  fitzpatrick:{name:"Fitzpatrick Hall",rooms:[["200","quad"],["201","fit2"],...rng(203,207,"fit2"),...rng(209,217,"fit2"),["221","fit2"],["222","fit2"],["223","fit1"],["224","fit2"],["225","fit2"],["300","quad"],["301","fit2"],...rng(303,307,"fit2"),...rng(309,317,"fit2"),["323","fit1"]]},
  cheverus:{name:"Cheverus Hall",rooms:[["200","quad"],...rng(201,205,"chev2"),...rng(207,210,"chev2"),["211","quad"],...rng(212,214,"chev2"),...rng(217,219,"chev2")]},
  williams:{name:"Williams Hall",rooms:[...rng(102,115,"wil2"),...rng(118,122,"wil2"),["123","wilT23"],...rng(201,222,"wil2"),["223","wilT23"],["229","wilT29"],...rng(301,322,"wil2"),["323","wilT23"],["329","wilT29"],["420","wilT420"]]},
  medeiros:{name:"Medeiros Townhouses",rooms:[["A14","med2"],["B13","med2"],["C13","med2"]]}
};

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

