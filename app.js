'use strict';
const $ = id => document.getElementById(id);
const esc = value => String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

function metrics(values) {
  $('metrics').innerHTML = Object.entries(values).map(([key,value]) =>
    '<div><small>'+esc(key)+'</small><strong>'+esc(value)+'</strong></div>').join('');
}

function download(name,data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download = name+'.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const canvas = $('image'), ctx = canvas.getContext('2d');
let center = [-.55,0], zoom = 1, pool = [], job = 0, completed = null;
function cancel() {
  job++;
  for (const w of pool) w.terminate();
  pool = [];
  $('stop').disabled = true;
}
function invalidate() {
  cancel();
  completed = null;
  $('check').disabled = $('png').disabled = true;
  $('result').textContent = '';
}
function start(serial=false) {
  invalidate();
  $('notice').textContent = serial ? 'Workers unavailable here. Rendering on the main thread.' : '';
  const id = job, started = performance.now();
  const view = {width:+$('width').value,height:+$('width').value*2/3,set:$('set').value,
    limit:+$('limit').value,palette:$('palette').value,x:center[0],y:center[1],span:3.4/zoom};
  canvas.width = view.width;
  canvas.height = view.height;
  const queue = tiles(view.height), total = queue.length;
  const counts = Array(serial ? 1 : +$('workers').value).fill(0);
  let done = 0;
  $('stop').disabled = false;
  function progress() {
    $('progress').style.width = done*100/total+'%';
    $('status').textContent = done+' / '+total+' tiles · '+(serial?'serial':counts.length+' workers');
    $('load').innerHTML = counts.map((n,i) => '<div class="row"><small>'+
      (serial?'Main thread':'Worker '+(i+1))+'</small><b>'+n+'</b></div>'+
      '<div class="track"><i style="width:'+100*n/total+'%"></i></div>').join('');
    metrics({'Zoom':zoom+'×','Image':view.width+' px','Elapsed':Math.round(performance.now()-started)+' ms'});
  }
  function accept(i,tile,pixels) {
    ctx.putImageData(new ImageData(pixels,view.width,tile.rows),0,tile.y);
    counts[i]++;
    done++;
    progress();
    if (done===total) {
      completed = {view,time:performance.now()-started,serial};
      cancel();
      $('check').disabled = $('png').disabled = false;
    }
  }
  progress();
  if (serial) {
    function next() {
      if (id!==job || !queue.length) return;
      const tile = queue.shift();
      accept(0,tile,renderTile(view,tile));
      setTimeout(next,0);
    }
    next();
    return;
  }
  const url = URL.createObjectURL(new Blob([workerSource()],{type:'text/javascript'}));
  try {
    counts.forEach((_,i) => {
      const worker = new Worker(url);
      pool.push(worker);
      const assign = () => {
        if (id===job && queue.length) worker.postMessage({view,tile:queue.shift()});
      };
      worker.onmessage = e => {
        if (id!==job) return;
        accept(i,e.data.tile,e.data.pixels);
        assign();
      };
      worker.onerror = () => { if (id===job) start(true); };
      assign();
    });
  } catch (error) {
    start(true);
  } finally {
    URL.revokeObjectURL(url);
  }
}
$('check').onclick = () => {
  if (!completed) return;
  const {view,time,serial} = completed;
  const ref = ctx.getImageData(0,0,view.width,view.height).data;
  const queue = tiles(view.height);
  const id = job, startTime = performance.now();
  let different = 0;
  $('check').disabled = true;
  $('stop').disabled = false;
  $('result').textContent = 'Checking all pixels…';
  function verify() {
    if (job!==id) return;
    const tile = queue.shift();
    const data = renderTile(view,tile);
    const offset = tile.y*view.width*4;
    for (let i=0;i<data.length;i+=4)
      if (data[i]!==ref[offset+i] || data[i+1]!==ref[offset+i+1] ||
          data[i+2]!==ref[offset+i+2] || data[i+3]!==ref[offset+i+3]) different++;
    if (queue.length) return setTimeout(verify,0);
    const elapsed = performance.now()-startTime;
    $('result').textContent = different+' mismatched pixels out of '+view.width*view.height+
      '. Serial check took '+Math.round(elapsed)+' ms, including comparison and UI yields. '+
      (serial?'Original render used fallback mode.':'Worker render took '+Math.round(time)+' ms including startup and display.');
    $('check').disabled = false;
    $('stop').disabled = true;
  }
  verify();
};
function home() {
  center = [$('set').value==='Julia'?0:-.55,0];
  zoom = 1;
  start();
}
$('reset').onclick = $('set').onchange = home;
for (const id of ['width','limit','workers','palette']) $(id).onchange = () => start();
$('render').onclick = () => start();
$('stop').onclick = () => { invalidate(); $('status').textContent = 'Stopped. Render to resume.'; };
$('back').onclick = () => { zoom = Math.max(1,zoom/2); start(); };
canvas.onclick = e => {
  if (!completed || zoom>=1048576) return;
  const box = canvas.getBoundingClientRect();
  center = locate(completed.view,(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);
  zoom *= 2;
  start();
};
$('png').onclick = () => {
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'PixelFleet.png';
  a.click();
};
home();
