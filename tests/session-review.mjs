import assert from 'node:assert/strict';
import {SessionReview} from '../dist/session-review.mjs';
import {exampleRelease} from '../dist/motion-demo.mjs';

const report=new SessionReview('right');
for(let i=0;i<=90;i++)report.frame(1000*i/90);
report.pause();
for(let i=0;i<=90;i++)report.frame(8000+1000*i/90);
assert.match(report.report().info,/90 frames\/s · 0 intervals/);
assert.match(report.report().tip,/index trigger/);
const shot=exampleRelease({hand:'right',speed:6,arc:33,spin:-.5,tilt:18});
assert.ok(shot.fit.ms>=12&&shot.fit.ms<=66);
assert.ok(shot.fit.count>=3);
for(let i=0;i<11;i++){
 report.grips++;report.launches++;
 report.add({shot,gain:1,slick:i%2===1,zone:'short',result:'Short',spot:''});
}
const {title,info,tip,text}=report.report();
assert.equal(report.history.length,8);
assert.match(title,/Right hand · 11 grips · 11 launched · 11 finished/);
assert.match(tip,/one speed setting higher/);
assert.match(text,/Throw 11/);assert.match(text,/Throw 4 /);assert.doesNotMatch(text,/Throw 3 /);
assert.match(text,/6.0 m\/s hand/);assert.match(text,/-0.5 rps/);
assert.match(text,/18° backload/);assert.match(text,/samples in/);
assert.doesNotMatch(text,/controller|[xyz]:|motion|pose|\[object/);
report.retry('Tracking lost');report.gaps++;
report.grips+=2;report.launches++;report.frame(9100);
assert.match(report.report().info,/1 tracking pause ·/);
assert.match(report.report().info,/1 interval over/);
assert.match(report.report().info,/Tracking lost ×1/);
assert.match(report.report().info,/Exited during flight ×1/);
assert.match(report.report().tip,/shorter backswing/);
const fresh=new SessionReview('left');
assert.doesNotMatch(fresh.report().text,/hand · 11|Throw 11|Tracking lost/);
console.log('Session frame estimate, pauses, interruptions, retry advice and eight-throw history passed.');
