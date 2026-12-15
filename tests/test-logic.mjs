// Kiểm tra logic trên Node.js và mô phỏng sự kiện giao diện (không phải kiểm thử trình duyệt thật).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';
const data=new Map(), scripts=['questions','storage','quiz','app'];
const read=name=>fs.readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8');
function makeApp() {
  const docListeners={},winListeners={},nodes=new Map();
  let timers=new Map(), tick=0, pageHtml='';
  const node=(id)=>{
    if(!nodes.has(id)) nodes.set(id,{
      id, dataset:{}, style:{}, hidden:false, open:false, textContent:'',
      focus(){}, scrollIntoView(){}, setAttribute(k,v){this[k]=v}, removeAttribute(k){delete this[k]},
      showModal(){this.open=true}, close(){this.open=false;this.closeHandler?.()},
      addEventListener(k,cb){if(k==='close')this.closeHandler=cb},
      querySelector(){return node('query')}
    });
    return nodes.get(id);
  };
  const screen=node('#screen');
  Object.defineProperty(screen,'innerHTML',{get:()=>pageHtml,set:v=>pageHtml=v});
  const nav=['home','history','weak'].map(x=>({...node('nav-'+x),dataset:{nav:x}}));
  const document={
    documentElement:{dataset:{}},hidden:false,
    querySelector:sel=>node(sel),
    querySelectorAll:sel=>sel==='.nav-item'?nav:[],
    getElementById:id=>node('#'+id),
    addEventListener:(k,cb)=>docListeners[k]=cb,
  };
  const window={crypto:{randomUUID},matchMedia:()=>({matches:false}),
    scrollTo(){},addEventListener:(k,cb)=>winListeners[k]=cb,
    dispatchEvent:e=>winListeners[e.type]?.(e)
  };
  const context={window,document,crypto:window.crypto,Event:class{constructor(type){this.type=type}},
    localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
    setInterval(){},setTimeout(cb){timers.set(++tick,cb);return tick},clearTimeout:id=>timers.delete(id),
    console
  };
  vm.createContext(context);
  scripts.forEach(name=>vm.runInContext(read(name),context,{filename:name+'.js'}));
  function click(action,attrs={}) {
    const t={dataset:{action,...attrs},disabled:false,closest(s){return s==='[data-action]'?this:null}};
    docListeners.click({target:t,preventDefault(){}});
  }
  function navTo(nav) {
    docListeners.click({target:{dataset:{nav},closest:s=>s==='[data-nav]'?{dataset:{nav}}:null},preventDefault(){}});
  }
  function change(attr,key,checked,id='x') {
    docListeners.change({target:{dataset:{[attr]:key},checked,id}});
  }
  function runTimer(){const pending=[...timers.values()];timers.clear();pending.forEach(fn=>fn());}
  return {window, document, click, navTo, change, runTimer, get html(){return pageHtml}, pageHide:()=>winListeners.pagehide?.()};
}
let app=makeApp(); const contains=(substr)=>assert.ok(app.html.includes(substr),substr+' not rendered');
const count=(n)=>contains('<strong>'+n+'</strong><span>câu đã chọn');
count(300);app.click('scope',{scope:'2'});count(200);
app.click('scope',{scope:'all'});count(500);
app.change('setting','includeUnmarked',false);count(492);
app.change('setting','includeUnmarked',true);count(500);
app.click('scope',{scope:'1'});app.click('deselect-all');count(0);
app.change('lesson','hp1-b1',true);count(3);
app.change('setting','shuffleChoices',true);
app.click('start');contains('Câu 1 / 3');
app.click('answer',{choice:'B'});contains('✓ Chính xác!');app.runTimer();contains('Câu 2 / 3');
app.click('answer',{choice:'D'});contains('× Chưa chính xác');contains('choice correct');
app.click('answer',{choice:'A'});contains('× Chưa chính xác');
app.click('exit');assert.equal(app.document.querySelector('#confirm-dialog').open,true);
app.click('confirm-dialog');contains('Lượt ôn tập chưa hoàn thành');
app.pageHide();app=makeApp();contains('Đã trả lời 2/3 câu');app.click('resume');contains('Câu 2 / 3');contains('× Chưa chính xác');
app.click('next');contains('Câu 3 / 3');app.click('answer',{choice:'D'});app.runTimer();contains('Kết quả ôn tập');contains('67%');
app.click('retry-wrong');contains('Câu 1 / 1');app.click('answer',{choice:'A'});app.runTimer();contains('100%');
app.navTo('history');contains('Thống kê theo học phần và bài học');assert.equal((app.html.match(/history-card/g)||[]).length,2);
app.navTo('weak');contains('Bạn đã trả lời đúng các câu từng sai');app.click('weak-filter',{filter:'all'});contains('Sai 1 lần');
app.click('theme');assert.equal(app.document.documentElement.dataset.theme,'dark');
app=makeApp();assert.equal(app.document.documentElement.dataset.theme,'dark');
let Q=app.window.GDQPQuiz;const unmarked=Q.questions.find(q=>q.correct===null);
app.window.GDQPStorage.write('session', Q.newSession([unmarked.id],{title:'Kiểm thử câu chưa chấm'}));
app=makeApp();app.click('resume');contains('Chưa có đáp án');app.click('answer',{choice:'A'});contains('feedback ungraded');app.click('next');contains('không tính vào tỷ lệ');
Q=app.window.GDQPQuiz;
const all=Q.newSession(Q.questions.map(q=>q.id),{shuffleQuestions:true,shuffleChoices:true});
for(let i=0;i<all.items.length;i++){
 const q=Q.questionById.get(all.items[i].id);
 assert.equal(new Set(all.items[i].order).size,4);
 assert.ok(Q.record(all,q.correct||'A'));assert.equal(Q.record(all,'B'),null);
 assert.equal(Q.advance(all),i===499?'complete':'next');
}
assert.deepEqual(JSON.parse(JSON.stringify(Q.summarize(all))),{total:500,correct:492,wrong:0,ungraded:8,answered:500,scored:492,accuracy:100});
assert.equal(Q.validSession(all),true);
const wrong=Q.newSession(Q.questions.filter(q=>q.correct!==null).map(q=>q.id));
for(let i=0;i<wrong.items.length;i++){
 const q=Q.questionById.get(wrong.items[i].id);
 Q.record(wrong,Q.labels.find(l=>l!==q.correct));Q.advance(wrong);
}
assert.equal(Q.summarize(wrong).wrong,492);assert.equal(Q.summarize(wrong).accuracy,0);
console.log('PASS: Lọc bài, cài đặt, đúng/sai/chưa chấm, tự chuyển, lưu/khôi phục, luyện câu sai, lịch sử, theme và chấm toàn bộ 500 câu.');
