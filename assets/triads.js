(function(){
  'use strict';
  var roots=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],openMidi=[64,59,55,50,45,40],strings=['e','B','G','D','A','E'],groups={5:{name:'EAD',strings:[5,4,3]},4:{name:'ADG',strings:[4,3,2]},3:{name:'DGB',strings:[3,2,1]},2:{name:'GBE',strings:[2,1,0]}};
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {toneName, inversionRoles, buildShape};
    return;
  }
  var chordsView=document.getElementById('chords');if(!chordsView)return;
  chordsView.insertAdjacentHTML('afterend','<section class="view" id="triads"><div class="eyebrow">GAIN KNOWLEDGE - TRIADS</div><h1 class="title">Explore triads across the neck.</h1><p class="lede">A triad has three chord tones. A major triad uses the root, third and fifth (<b>1, 3, 5</b>). A minor triad lowers the third to <b>♭3</b>.</p><article class="box triad-layout"><div class="controls triad-controls"><label>KEY<select id="triadKey"></select></label><fieldset class="triad-inversions"><legend>SHOW INVERSIONS</legend><label><input type="checkbox" id="triadInvRoot" checked>Root position</label><label><input type="checkbox" id="triadInvFirst" checked>First inversion</label><label><input type="checkbox" id="triadInvSecond" checked>Second inversion</label></fieldset></div><div id="triadOrder" class="triad-shapes" aria-live="polite"></div><div class="scale-notes" id="triadSummary"></div><div class="fret triad-board" id="triadBoard" tabindex="0" aria-label="Triad fretboard"></div><div class="triad-info" id="triadInfo" aria-live="polite"></div></article></section>');
  var notes=window.N||roots,keySelect=document.getElementById('triadKey'),inversionChecks=[document.getElementById('triadInvRoot'),document.getElementById('triadInvFirst'),document.getElementById('triadInvSecond')],board=document.getElementById('triadBoard'),summary=document.getElementById('triadSummary'),info=document.getElementById('triadInfo'),groupStart=5;
  roots.forEach(function(root,index){keySelect.add(new Option(root+' major',index+'|major'));keySelect.add(new Option(root+' minor',index+'|minor'))});keySelect.value='0|major';
  function toneName(root,quality,role){var rootText=roots[root],letters=['C','D','E','F','G','A','B'],naturals=[0,2,4,5,7,9,11],rootLetter=rootText.charAt(0),rootIndex=letters.indexOf(rootLetter),step=role==='root'?0:role==='third'?2:4,letter=letters[(rootIndex+step)%7],natural=naturals[(rootIndex+step)%7],interval=role==='root'?0:role==='third'?(quality==='minor'?3:4):7,target=(root+interval)%12,accidental=(target-natural+12)%12;if(accidental>6)accidental-=12;var suffix=accidental===1?'#':accidental===2?'##':accidental===-1?'b':accidental===-2?'bb':'';return letter+suffix}
  function inversionRoles(third,inversion){var root=[0,third,7],first=[third,7,0],second=[7,0,third];return inversion===0?root:inversion===1?first:second}
  function buildShape(root,third,inversion,start){var roles=inversionRoles(third,inversion),stringGroup=groups[start].strings,candidates=roles.map(function(interval,position){var string=stringGroup[position],pc=(root+interval)%12,frets=[];for(var fret=0;fret<=24;fret++){var midi=openMidi[string]+fret;if(midi%12===pc)frets.push({string:string,fret:fret,midi:midi,interval:interval,role:interval===0?'root':interval===third?'third':'fifth'})}return frets}),best=null,bestScore=Infinity;candidates[0].forEach(function(a){candidates[1].forEach(function(b){candidates[2].forEach(function(c){if(!(a.midi<b.midi&&b.midi<c.midi))return;var frets=[a.fret,b.fret,c.fret],span=Math.max.apply(null,frets)-Math.min.apply(null,frets),score=span*100+frets.reduce(function(sum,fret){return sum+fret},0);if(score<bestScore){bestScore=score;best=[a,b,c]}})})});return best}
  function render(){
    var parts=keySelect.value.split('|'),root=+parts[0],quality=parts[1],third=quality==='minor'?3:4,positionNames=['Root position','First inversion','Second inversion'],selected=inversionChecks.map(function(input,index){return input.checked?index:-1}).filter(function(index){return index>=0}),roleNames={root:'Root',third:quality==='minor'?'Flat third (♭3)':'Third',fifth:'Fifth'},marked=Object.create(null),shapeDetails=[];
    selected.forEach(function(inversion){var shape=buildShape(root,third,inversion,groupStart),octaveShapes=[];if(shape){for(var shift=-24;shift<=24;shift+=12){var shifted=shape.map(function(note){return{string:note.string,fret:note.fret+shift,midi:note.midi+shift,role:note.role}});if(shifted.every(function(note){return note.fret>=0&&note.fret<=24})){octaveShapes.push({shift:shift,notes:shifted});shifted.forEach(function(note){var key=note.string+':'+note.fret;if(!marked[key])marked[key]=note})}}}shapeDetails.push({inversion:inversion,shape:shape,octaves:octaveShapes})});
    var group=groups[groupStart],table='<table><tr><th>STRING</th><th class="open-fret">0</th>'+Array.from({length:24},function(_,i){return'<th>'+(i+1)+'</th>'}).join('')+'</tr>';
    for(var stringIndex=0;stringIndex<6;stringIndex++){var groupRow=group.strings.indexOf(stringIndex)>=0,selector=groups[stringIndex],label=selector?'<button type="button" class="triad-string-select'+(stringIndex===groupStart?' selected':'')+'" data-group-start="'+stringIndex+'" aria-pressed="'+(stringIndex===groupStart?'true':'false')+'" aria-label="Select '+selector.name+' string group, starting from the low '+strings[stringIndex]+' string" title="Select '+selector.name+' string group">'+strings[stringIndex]+'</button>':'<span class="triad-string-label">'+strings[stringIndex]+'</span>';table+='<tr class="'+(groupRow?'triad-group-row':'')+'"><th scope="row">'+label+'</th>';for(var fret=0;fret<=24;fret++){var mark=marked[stringIndex+':'+fret],midi=openMidi[stringIndex]+fret,pitch=mark?toneName(root,quality,mark.role):notes[midi%12];table+='<td'+(fret===0?' class="open-fret"':'')+' title="'+(mark?strings[stringIndex]+' string, fret '+fret+', '+pitch+' '+roleNames[mark.role]:strings[stringIndex]+' string, fret '+fret)+'">'+(mark?'<i class="chord-dot triad-dot triad-'+mark.role+'" aria-label="'+pitch+' '+roleNames[mark.role]+'">'+pitch+'</i>':'')+'</td>'}table+='</tr>'}
    table+='</table>';board.innerHTML=table;board.querySelectorAll('[data-group-start]').forEach(function(button){button.addEventListener('click',function(){groupStart=+button.dataset.groupStart;render()})});styleFretboardTable(board.querySelector('table'));
    var inversionText=selected.length?selected.map(function(index){return positionNames[index]}).join(' · '):'No inversions selected';summary.textContent=roots[root]+' '+quality+' · '+group.name+' · '+toneName(root,quality,'root')+' - '+toneName(root,quality,'third')+' - '+toneName(root,quality,'fifth')+' · '+inversionText;
    function fretList(notes){
      return notes.map(function(note){
        return strings[note.string]+' '+(note.fret||'open')+' ('+toneName(root,quality,note.role)+')';
      }).join(' · ');
    }
    var degrees=['1',quality==='minor'?'♭3':'3','5'];
    document.getElementById('triadOrder').innerHTML=positionNames.map(function(name,index){
      var order=degrees.slice(index).concat(degrees.slice(0,index));
      var heading='<b>'+name+'</b><br>'+['Root','Third','Fifth'][index]+' lowest · '+order.join('–');
      var item=shapeDetails.find(function(detail){return detail.inversion===index});
      if(!item)return '<div>'+heading+'<p>Hidden on fretboard</p></div>';
      if(!item.shape)return '<div>'+heading+'<p>No complete voicing fits in the visible fret range.</p></div>';
      var repeats=item.octaves.filter(function(octave){return octave.shift!==0}).map(function(octave){
        var count=Math.abs(octave.shift/12);
        var label=count+' octave'+(count===1?'':'s')+(octave.shift<0?' below':' above');
        return '<p class="triad-octave"><b>'+label+'</b><br>'+fretList(octave.notes)+'</p>';
      }).join('');
      return '<div>'+heading+'<p>'+fretList(item.shape)+'</p>'+repeats+'</div>';
    }).join('');
    info.innerHTML='<div class="triad-legend"><span><i class="chord-dot triad-dot triad-root">1</i><b>Root</b></span><span><i class="chord-dot triad-dot triad-third">'+(quality==='minor'?'♭3':'3')+'</i><b>'+(quality==='minor'?'Flat third (♭3)':'Third')+'</b></span><span><i class="chord-dot triad-dot triad-fifth">5</i><b>Fifth</b></span></div>';
  }
  keySelect.addEventListener('change',render);inversionChecks.forEach(function(input){input.addEventListener('change',render)});render()
})();
