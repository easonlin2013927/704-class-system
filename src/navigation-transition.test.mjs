import {test} from 'node:test';
import assert from 'node:assert/strict';
import {navigationTransition} from './navigation-transition.js';
const from={x:12,y:100,width:200,height:44},target={x:12,y:160,width:200,height:44};
test('glass selection shares geometry across visible navigation groups and settles after a bounded stretch',()=>{
 const motion=navigationTransition(from,target,{liquid:true,canMove:true,sameRegion:false});
 assert.equal(motion.frames.length,3);
 assert.equal(motion.frames[0].transform,'translate(0px,-60px) scale(1,1)');
 assert.equal(motion.frames[2].transform,'none');
 assert.ok(motion.options.duration>=350&&motion.options.duration<=500);
 assert.ok(!motion.frames.some(frame=>JSON.stringify(frame).includes('Infinity')));
});
test('offscreen selection materializes locally and the default style keeps its existing transition',()=>{
 const offscreen=navigationTransition(from,target,{liquid:true,canMove:false,sameRegion:true});
 assert.deepEqual(offscreen.frames,[{opacity:0},{opacity:1}]);
 const ordinary=navigationTransition(from,target,{liquid:false,canMove:true,sameRegion:false});
 assert.deepEqual(ordinary.frames,[{opacity:0},{opacity:1}]);assert.equal(ordinary.options.duration,220);
});
