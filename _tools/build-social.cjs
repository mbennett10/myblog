// Run after Jekyll. Only the deployment artifact receives generated images.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createCanvas, loadImage} = require('@napi-rs/canvas');
const {load} = require('cheerio');
const root = path.resolve('_site');
const prefix = '/assets/images/social/auto/';
const used = new Set();
const serif = '"Liberation Serif", serif';
const sans = '"Liberation Sans", sans-serif';

function* html(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* html(file);
    else if (entry.isFile() && file.endsWith('.html')) yield file;
  }
}

function draw(photo, title, label, french, dark) {
  const canvas = createCanvas(1200,630);
  const ctx = canvas.getContext('2d');
  const [bg,ink,accent] = dark ? ['#183b33','#faf8f1','#ffb88e'] : ['#faf8f1','#183b33','#ad482a'];
  ctx.fillStyle = bg;
  ctx.fillRect(0,0,1200,630);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(740,52,408,526,26);
  ctx.clip();
  const w = Math.min(photo.width,photo.height*408/526);
  const h = w*526/408;
  ctx.drawImage(photo,Math.max(0,photo.width*.36-w/2),(photo.height-h)/2,w,h,740,52,408,526);
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(100,101,36,0,Math.PI*2);
  ctx.fill();
  function text(s,font,color,x,y,width) {
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(s,x,y,width);
  }
  text('MB','bold 25px '+serif,bg,80,101,41);
  text('Matt Bennett','bold 41px '+serif,ink,155,101,500);
  text('mattbennett.ca'+(french?'/fr':''),'27px '+sans,ink,66,548,620);
  // Fit whole words and avoid a short last line when possible.
  const words = title.trim().split(/\s+/u);
  let size, lines;
  for (size=86; size>=34; size-=2) {
    ctx.font = size+'px '+serif;
    lines = [];
    for (const word of words) {
      const joined = (lines.at(-1)||'')+' '+word;
      if (!lines.length || ctx.measureText(joined).width>614) lines.push(word);
      else lines[lines.length-1] = joined;
    }
    if (lines.length*size*1.08 <= 278 && lines.every(s=>ctx.measureText(s).width<=625)) break;
  }
  if (size<34) {
    size=34;
    if(lines.length>7) lines=[...lines.slice(0,6),lines[6].slice(0,30)+'…'];
  }
  // Balance the last two lines without splitting words or exceeding the frame.
  if (lines.length>1) {
    const previous = lines.at(-2).split(' ');
    while (previous.length>1) {
      const candidate = previous.at(-1)+' '+lines.at(-1);
      const width = s=>ctx.measureText(s).width;
      if (width(candidate)>620 || width(candidate)>=width(lines.at(-2))) break;
      previous.pop();
      lines[lines.length-2]=previous.join(' ');
      lines[lines.length-1]=candidate;
    }
  }
  const step = size*1.08;
  const y = 349-(lines.length-1)*step/2;
  const tagY = y-size*.55-30;
  ctx.fillStyle=accent;
  ctx.fillRect(66,tagY-2,54,4);
  text(label.toUpperCase(),'bold 21px '+sans,accent,138,tagY,565);
  lines.forEach((line,i)=>{
    const last = i===lines.length-1;
    text(line,(last?'italic ':'')+size+'px '+serif,last?accent:ink,64,y+i*step,630);
  });
  return canvas.toBuffer('image/jpeg',92);
}

async function build() {
  const photo = await loadImage(path.join(root,'assets/images/matt-bennett.jpg'));
  let articles=0, profiles=0, shelves=0;
  for (const file of html(root)) {
    const $=load(fs.readFileSync(file,'utf8'));
    const meta=k=>$('meta[property="'+k+'"],meta[name="'+k+'"]').attr('content');
    const type=meta('og:type');
    if (!type) continue;
    const french=meta('og:locale')==='fr_CA';
    const url=new URL(meta('og:url'));
    if (type==='profile') {
      assert(meta('profile:first_name') && meta('profile:last_name'),file);
      profiles++;
    }
    if (['/lately/', '/fr/ces-temps-ci/'].includes(url.pathname)) {
      const image = new URL(meta('og:image'));
      const filename = french ? 'lately-fr.jpg' : 'lately-en.jpg';
      assert.equal(image.pathname, '/assets/images/social/'+filename);
      const graph = JSON.parse($('script[type="application/ld+json"]').first().text())['@graph'];
      const list = graph.find(n=>n['@type']==='CollectionPage').mainEntity.itemListElement;
      assert.equal($('.shelf-pick').length, list.length, file);
      assert.equal($('main.shelf h1').length,1,file);
      assert.equal($('main.shelf time').length,1,file);
      assert.equal($('link[hreflang]').length,2,file);
      const label = french ? 'LECTURES  /  ÉCOUTES  /  PROJETS' : 'READING  /  LISTENING  /  PROJECTS';
      fs.writeFileSync(path.join(root,'assets/images/social',filename),draw(photo,meta('og:title'),label,french,false));
      shelves++;
      console.log('Lately',url.pathname,list.length,'items',filename);
    }
    if (type!=='article') continue;
    articles++;
    for (const field of ['title','description','image','image:alt']) {
      assert(meta('og:'+field),file+' missing '+field);
      assert.equal(meta('og:'+field),meta('twitter:'+field),file);
    }
    assert.equal(meta('article:author'),url.origin+(french?'/fr/a-propos/':'/about/'),file);
    assert(meta('article:section') && meta('article:section')!=='Fr','Invalid section in '+file);
    const image=new URL(meta('og:image'));
    if (image.origin!==url.origin) continue;
    const target=path.resolve(root,'.'+decodeURIComponent(image.pathname));
    assert(target.startsWith(root+path.sep),file);
    if (image.pathname.startsWith(prefix)) {
      assert(!used.has(target),'Duplicate card '+target);
      used.add(target);
      const graph=JSON.parse($('script[type="application/ld+json"]').first().text())['@graph'];
      const post=graph.find(n=>n['@type']==='BlogPosting');
      const series=post.isPartOf?.name;
      const number=post.position ? '  /  '+String(post.position).padStart(2,'0') : '';
      const label=series ? series+number : meta('article:section') || (french?'Essai':'Essay');
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.writeFileSync(target,draw(photo,meta('og:title'),label,french,!!series));
      console.log('Generated',image.pathname);
    }
    assert(fs.existsSync(target),target);
    if (meta('og:image:width')) {
      const pic=await loadImage(target);
      assert.deepEqual([pic.width,pic.height],[1200,630],file);
    }
  }
  assert.equal(shelves,2,'Expected both Lately pages');
  assert(articles>0 && profiles===2,'Missing essays or bilingual profiles');
  console.log({articles,profiles,generated:used.size});
}
build().catch(e=>{console.error(e); process.exitCode=1;});
