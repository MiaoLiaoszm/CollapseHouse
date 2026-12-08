import { World, Vec2, Box } from 'planck';
import { generateCity, PPM, VIEW_W, GROUND_Y } from './src/building.js';
const KEYS = ['stoneL','stoneM','stoneS','brick','roofTri','roofTriS','pillarS','pillar','pillarTall','pillarHuge','halfRound'];
function fakeTextures() { const o={}; for (const m of ['stone','wood','glass','metal']) { o[m]={}; for (const k of KEYS) o[m][k]=[null]; } for (const k of ['stoneL','stoneM','stoneS','brick']) o[k]=o.stone[k]; o.roofTri=[null];o.roofTriS=[null];o.pillarS=[null];o.pillar=[null];o.pillarTall=[null];o.pillarHuge=[null];o.halfRound=[null]; return o; }
function mulberry32(s){let a=s>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function makeWorld(){const w=new World(new Vec2(0,-9.8));const g=w.createBody({type:'static',position:new Vec2(VIEW_W/PPM/2,GROUND_Y-0.5)});g.createFixture({shape:Box(8.5,0.5),friction:0.9});return w;}
const world=makeWorld();const seed=1000;
Math.random=mulberry32(seed);const blocks=generateCity(world,fakeTextures());Math.random=Math.random;
for(let k=0;k<Math.min(20,blocks.length);k++){
  const b=blocks[k];const p=b.body.getPosition();
  console.log(`#${k} ${b.key} ${b.material} ${b.shape} x=${(p.x*PPM).toFixed(1)} yPx=${((p.y-GROUND_Y)*PPM).toFixed(1)} w=${b.w} h=${b.h}`);
}
console.log('--- contacts of #6 before wake ---');
const b6=blocks[6];
let f=b6.body.getFixtureList();
while(f){ let e=f.getContactList(); while(e){ const c=e.contact; if(c.isTouching()){ const other=c.getFixtureA().getBody()===b6.body?c.getFixtureB().getBody():c.getFixtureA().getBody(); const idx=blocks.findIndex(x=>x.body===other); console.log('  touching with block',idx,blocks[idx]&&blocks[idx].key);} e=e.next;} f=f.getNext(); }