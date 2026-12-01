import test from 'node:test';
import assert from 'node:assert/strict';
import {describeSouvenir,drawSouvenir,souvenirFilename,ART,CARD_W,CARD_H,SOUVENIR_EVENT} from '../src/event/souvenir-card.js';
import {portraitAvailable,requestPortrait,BACK_STYLE,PORTRAIT_ENDPOINT} from '../src/event/portrait.js';

function fakeContext(){const ops=[];return {ops,imageSmoothingEnabled:true,set fillStyle(v){this._f=v;},get fillStyle(){return this._f;},set strokeStyle(v){},set lineWidth(v){},fillRect(x,y,w,h){ops.push(['rect',x,y,w,h,this._f]);},strokeRect(){},drawImage(...a){ops.push(['image',...a]);}};}

test('the souvenir card names the event, has two sides and keeps everything inside the card',()=>{
  const d=describeSouvenir({side:'fashion',nickname:'Velvet Acorn',outfit:'Pitch-night sharp',scene:'Pitch stage'});
  assert.equal(d.event,SOUVENIR_EVENT);assert.equal(d.event,'CMU-SV PITCH NIGHT');assert.equal(d.tag,'SKETCH SIDE');assert.equal(d.name,'VELVET ACORN');assert.equal(d.look,'PITCH-NIGHT SHARP / PITCH STAGE');
  assert.equal(describeSouvenir({side:'nope',nickname:'<b>x</b> é'}).tag,'PIXEL SIDE');assert.equal(describeSouvenir({nickname:'<b>x</b> é'}).name,'B X /B');
  assert.equal(souvenirFilename('pixel'),'closet-quest-souvenir-pixel.png');assert.equal(souvenirFilename('fashion'),'closet-quest-souvenir-sketch.png');
  assert.equal(ART.w/ART.h,2/3);assert.ok(ART.x>0&&ART.x+ART.w<CARD_W&&ART.y+ART.h<CARD_H);
  for(const name of ['Bo','A Very Long Nickname Ok']){const ctx=fakeContext();drawSouvenir(ctx,{width:1024,height:1536},{side:'pixel',nickname:name,outfit:'Evening formal',scene:'Campus courtyard'});
    for(const [kind,x,y,w,h] of ctx.ops.filter(o=>o[0]==='rect'))assert.ok(x>=0&&y>=0&&x+w<=CARD_W&&y+h<=CARD_H,`${kind} ${x},${y} stays inside for ${name}`);
    const image=ctx.ops.find(o=>o[0]==='image');assert.deepEqual(image.slice(6),[ART.x,ART.y,ART.w,ART.h]);assert.equal(image[4]/image[5],2/3);}
  drawSouvenir(fakeContext(),null,{side:'pixel',nickname:'Bo'}); // a missing drawing must not throw
});
test('the page only offers the sketch back when the server lists that style',async()=>{
  const good={available:true,styles:['pixel','fashion']};
  assert.equal(await portraitAvailable({fetchImpl:async(url,init)=>{assert.equal(url,PORTRAIT_ENDPOINT);assert.equal(init.credentials,'omit');return Response.json(good);}}),true);assert.equal(BACK_STYLE,'fashion');
  for(const bad of [{...good,available:false},{...good,styles:['pixel']},{available:true},null])assert.equal(await portraitAvailable({fetchImpl:async()=>Response.json(bad)}),false);
  assert.equal(await portraitAvailable({fetchImpl:async()=>{throw new Error('offline');}}),false);
});
test('a drawing request sends consent and fixed option ids, and rejects with a readable message',async()=>{
  let sent;const out=await requestPortrait('QUJD',{style:'fashion',outfit:'pitch',scene:'stage'},{fetchImpl:async(url,init)=>{sent=JSON.parse(init.body);assert.equal(init.credentials,'omit');return Response.json({image:'UElD',left:7});}});
  assert.deepEqual(sent,{consent:true,image:'QUJD',style:'fashion',outfit:'pitch',scene:'stage'});assert.deepEqual(out,{url:'data:image/jpeg;base64,UElD',left:7});
  await assert.rejects(requestPortrait('QUJD',{style:'pixel'},{fetchImpl:async()=>Response.json({error:'That is the limit of AI drawings for one visitor.'},{status:429})}),/limit of AI drawings/);
  await assert.rejects(requestPortrait('QUJD',{},{fetchImpl:async()=>Response.json({image:'<svg onload=1>'})}),/could not be drawn/);
  let plain;await requestPortrait('QUJD',undefined,{fetchImpl:async(url,init)=>{plain=JSON.parse(init.body);return Response.json({image:'UElD'});}});assert.deepEqual(plain,{consent:true,image:'QUJD',style:'fashion',outfit:'original',scene:'studio'});
});
