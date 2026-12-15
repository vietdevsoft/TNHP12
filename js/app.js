/* Giao diện và điều phối lượt ôn tập. Không cần mạng hay backend. */
(function () {
  'use strict';
  const Q = window.GDQPQuiz, S = window.GDQPStorage;
  const $ = (selector) => document.querySelector(selector);
  const screen = $('#screen'), dialog = $('#confirm-dialog');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const sentenceCase = (v) => v ? v[0] + v.slice(1).toLocaleLowerCase('vi') : '';
  const num = n => Number(n).toLocaleString('vi-VN');
  const duration = ms => {
    const t = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const h = Math.floor(t/3600), m = Math.floor(t/60)%60, s = t%60;
    return (h ? h+':' : '') + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
  };
  const date = ms => new Intl.DateTimeFormat('vi-VN', {dateStyle:'short',timeStyle:'short'}).format(new Date(ms));
  const choiceText = (q, letter) => q.choices.find(a => a.label === letter)?.text || '';
  const questionText = q => 'Câu ' + q.number + q.separator + ' ' + q.text;
  const settingsDefault = {scope:'1', selected:Q.lessons.map(l => l.id), shuffleQuestions:false, shuffleChoices:false, includeUnmarked:true};
  const rawSettings = S.read('settings', {});
  const settings = { ...settingsDefault, ...(rawSettings && typeof rawSettings==='object' ? rawSettings : {}) };
  if (!['1','2','all'].includes(settings.scope)) settings.scope='1';
  if (!Array.isArray(settings.selected)) settings.selected=settingsDefault.selected.slice();
  settings.selected = settings.selected.filter(id => Q.lessonById.has(id));
  let history = S.read('history', []);
  history = Array.isArray(history) ? history.filter(s => Q.validSession(s) && s.completedAt && Q.summarize(s).answered===s.items.length) : [];
  let session = S.read('session', null);
  if (!Q.validSession(session) || session.completedAt || history.some(s => s.id===session.id)) session=null;
  let current = 'home', result = null, weakFilter = 'unresolved', historyFilter = 'all';
  let runningSince = null, advanceTimer = null, dialogCallback = null;
  const stats = () => Q.aggregate(history);
  const saveSettings = () => S.write('settings', settings);
  const elapsed = () => !session ? 0 : Number(session.elapsedMs || 0) + (runningSince === null ? 0 : Date.now()-runningSince);
  const saveSession = () => {
    if (!session) return;
    // Chỉ ghi ảnh chụp thời gian, không thay mốc thời gian đang chạy.
    S.write('session', {...session, elapsedMs:elapsed()});
  };
  const pause = () => {
    if (session && runningSince !== null) session.elapsedMs = elapsed();
    runningSince = null;
    clearTimeout(advanceTimer); advanceTimer=null;
    saveSession();
  };
  function updateStorageWarning() {
    const msg = $('#storage-warning');
    msg.hidden = S.available;
    msg.textContent = 'Trình duyệt không cho lưu dữ liệu cục bộ. Bạn vẫn có thể ôn tập, nhưng tiến độ có thể mất khi đóng trang.';
  }
  window.addEventListener('gdqp-storage-error', updateStorageWarning);
  function setTheme(theme) {
    const actual = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = actual;
    $('#theme-symbol').textContent = actual === 'dark' ? '☀' : '☾';
    $('#theme-label').textContent = actual === 'dark' ? 'Chế độ sáng' : 'Chế độ tối';
    $('[data-action="theme"]').setAttribute('aria-label', 'Bật ' + $('#theme-label').textContent.toLocaleLowerCase('vi'));
    S.write('theme', actual);
  }
  setTheme(S.read('theme', window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  function setNav() {
    const active = current==='quiz' || current==='result' ? (current==='result' && historyFilter==='view' ? 'history':'home') : current;
    document.querySelectorAll('.nav-item').forEach(b => {
      if (b.dataset.nav === active) b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    });
  }
  function focusMain() {
    window.scrollTo(0,0);
    const h = screen.querySelector('h1');
    if (h) { h.tabIndex=-1; h.focus({preventScroll:true}); }
  }
  function render(focus=true) {
    setNav();
    if(current==='home') renderHome();
    else if(current==='quiz') renderQuiz();
    else if(current==='result') renderResult();
    else if(current==='history') renderHistory();
    else if(current==='weak') renderWeak();
    updateStorageWarning();
    if(focus) focusMain();
  }
  function confirmAction(title, description, label, callback) {
    $('#dialog-title').textContent=title; $('#dialog-desc').textContent=description;
    $('#dialog-confirm').textContent=label; dialogCallback=callback;
    clearTimeout(advanceTimer); advanceTimer=null;
    dialog.showModal();
  }
  dialog.addEventListener('close', () => { dialogCallback=null; if(current==='quiz') scheduleAdvance(); });
  function navTo(next) {
    if (current==='quiz') {
      confirmAction('Tạm dừng lượt ôn tập?', 'Tiến độ sẽ được lưu. Bạn có thể tiếp tục từ trang chủ bất cứ lúc nào.', 'Lưu và thoát', () => {
        pause(); current=next; historyFilter='all'; render();
      });
    } else { current=next; historyFilter='all'; render(); }
  }
  function scopeLessons() { return Q.lessons.filter(l => settings.scope==='all' || String(l.course)===settings.scope); }
  function chosenLessons() { return scopeLessons().filter(l => settings.selected.includes(l.id)); }
  function chosenQuestions() { return chosenLessons().flatMap(l => l.questions).filter(q => settings.includeUnmarked || q.correct!==null); }
  const totalUnmarked = Q.questions.filter(q=>q.correct===null).length;
  function pageHead(title, desc) { return '<header class="page-head"><div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div></header>'; }
  function kpi(value,label,extraClass='') { return '<div class="kpi '+extraClass+'"><strong>'+esc(value)+'</strong><span>'+esc(label)+'</span></div>'; }
  function toggleSetting(key,title,description) {
    return '<label class="setting"><span><strong>'+esc(title)+'</strong><small>'+esc(description)+'</small></span><input id="setting-'+key+'" type="checkbox" class="switch" data-setting="'+key+'" '+(settings[key]?'checked':'')+'></label>';
  }
  function scopeCard(value,title,ls) {
    const count = ls.reduce((a,l)=>a+l.questions.length,0);
    return '<button type="button" class="scope" data-action="scope" data-scope="'+value+'" aria-pressed="'+(settings.scope===value)+'"><span class="scope-check" aria-hidden="true">'+(settings.scope===value?'✓':'')+'</span><span class="scope-title">'+title+'</span><span class="scope-sub">'+ls.length+' bài · '+count+' câu</span></button>';
  }
  function renderHome() {
    const agg=stats();
    const mastered=[...agg.lessonStats.values()].reduce((t,l)=>t+l.mastered.size,0);
    const selected=chosenLessons(), qs=chosenQuestions(), unmarked=qs.filter(q=>q.correct===null).length;
    const visible=scopeLessons();
    const allChosen=visible.every(l=>settings.selected.includes(l.id));
    const resume=session ? '<section class="resume"><div><h2>Lượt ôn tập chưa hoàn thành</h2><p>'+esc(session.title)+' · Đã trả lời '+Q.summarize(session).answered+'/'+session.items.length+' câu</p></div><button class="btn primary" data-action="resume">Tiếp tục ôn tập <span aria-hidden="true">→</span></button></section>' : '';
    screen.innerHTML = pageHead('Ôn tập GDQP&AN','Chọn học phần và bài học để bắt đầu luyện tập theo mục tiêu của bạn.') +
      resume + '<div class="kpi-grid" aria-label="Tổng quan">'+kpi(Q.questions.length,'Câu hỏi trong đề cương')+kpi(Q.lessons.length,'Bài học')+kpi(mastered+'/'+(Q.questions.length-totalUnmarked),'Câu đúng gần nhất')+'</div>'+
      '<section aria-labelledby="scope-title"><div class="section-head"><h2 id="scope-title">Học phần</h2></div><div class="scope-grid">'+
      scopeCard('1','Học phần 1',Q.lessons.filter(l=>l.course===1))+scopeCard('2','Học phần 2',Q.lessons.filter(l=>l.course===2))+scopeCard('all','Tất cả học phần',Q.lessons)+'</div></section>'+
      '<div class="layout-grid"><section class="panel lessons" aria-labelledby="lesson-title"><div class="section-head"><div><h2 id="lesson-title">Chọn bài học</h2><p>'+selected.length+'/'+visible.length+' bài đã chọn</p></div><div class="text-actions"><button class="text-btn" data-action="select-all" '+(allChosen?'disabled':'')+'>Chọn tất cả</button><button class="text-btn" data-action="deselect-all" '+(!selected.length?'disabled':'')+'>Bỏ chọn</button></div></div>'+
      '<div class="lesson-grid">'+visible.map(l=>{
        const checked=settings.selected.includes(l.id), un=l.questions.filter(q=>q.correct===null).length;
        return '<label class="lesson '+(checked?'selected':'')+'"><input id="lesson-'+l.id+'" type="checkbox" data-lesson="'+l.id+'" '+(checked?'checked':'')+'><span><span class="lesson-key">'+(settings.scope==='all'?'HP'+l.course+' · ':'')+'Bài '+l.number+'</span><span class="lesson-title">'+esc(sentenceCase(l.title))+'</span>'+(un?'<span class="small muted">'+un+' câu chưa có đáp án</span>':'')+'</span><span class="lesson-count">'+l.questions.length+' câu</span></label>';
      }).join('')+'</div></section>'+
      '<aside class="panel settings" aria-labelledby="settings-title"><h2 id="settings-title">Tùy chọn ôn tập</h2><div class="setting-list">'+
      toggleSetting('shuffleQuestions','Xáo trộn câu hỏi','Đổi thứ tự câu mỗi lượt.')+
      toggleSetting('shuffleChoices','Xáo trộn phương án','Giữ ký hiệu A–D gốc để không đổi nghĩa.')+
      toggleSetting('includeUnmarked','Gồm câu chưa có đáp án','Có '+totalUnmarked+' câu chưa đánh dấu, không tính điểm.')+
      '</div><hr class="rule"><div class="settings-bottom"><div><div class="selected-count"><strong>'+qs.length+'</strong><span>câu đã chọn</span></div><p class="small muted">'+(qs.length-unmarked)+' câu có đáp án'+(unmarked?' · '+unmarked+' chưa có đáp án':'')+'</p></div>'+
      '<button class="btn primary full start-button" data-action="start" '+(!qs.length?'disabled':'')+'>Bắt đầu ôn tập <span aria-hidden="true">→</span></button></div></aside></div>';
  }
  function titleForSelection() {
    const ls=chosenLessons();
    return ls.length===1?'HP'+ls[0].course+' · Bài '+ls[0].number: (settings.scope==='all'?'Tất cả học phần':'Học phần '+settings.scope)+' · '+ls.length+' bài';
  }
  function begin(ids, options) {
    if (!ids.length) return;
    const launch=()=>{
      pause();
      session=Q.newSession(ids,options); if(!session.items.length)return;
      current='quiz'; runningSince=Date.now(); saveSession(); render(); scheduleAdvance();
    };
    if (session) confirmAction('Bắt đầu lượt mới?', 'Lượt chưa hoàn thành hiện tại sẽ được thay bằng lượt mới. Lịch sử đã hoàn thành không bị ảnh hưởng.', 'Bắt đầu lượt mới', launch);
    else launch();
  }
  function resume() {
    if (!session) return; current='quiz'; runningSince=Date.now(); render(); scheduleAdvance();
  }
  function renderQuiz() {
    if(!session) { current='home'; renderHome(); return; }
    const item=session.items[session.index], q=Q.questionById.get(item.id), a=session.answers[item.id];
    const s=Q.summarize(session), progress=Math.round(s.answered/s.total*100);
    const status=a ? a.verdict : '';
    screen.innerHTML='<div class="quiz-wrap"><header class="quiz-top"><h1>'+esc(session.title)+'</h1><button class="btn secondary" data-action="exit">Thoát lượt ôn tập</button></header>'+
      '<section class="panel progress-panel" aria-label="Tiến độ"><div class="progress-header"><span>Câu '+(session.index+1)+' / '+s.total+'</span><span>'+progress+'% hoàn thành</span></div><div class="progress-bar" role="progressbar" aria-label="Đã trả lời" aria-valuemin="0" aria-valuemax="'+s.total+'" aria-valuenow="'+s.answered+'"><span style="width:'+progress+'%"></span></div>'+
      '<div class="progress-stats"><span class="good-text">✓ '+s.correct+' đúng</span><span class="bad-text">× '+s.wrong+' sai</span>'+(s.ungraded?'<span class="muted">• '+s.ungraded+' chưa chấm</span>':'')+'<span class="clock" id="clock" aria-label="Thời gian">'+duration(elapsed())+'</span></div></section>'+
      '<article class="panel question-card" aria-labelledby="question-title"><div class="question-meta"><span class="pill">Học phần '+q.course+' · Bài '+q.lessonNumber+'</span><span class="pill">Câu gốc '+q.number+'</span>'+(q.correct===null?'<span class="pill warn">Chưa có đáp án</span>':'')+'</div><h2 id="question-title" tabindex="-1" class="question-title">'+esc(questionText(q))+'</h2>'+
      (q.correct===null&&!a?'<div class="notice warning">Đề cương chưa đánh dấu đáp án của câu này. Bạn có thể chọn để luyện tập; câu này không tính vào tỷ lệ chính xác.</div>':'')+
      '<div class="choices" aria-label="Phương án trả lời">'+item.order.map(label=>{
        const isPicked=a&&a.choice===label, isCorrect=a&&q.correct===label;
        const css = !a?'':isCorrect?'correct':isPicked?(status==='wrong'?'wrong':'neutral'):'inactive';
        const symbol=isCorrect?'✓':isPicked?(status==='wrong'?'×':'•'):'';
        const description=isCorrect?' — đáp án đúng':isPicked?(status==='wrong'?' — bạn chọn, sai':' — bạn chọn, chưa chấm'):'';
        return '<button class="choice '+css+'" data-action="answer" data-choice="'+label+'" '+(a?'disabled':'')+' aria-label="'+esc(label+'. '+choiceText(q,label)+description)+'"><span class="letter" aria-hidden="true">'+label+'</span><span class="answer-text">'+esc(choiceText(q,label))+'</span><span class="answer-icon" aria-hidden="true">'+symbol+'</span></button>';
      }).join('')+'</div>'+
      (a?'<div class="feedback '+status+'" role="status"><div><strong>'+(status==='correct'?'✓ Chính xác!':status==='wrong'?'× Chưa chính xác':'Đã ghi nhận lựa chọn')+'</strong><p>'+
        (status==='correct'?(session.index===s.total-1?'Đang mở kết quả…':'Đang chuyển sang câu tiếp theo…'):status==='wrong'?'Đáp án đúng: '+esc(q.correct+'. '+choiceText(q,q.correct)):'Chưa có đáp án trong đề cương, nên câu này không được chấm.')+
        '</p></div>'+(status!=='correct'?'<button class="btn primary" data-action="next">'+(session.index===s.total-1?'Xem kết quả':'Câu tiếp theo')+' <span aria-hidden="true">→</span></button>':'')+'</div>':'')+'</article>'+
      '<p class="quiz-foot">Bạn có thể dùng phím A, B, C, D để chọn đáp án.</p></div>';
  }
  function scheduleAdvance() {
    clearTimeout(advanceTimer);
    if (!session || current!=='quiz' || document.hidden || dialog.open) return;
    const a=session.answers[session.items[session.index].id];
    if(a?.verdict==='correct') advanceTimer=setTimeout(next,900);
  }
  function answer(label) {
    if(current!=='quiz'||!session) return;
    const a=Q.record(session,label);
    if (!a) return;
    saveSession(); renderQuiz(); scheduleAdvance();
    if (a.verdict!=='correct') screen.querySelector('[data-action="next"]')?.focus({preventScroll:true});
    else screen.querySelector('.feedback')?.setAttribute('tabindex','-1');
  }
  function next() {
    clearTimeout(advanceTimer); advanceTimer=null;
    if(current!=='quiz'||!session) return;
    const step=Q.advance(session);
    if(step==='blocked') return;
    if(step==='complete') {
      pause(); session.completedAt=Date.now();
      if(!history.some(h=>h.id===session.id)) { history.unshift(session); S.write('history',history); }
      result=session; session=null; S.remove('session'); current='result'; historyFilter='all'; render();
    } else {
      saveSession(); renderQuiz(); window.scrollTo(0,0); $('#question-title').focus({preventScroll:true});
    }
  }
  function reviewCard(q,a,extra='') {
    const origin='HP'+q.course+' · Bài '+q.lessonNumber+' · Câu '+q.number;
    const wrong=a.verdict==='wrong';
    return '<article class="panel review-card"><div class="meta">'+esc(origin)+extra+'</div><h3>'+esc(q.text)+'</h3><div class="review-answer '+(wrong?'bad':'warn')+'"><strong>Bạn chọn:</strong> '+esc(a.choice+'. '+choiceText(q,a.choice))+'</div>'+
      (q.correct!==null?'<div class="review-answer good"><strong>Đáp án đúng:</strong> '+esc(q.correct+'. '+choiceText(q,q.correct))+'</div>':'<div class="review-answer warn">Chưa có đáp án đánh dấu trong đề cương.</div>')+'</article>';
  }
  function renderResult() {
    if(!result) { current='home'; return renderHome(); }
    const s=Q.summarize(result), wrong=result.items.filter(i=>result.answers[i.id]?.verdict==='wrong'), un=result.items.filter(i=>result.answers[i.id]?.verdict==='ungraded');
    const heading= s.scored===0?'Hoàn thành lượt ôn tập':s.accuracy===100?'Rất tốt! Bạn đã trả lời đúng tất cả câu có đáp án.':'Hoàn thành lượt ôn tập!';
    screen.innerHTML='<div class="quiz-wrap">'+pageHead('Kết quả ôn tập',result.title+' · '+date(result.completedAt))+
      '<section class="panel result-hero"><div class="ring" style="--pct:'+(s.accuracy??0)+'"><div><strong>'+(s.accuracy===null?'—':s.accuracy+'%')+'</strong><small>Độ chính xác</small></div></div><div class="result-copy"><h2>'+esc(heading)+'</h2><p>'+(s.scored?num(s.correct)+'/'+num(s.scored)+' câu có đáp án được trả lời đúng.':'Lượt này không có câu nào được đánh dấu đáp án.')+(s.ungraded?' '+s.ungraded+' câu chưa chấm không tính vào tỷ lệ.':'')+'</p></div></section>'+
      '<div class="result-metrics">'+kpi(s.total,'Tổng số câu')+kpi(s.correct,'Trả lời đúng')+kpi(s.wrong,'Trả lời sai')+kpi(duration(result.elapsedMs),'Thời gian')+'</div>'+
      '<div class="result-actions"><button class="btn primary" data-action="retry-wrong" '+(!wrong.length?'disabled':'')+'>Làm lại '+wrong.length+' câu sai</button><button class="btn secondary" data-action="retry-all">Làm lại toàn bộ</button><button class="btn secondary" data-action="choose-lessons">Chọn bài học khác</button><button class="btn secondary" data-nav="home">Về trang chủ</button></div>'+
      '<div class="section-head"><h2>Câu trả lời sai ('+s.wrong+')</h2></div>'+
      (wrong.length?'<div class="review-list">'+wrong.map(i=>reviewCard(Q.questionById.get(i.id),result.answers[i.id])).join('')+'</div>':'<div class="panel empty"><p>Không có câu trả lời sai trong lượt này.</p></div>')+
      (un.length?'<div class="section-head" style="margin-top:24px"><h2>Câu chưa chấm ('+un.length+')</h2></div><div class="review-list">'+un.map(i=>reviewCard(Q.questionById.get(i.id),result.answers[i.id])).join('')+'</div>':'')+'</div>';
  }
  function renderHistory() {
    const agg=stats(), allScore=history.reduce((t,s)=>{const x=Q.summarize(s);t.correct+=x.correct;t.wrong+=x.wrong;t.total+=x.total;return t;},{correct:0,wrong:0,total:0});
    const filter=historyFilter==='1'||historyFilter==='2'?historyFilter:'all';
    const shown=Q.lessons.filter(l=>filter==='all'||String(l.course)===filter);
    screen.innerHTML=pageHead('Lịch sử ôn tập','Theo dõi các lượt đã hoàn thành và kết quả theo từng bài học.')+
      '<div class="kpi-grid">'+kpi(history.length,'Lượt hoàn thành')+kpi(allScore.total,'Lượt câu đã trả lời')+kpi(allScore.correct+allScore.wrong?Math.round(allScore.correct/(allScore.correct+allScore.wrong)*100)+'%':'—','Tỷ lệ chính xác')+'</div>'+
      '<div class="section-head"><h2>Các lượt ôn tập</h2></div>'+
      (history.length?'<div class="history-list">'+history.map(h=>{
        const s=Q.summarize(h);
        return '<article class="panel history-card"><div><h3>'+esc(h.title)+'</h3><p>'+date(h.completedAt)+' · '+s.total+' câu · '+s.correct+' đúng · '+s.wrong+' sai'+(s.ungraded?' · '+s.ungraded+' chưa chấm':'')+' · '+duration(h.elapsedMs)+'</p></div><div class="history-right"><span class="history-score">'+(s.accuracy===null?'—':s.accuracy+'%')+'</span><button class="btn secondary" data-action="view-result" data-id="'+esc(h.id)+'">Xem kết quả</button></div></article>';
      }).join('')+'</div>':'<div class="panel empty" style="margin-bottom:26px"><h2>Chưa có lượt ôn tập nào</h2><p>Hoàn thành một lượt để xem thống kê tại đây.</p><button class="btn primary" data-nav="home">Bắt đầu ôn tập</button></div>')+
      '<div class="section-head"><div><h2>Thống kê theo học phần và bài học</h2><p>Tính từ các lượt đã hoàn thành.</p></div></div><div class="filter-row">'+['all','1','2'].map(v=>'<button class="btn secondary" aria-pressed="'+(filter===v)+'" data-action="history-filter" data-filter="'+v+'">'+(v==='all'?'Tất cả':'Học phần '+v)+'</button>').join('')+'</div>'+
      '<div class="stats-grid">'+(filter==='all'?Q.courses:Q.courses.filter(c=>String(c.id)===filter)).map(c=>{
        const ls=Q.lessons.filter(l=>l.course===c.id), st=ls.map(l=>agg.lessonStats.get(l.id));
        const mastered=st.reduce((sum,x)=>sum+x.mastered.size,0), scored=ls.flatMap(l=>l.questions).filter(q=>q.correct!==null).length, total=st.reduce((sum,x)=>sum+x.correct+x.wrong,0), correct=st.reduce((sum,x)=>sum+x.correct,0);
        return '<article class="panel stats-card"><h3>'+esc(c.name)+'</h3><p>'+mastered+'/'+scored+' câu đúng gần nhất · '+(total?Math.round(correct/total*100)+'% chính xác':'Chưa ôn tập')+'</p><div class="progress-bar" role="progressbar" aria-label="Câu đúng gần nhất" aria-valuemin="0" aria-valuemax="'+scored+'" aria-valuenow="'+mastered+'"><span style="width:'+Math.round(mastered/scored*100)+'%"></span></div></article>';
      }).join('')+'</div><div class="stats-grid">'+shown.map(l=>{
        const x=agg.lessonStats.get(l.id), scored=l.questions.filter(q=>q.correct!==null).length, attempts=x.correct+x.wrong;
        return '<article class="panel stats-card"><span class="small muted">HP'+l.course+' · Bài '+l.number+'</span><h3>'+esc(sentenceCase(l.title))+'</h3><p>'+x.mastered.size+'/'+scored+' câu đúng gần nhất · '+(attempts?Math.round(x.correct/attempts*100)+'% chính xác':'Chưa ôn tập')+'</p><div class="progress-bar" role="progressbar" aria-label="Câu đúng gần nhất" aria-valuemin="0" aria-valuemax="'+scored+'" aria-valuenow="'+x.mastered.size+'"><span style="width:'+(scored?Math.round(x.mastered.size/scored*100):0)+'%"></span></div><p>'+x.correct+' lượt đúng · '+x.wrong+' lượt sai'+(x.ungraded?' · '+x.ungraded+' chưa chấm':'')+'</p></article>';
      }).join('')+'</div>';
  }
  function weakList() {
    const all=stats().mistakes;
    return weakFilter==='all'?all:all.filter(m=>m.latest==='wrong');
  }
  function renderWeak() {
    const all=stats().mistakes, unresolved=all.filter(m=>m.latest==='wrong'), list=weakList();
    screen.innerHTML=pageHead('Câu hay sai','Ôn lại những câu từng trả lời sai, ưu tiên câu có số lần sai nhiều nhất.')+
      '<div class="kpi-grid">'+kpi(all.length,'Câu từng trả lời sai')+kpi(unresolved.length,'Cần ôn lại')+kpi(all.length-unresolved.length,'Đã trả lời đúng lần gần nhất')+'</div>'+
      '<div class="section-head"><div class="filter-row" style="margin:0"><button class="btn secondary" data-action="weak-filter" data-filter="unresolved" aria-pressed="'+(weakFilter==='unresolved')+'">Cần ôn lại ('+unresolved.length+')</button><button class="btn secondary" data-action="weak-filter" data-filter="all" aria-pressed="'+(weakFilter==='all')+'">Từng sai ('+all.length+')</button></div><button class="btn primary" data-action="retry-weak" '+(!list.length?'disabled':'')+'>Luyện '+list.length+' câu</button></div>'+
      (list.length?'<div class="review-list">'+list.map(m=>{const q=Q.questionById.get(m.id);return '<article class="panel review-card"><div class="meta"><span>HP'+q.course+' · Bài '+q.lessonNumber+' · Câu '+q.number+'</span><span class="pill bad">Sai '+m.wrong+' lần</span>'+(m.latest==='correct'?'<span class="pill good">Đúng gần nhất</span>':'')+'</div><h3>'+esc(q.text)+'</h3><div class="review-answer good"><strong>Đáp án đúng:</strong> '+esc(q.correct+'. '+choiceText(q,q.correct))+'</div></article>'}).join('')+'</div>':'<div class="panel empty"><h2>'+(all.length?'Bạn đã trả lời đúng các câu từng sai ở lượt gần nhất.':'Chưa có câu sai được ghi nhận.')+'</h2><p>Danh sách được cập nhật sau mỗi lượt ôn tập hoàn thành.</p><button class="btn primary" data-nav="home">Ôn tập thêm</button></div>');
  }
  document.addEventListener('click', e => {
    const nav=e.target.closest('[data-nav]');
    if(nav) { e.preventDefault(); navTo(nav.dataset.nav); return; }
    const b=e.target.closest('[data-action]');
    if(!b || b.disabled) return;
    switch(b.dataset.action) {
      case 'theme':setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');break;
      case 'scope':settings.scope=b.dataset.scope;saveSettings();render(false);screen.querySelector('[data-scope="'+settings.scope+'"]')?.focus({preventScroll:true});break;
      case 'select-all': settings.selected=[...new Set([...settings.selected,...scopeLessons().map(l=>l.id)])];saveSettings();render(false);break;
      case 'deselect-all': settings.selected=settings.selected.filter(id=>!scopeLessons().some(l=>l.id===id));saveSettings();render(false);break;
      case 'start':begin(chosenQuestions().map(q=>q.id),{...settings,title:titleForSelection()});break;
      case 'resume':resume();break;
      case 'choose-lessons':current='home'; historyFilter='all';render(false);$('#lesson-title').tabIndex=-1;$('#lesson-title').focus();$('#lesson-title').scrollIntoView({block:'start'});break;
      case 'exit':navTo('home');break;
      case 'answer':answer(b.dataset.choice);break;
      case 'next':next();break;
      case 'retry-all':if(result)begin(result.items.map(i=>i.id),{...result.options,title:result.title});break;
      case 'retry-wrong':if(result)begin(result.items.filter(i=>result.answers[i.id]?.verdict==='wrong').map(i=>i.id),{...result.options,title:'Ôn lại câu sai'});break;
      case 'view-result':result=history.find(h=>h.id===b.dataset.id);if(result){current='result';historyFilter='view';render()}break;
      case 'history-filter':historyFilter=b.dataset.filter;render(false);break;
      case 'weak-filter':weakFilter=b.dataset.filter;render(false);break;
      case 'retry-weak':begin(weakList().map(m=>m.id),{...settings,title:'Ôn tập câu hay sai'});break;
      case 'cancel-dialog':dialog.close();break;
      case 'confirm-dialog':{const cb=dialogCallback;dialogCallback=null;dialog.close();if(cb)cb();break;}
    }
  });
  document.addEventListener('change', e => {
    const t=e.target;
    if(t.dataset.lesson) {
      if(t.checked)settings.selected=[...new Set([...settings.selected,t.dataset.lesson])];
      else settings.selected=settings.selected.filter(id=>id!==t.dataset.lesson);
      saveSettings();const id=t.id;render(false);document.getElementById(id)?.focus({preventScroll:true});
    } else if(t.dataset.setting && ['shuffleQuestions','shuffleChoices','includeUnmarked'].includes(t.dataset.setting)) {
      settings[t.dataset.setting]=t.checked;saveSettings();const id=t.id;render(false);document.getElementById(id)?.focus({preventScroll:true});
    }
  });
  document.addEventListener('keydown', e=>{
    if(current!=='quiz'||dialog.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
    const key=e.key.toUpperCase();if(Q.labels.includes(key)){e.preventDefault();answer(key)}
  });
  document.addEventListener('visibilitychange', ()=>{
    if(current!=='quiz'||!session)return;
    if(document.hidden)pause();
    else { runningSince=Date.now();scheduleAdvance(); }
  });
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', e=>{if(e.persisted&&current==='quiz'&&session&&!document.hidden){runningSince=Date.now();scheduleAdvance()}});
  setInterval(()=>{
    if(current==='quiz'&&session&&runningSince!==null){const c=$('#clock');if(c)c.textContent=duration(elapsed());}
  },1000);
  setInterval(()=>{if(current==='quiz'&&session&&runningSince!==null)saveSession()},5000);
  render(false);
})();
