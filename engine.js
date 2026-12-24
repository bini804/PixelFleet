'use strict';
function tiles(height,rows=20) {
  if (!Number.isInteger(rows) || rows<1 || !Number.isInteger(height) || height<1)
    throw Error('Invalid tile size');
  const list = [];
  for (let y=0;y<height;y+=rows) list.push({y,rows:Math.min(rows,height-y)});
  return list;
}

function locate(view,u,v) {
  return [view.x+(u-.5)*view.span,view.y+(.5-v)*view.span*view.height/view.width];
}

// A tile depends only on its parameters, so it can run on any worker.
function renderTile(view,tile) {
  const {width,height,set,limit,palette} = view;
  const data = new Uint8ClampedArray(width*tile.rows*4);
  const julia = set === 'Julia';
  const phase = palette==='Solar' ? [0,1.3,2.8] :
    palette==='Orchid' ? [1,3,0] : [2.8,.5,0];
  let index = 0;
  for (let y=tile.y;y<tile.y+tile.rows;y++) {
    for (let x=0;x<width;x++) {
      const [px,py] = locate(view,(x+.5)/width,(y+.5)/height);
      const cx = julia ? -.8 : px, cy = julia ? .156 : py;
      let a = julia ? px : 0, b = julia ? py : 0, n = 0;
      while (n<limit && a*a+b*b<=4) {
        const real = a*a-b*b+cx;
        b = 2*a*b+cy;
        a = real;
        n++;
      }
      if (a*a+b*b<=4) {
        data[index++] = 10;
        data[index++] = 17;
        data[index++] = 37;
      } else {
        const smooth = n+1-Math.log2(Math.log(Math.sqrt(a*a+b*b)));
        const t = Math.sqrt(Math.max(0,smooth)) * 2.1;
        for (let j=0;j<3;j++) data[index++] = 128+115*Math.cos(t+phase[j]);
      }
      data[index++] = 255;
    }
  }
  return data;
}

function workerSource() {
  return [locate.toString(), renderTile.toString(),
    'self.onmessage = function(e) {',
    '  const {view,tile} = e.data;',
    '  const pixels = renderTile(view,tile);',
    '  self.postMessage({tile,pixels},[pixels.buffer]);',
    '};'].join('\n');
}
if (typeof module !== 'undefined') module.exports = {tiles,locate,renderTile,workerSource};
