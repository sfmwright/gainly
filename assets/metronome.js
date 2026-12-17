(function(){
  'use strict';
  var page=document.getElementById('metronome');
  if(!page)return;
  function find(id){return page.querySelector('#'+id)}
  var top=find('sigTop'),unit=find('sigUnit'),click=find('clickDuration');
  var grouping=find('metroGrouping'),beatRow=find('beatrow'),groupRow=find('metroGroups');
  var tempo=find('tempo'),play=find('play');
  var durations={whole:4,half:2,quarter:1,quarterTriplet:2/3,eighth:.5,sixteenth:.25,eighthTriplet:1/3,sixteenthTriplet:1/6};
  var beatNames={2:'Half note',4:'Quarter note',8:'Eighth note',16:'Sixteenth note'};
  var additive={5:['2+3','3+2'],7:['2+2+3','2+3+2','3+2+2'],8:['3+3+2','3+2+3','2+3+3'],
    10:['3+3+2+2','2+2+3+3'],11:['3+3+3+2','2+3+3+3']};
  var bpm=80,timer=null,gridStep=0,clickSteps=12,beatSteps=12,barSteps=48,pulses=4;
  var clickMarkers=[],meterMarkers=[],accentStarts=new Set(),meterKey='';
  for(var i=1;i<=16;i++)top.add(new Option(i,i));
  top.value='4';

  function stepMilliseconds(){return 60000/bpm/beatSteps}
  function state(){
    return {pulses:pulses,meterTop:+top.value,meterUnit:+unit.value,bpm:bpm,
      tempoUnitLabel:beatNames[unit.value],clickDuration:click.value,clickLabel:click.selectedOptions[0].text};
  }
  function notifyStrumming(){if(window.strummingOnConfig)window.strummingOnConfig(state())}
  function groupingOptions(){
    var size=+top.value,meter=top.value+'/'+unit.value;
    if(meter===meterKey)return;
    meterKey=meter;
    var choices=(additive[size]||[]).slice();
    if(size%2===0&&size>2)choices.push(Array(size/2).fill(2).join('+'));
    if(size%3===0&&size>3){
      var compound=Array(size/3).fill(3).join('+');
      if(+unit.value>=8)choices.unshift(compound);
      else choices.push(compound);
    }
    if(!choices.length||size===4)choices.unshift(String(size));
    else choices.push(String(size));
    grouping.replaceChildren(...choices.map(function(value){return new Option(value,value)}));
    grouping.disabled=choices.length===1;
  }
  function renderGroups(){
    var beat=0;
    var groups=grouping.value.split('+').map(function(value){
      var container=document.createElement('span');
      container.className='metro-group';
      for(var i=0;i<Number(value);i++){
        var marker=document.createElement('span');
        marker.className=beat===0?'metro-downbeat':i===0?'metro-accent':'';
        marker.textContent=String(++beat);
        container.append(marker);
      }
      return container;
    });
    groupRow.replaceChildren(...groups);
    meterMarkers=Array.from(groupRow.querySelectorAll('.metro-group > span'));
    accentStarts=new Set(meterMarkers.flatMap(function(marker,index){return marker.className?[index*beatSteps]:[]}));
  }
  function renderClicks(){
    var markers=[];
    for(var step=0;step<barSteps;step++){
      var isBeat=step%beatSteps===0,isSubdivision=step%clickSteps===0;
      if(!isBeat&&!isSubdivision)continue;
      var marker=document.createElement('i');
      marker.className=isBeat?'metro-beat-symbol':'metro-subdivision-symbol';
      markers[step]=marker;
    }
    beatRow.replaceChildren(...markers.filter(Boolean));
    clickMarkers=markers;
    clickMarkers[0].classList.add('hit');
  }
  function format(value){return new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(value)}
  function explainMeter(note,groups){
    var count=+top.value;
    var beatCounts={2:'duple',3:'triple',4:'quadruple'};
    var type,detail;
    if(count>=2&&count<=4){
      type='Simple '+beatCounts[count]+'.';
      detail='Feel '+count+' '+note+' beats per bar. Each beat divides naturally into two equal parts.';
    }else if(groups.length>1&&groups.every(function(size){return size===3})){
      type=beatCounts[groups.length]?'Compound '+beatCounts[groups.length]+'.':'Compound meter.';
      var dottedBeatNames={2:'whole note',4:'half note',8:'quarter note',16:'eighth note'};
      detail='Feel '+groups.length+' larger beats per bar. Each is a dotted '+dottedBeatNames[unit.value]+
        ' spanning three '+note+'s. BPM here counts the individual '+note+'s.';
    }else if(new Set(groups).size>1){
      type='Additive grouping.';
      detail='Feel the accents as groups of unequal length. Count '+groups.map(function(size){return Array.from({length:size},function(_,i){return i+1}).join(' ')}).join(' | ')+'.';
    }else{
      type='Accent pattern.';
      detail='These accents show one way to count the bar. Simple beats divide into two equal parts, and compound beats divide into three.';
    }
    find('metroMeterType').textContent=type;
    find('metroMeterDetail').textContent=detail;
  }
  function updateLesson(){
    var bpmNote=beatNames[unit.value],note=bpmNote.toLowerCase();
    var signature=top.value+'/'+unit.value;
    find('metroSignature').textContent=signature;
    find('metroSignature').setAttribute('aria-label','Time signature '+signature);
    var seconds=60/bpm*+top.value;
    find('bpmUnit').textContent=bpmNote+' beats per minute';
    find('metroMeterInfo').textContent=signature+' has '+top.value+' '+note+'s per bar. '+
      (grouping.value.includes('+')?'Count them in groups of '+grouping.value.split('+').join(' + ')+'.':'Count them in one group.');
    explainMeter(note,grouping.value.split('+').map(Number));
    find('metroTempoInfo').textContent='At '+bpm+' BPM, one '+bpmNote.toLowerCase()+' lasts '+format(60/bpm)+
      ' s. Each bar lasts '+format(seconds)+' s.';
    find('pulseInfo').textContent=pulses+' subdivision '+(pulses===1?'pulse':'pulses')+' per bar. A beat and subdivision that coincide share one click.';
  }
  function sound(hz,volume,length){
    try{
      var C=window.AudioContext||window.webkitAudioContext;
      var context=window.ctx=window.ctx||new C();
      if(context.state==='suspended')context.resume().catch(function(){});
      var oscillator=context.createOscillator(),gain=context.createGain(),now=context.currentTime;
      oscillator.frequency.value=hz;
      gain.gain.setValueAtTime(volume,now);
      gain.gain.exponentialRampToValueAtTime(.001,now+length);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now+length);
    }catch(error){}
  }
  function highlight(markers,index){
    markers.forEach(function(marker,i){marker.classList.toggle('hit',i===index)});
  }
  function tick(){
    var step=gridStep,isClick=step%clickSteps===0,isBeat=step%beatSteps===0;
    var pulse=step/clickSteps;
    if(isBeat)highlight(meterMarkers,step/beatSteps);
    if(isBeat||isClick)highlight(clickMarkers,step);
    if(step===0)sound(1000,.19,.06);
    else if(accentStarts.has(step))sound(840,.17,.055);
    else if(isBeat)sound(700,.15,.05);
    else if(isClick)sound(520,.09,.035);
    gridStep=(step+1)%barSteps;
    if(isClick&&window.strummingOnPulse)window.strummingOnPulse(pulse,pulses);
  }
  function reschedule(){
    if(timer!==null){
      clearInterval(timer);
      timer=setInterval(tick,stepMilliseconds());
    }
  }
  function changeTempo(value){
    bpm=Math.max(40,Math.min(220,value));
    find('bpm').textContent=bpm;
    tempo.value=bpm;
    notifyStrumming();
    updateLesson();
    reschedule();
  }
  function configure(preservePatternTiming){
    barSteps=+top.value*48/+unit.value;
    beatSteps=48/+unit.value;
    var previous=durations[click.value];
    var valid=Array.from(click.options).filter(function(option){
      var steps=Math.round(durations[option.value]*12);
      option.disabled=barSteps%steps!==0;
      option.hidden=option.disabled||steps>beatSteps;
      return !option.hidden;
    });
    // A saved strumming pattern can use a pulse longer than the metronome beat.
    if(click.selectedOptions[0].hidden&&preservePatternTiming!==true){
      valid.sort(function(a,b){
        return Math.abs(Math.log(durations[a.value]/previous))-Math.abs(Math.log(durations[b.value]/previous));
      });
      click.value=valid[0].value;
    }
    clickSteps=Math.round(durations[click.value]*12);
    pulses=barSteps/clickSteps;
    gridStep=0;
    groupingOptions();
    renderGroups();
    renderClicks();
    updateLesson();
    notifyStrumming();
    reschedule();
  }
  top.addEventListener('change',configure);
  unit.addEventListener('change',configure);
  click.addEventListener('change',configure);
  grouping.addEventListener('change',function(){renderGroups();updateLesson()});
  tempo.addEventListener('input',function(){changeTempo(+tempo.value)});
  find('minus').addEventListener('click',function(){changeTempo(bpm-5)});
  find('plus').addEventListener('click',function(){changeTempo(bpm+5)});
  play.addEventListener('click',function(){
    if(timer!==null){
      clearInterval(timer);
      timer=null;
      play.textContent='▶';
      play.setAttribute('aria-label','Start metronome');
      highlight(meterMarkers,-1);
      highlight(clickMarkers,0);
    }else{
      gridStep=0;
      timer=setInterval(tick,stepMilliseconds());
      play.textContent='Ⅱ';
      play.setAttribute('aria-label','Stop metronome');
      tick();
    }
  });
  window.setMetronomeTiming=function(timing,expectedPulses){
    var count=timing.meterTop*4/timing.meterUnit/durations[timing.clickDuration];
    if(!Array.from(top.options).some(function(option){return +option.value===timing.meterTop})||
      !Array.from(unit.options).some(function(option){return +option.value===timing.meterUnit})||
      !Number.isFinite(count)||Math.abs(count-expectedPulses)>1e-8)return false;
    top.value=timing.meterTop;
    unit.value=timing.meterUnit;
    click.value=timing.clickDuration;
    configure(true);
    return true;
  };
  window.getMetronomeState=state;
  window.isMetronomePlaying=function(){return timer!==null};
  configure();
})();
