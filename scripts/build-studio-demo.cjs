const fs=require('node:fs');
const d=require('../public/guide-course/en.json');
const seed=d.scenes[0].content.canvas;
const agents=d.stage.generatedAgentConfigs;
const id='motion-'+require('node:crypto').randomUUID().slice(0,10),now=Date.now();
const title='Ahead or faster?';
const stage={...d.stage,id,name:title,description:'A physics classroom with two rovers, a live experiment and a transfer quiz.',createdAt:now,updatedAt:now};
let seq=0;
function text(value,x,y,w,size,color='#f1f6ff',bold=true){
return {id:'word'+ ++seq,type:'text',left:x,top:y,width:w,height:size*1.6,rotate:0,content:`<p style="font-size:${size}px;color:${color};font-weight:${bold?'bold':'normal'};text-align:left;">${value}</p>`,defaultFontName:'Arial',defaultColor:color,lineHeight:1.22,vAlign:'top'}}
function rect(x,y,w,h,c){
 return {id:'shape'+ ++seq,type:'shape',left:x,top:y,width:w,height:h,rotate:0,viewBox:[w,h],path:`M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`,fixedRatio:false,fill:c}
}
const mint='#85f5d5',orange='#ffb37e',dim='#b9cae4';
function slide(n,tag,heading,caption,els){
return {type:'slide',canvas:{...seed,id:'slide-'+n,background:{type:'solid',color:'#112340'},elements:[text('COGNIFY AI    /    '+tag,52,42,740,18,mint),text('0'+n,895,40,65,21,dim),text(heading,50,102,915,48),text(caption,52,179,900,23,dim,false),...els]}}}
const line=(name,x,y,w,color,label)=>[text(name,54,y-12,100,20,color),rect(x,y,w,7,color),rect(x+w-6,y-9,23,24,color),text(label,x+w+35,y-12,200,21,color)];
const speech=(text,i=0)=>({id:'say'+ ++seq,type:'speech',text,agentId:agents[i].id});
const scenes=[];
function add(title,content,actions){
const order=scenes.length+1;scenes.push({id:id+'-'+order,stageId:id,type:content.type,title,order,content,actions,createdAt:now,updatedAt:now})}
add('Ahead or faster?',slide(1,'PHYSICS     /     PREDICT','Who is faster at six seconds?','Two rovers. One head start. Make a prediction before they move.',[
...line('Atlas',175,292,284,mint,'12 metres'),...line('Pip',175,382,426,orange,'18 metres'),
text('What else would you need to know?',52,473,888,27)]),[speech('Pip is ahead. Does that mean Pip is faster?'),speech('I think Pip is faster because it has travelled farther.',1),speech('What if it started ahead?',2)]);
add('The rover experiment',{type:'interactive',url:'',html:fs.readFileSync('devpost/studio/Rover-Race.html','utf8')},[speech('Start the clock. Watch the gap between the rovers. Swap the head start and repeat.')]);
add('One second of evidence',slide(3,'PHYSICS     /     EXPLAIN','Same position. Different speeds.','At twelve seconds, both rovers reach the 24 metre mark.',[
rect(52,255,430,180,'#203b56'),rect(502,255,440,180,'#283851'),text('ATLAS     /     ONE SECOND',75,282,390,16,mint),text('PIP     /     ONE SECOND',525,282,390,16,orange),text('24 → 26 m',75,328,380,42),text('24 → 25 m',525,328,380,42),text('Speed = change in distance ÷ elapsed time',52,476,898,26,mint)]),[speech('At the crossing, the positions match. Advance one second.'),speech('Atlas gained two metres. Pip only gained one.',2)]);
add('Apply it to water tanks',{type:'quiz',questions:[{id:'transfer',type:'single',answer:['B'],points:10,options:[{label:'Tank A, because it holds more water.',value:'A'},{label:'Tank B, because it gains 3 litres per minute.',value:'B'},{label:'Both tanks fill at the same rate.',value:'C'}],analysis:'In four minutes A gains 4 litres and B gains 12. Divide each change by four minutes. The rates are 1 and 3 L/min.',question:'In four minutes, tank A goes from 20 to 24 L and tank B goes from 4 to 16 L. Which fills faster?'}]},[speech('Transfer the idea from distance to volume. Which tank fills faster?')]);
add('Design a fair race',slide(5,'PROJECT     /     BUILD','Design a fair race.','Choose a starting gap so that both rovers finish together.',[text('01    Set a finish line at 40 metres.',60,267,900,28,mint),text('02    Atlas travels at 2 m/s. Pip travels at 1 m/s.',60,339,910,28),text('03    Defend your answer with a distance–time graph.',60,410,910,28,orange)]),[speech('What head start would Pip need for both rovers to arrive together?')]);
const lesson={dslVersion:d.dslVersion,stage,scenes,outline:{outlines:[],requirement:title,generationComplete:true}};
fs.writeFileSync('devpost/studio/Rover-Lesson.json',JSON.stringify(lesson,null,2));
