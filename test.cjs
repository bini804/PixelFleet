'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {Worker} = require('node:worker_threads');
const {tiles,locate,renderTile,workerSource} = require('./engine.js');
const view = {width:90,height:60,x:0,y:0,span:3,limit:80,set:'Mandelbrot',palette:'Lagoon'};
test('partial last tile has correct bounds', () => {
  assert.deepEqual(tiles(21),[{y:0,rows:20},{y:20,rows:1}]);
  assert.throws(()=>tiles(10,0));
});
test('coordinate scale is equal on both axes', () => {
  assert.deepEqual(locate(view,0,0),[-1.5,1]);
  assert.deepEqual(locate(view,.5,.5),[0,0]);
});
test('origin is inside Mandelbrot, far point escapes', () => {
  const pixel = x => Array.from(renderTile({...view,width:1,height:1,x},{y:0,rows:1}));
  assert.deepEqual(pixel(0),[10,17,37,255]);
  assert.notDeepEqual(pixel(3),pixel(0));
});
test('palette changes exterior colors', () => {
  const tile = {y:0,rows:1};
  assert.notDeepEqual(renderTile(view,tile),renderTile({...view,palette:'Solar'},tile));
});
for (const set of ['Mandelbrot','Julia']) test(set+' worker tiles equal serial pixels',async () => {
  const config = {...view,set};
  const code = "const {parentPort}=require('node:worker_threads');"+
    "const self={postMessage:(data,list)=>parentPort.postMessage(data,list)};"+
    workerSource()+"\nparentPort.on('message',data=>self.onmessage({data}));";
  const data = await Promise.all(tiles(view.height,17).map(tile => new Promise((resolve,reject) => {
    const worker = new Worker(code,{eval:true});
    worker.once('error',reject);
    worker.once('message',reply => { worker.terminate(); resolve(Buffer.from(reply.pixels)); });
    worker.postMessage({view:config,tile});
  })));
  assert.deepEqual(Buffer.concat(data),Buffer.from(renderTile(config,{y:0,rows:view.height})));
});
