// Kiểm tra độc lập dữ liệu đã nhập với Markdown gốc. Không cần cài thư viện.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const context={window:{}};
vm.runInNewContext(read('js/questions.js'),context);
let total=0, marked=0;
for(const course of context.window.GDQP_DATA) {
  const source=read('data/hoc-phan-'+course.id+'.md');
  const sections=source.split(/^##\s+Bài\s+/gim).slice(1);
  assert.equal(sections.length,course.lessons.length);
  for(let i=0;i<sections.length;i++) {
    const lesson=course.lessons[i], lines=sections[i].split(/\r?\n/);
    const title=lines.shift().match(/^(\d+):\s*(.*)$/);
    assert.equal(lesson.number,Number(title[1]));
    assert.equal(lesson.title,title[2].trim());
    const blocks=lines.join('\n').trim().split(/(?=^Câu\s+\d+\s*[:.])/m).filter(x=>x.trim());
    assert.equal(blocks.length,lesson.questions.length);
    blocks.forEach((block,j)=>{
      const [head,...opts]=block.trim().split(/\r?\n/).filter(x=>x.trim());
      const q=lesson.questions[j],m=head.trim().match(/^Câu\s+(\d+)\s*([:.])\s*(.*)$/);
      assert.equal(q.number,Number(m[1]));
      assert.equal(q.separator,m[2]);
      assert.equal(q.text,m[3]);
      assert.equal(opts.length,4);
      let correct=null;
      opts.forEach((opt,k)=>{
        const line=opt.trim(), isCorrect=line.startsWith('<mark>');
        const stripped=line.replace(/^<mark>/,'').replace(/<\/mark>$/,'');
        const a=stripped.match(/^([A-D])\.\s*(.*)$/);
        assert.equal(q.choices[k].label,a[1]);
        assert.equal(q.choices[k].text,a[2]);
        if(isCorrect){assert.equal(correct,null);correct=a[1];}
      });
      assert.equal(q.correct,correct);
      total++;if(correct)marked++;
    });
  }
}
assert.equal(total,500);assert.equal(marked,492);
console.log('PASS: 500 câu, 2.000 phương án, 492 đáp án và 8 câu chưa đánh dấu khớp Markdown gốc.');
