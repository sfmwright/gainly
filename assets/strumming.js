(function(){
  'use strict';
  var host=document.getElementById('strumPattern'),tempo=document.getElementById('strumTempo'),tempoValue=document.getElementById('strumTempoValue'),subdivision=document.getElementById('strumSubdivision'),playButton=document.getElementById('strumPlay'),sequenceHost=document.getElementById('strumChordSequence'),addChord=document.getElementById('strumAddChord'),chordChoice=document.getElementById('strumChordChoice'),keySelect=document.getElementById('strumKey'),pattern=[],chords=[{root:'G',quality:'major'}],active=false,ownsMetronome=false,currentPulse=-1,currentChordIndex=0;
  var roots=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],openStrings=[40,45,50,55,59,64];
  if(!host||!tempo||!subdivision||!playButton||!sequenceHost)return;
  function chordName(chord){return chord.root+(chord.quality==='minor'?' minor':' major')}
  function rootPitch(root){return roots.indexOf(root)}
  var keyNames={
    major:['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'],
    minor:['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B']
  };
  var diatonicTriads={
    major:{major:[0,5,7],minor:[2,4,9]},
    minor:{major:[3,8,10],minor:[0,5,7]}
  };
  var chordChoices=roots.flatMap(function(root){
    return ['major','minor'].map(function(quality){return {root:root,quality:quality}});
  });
  function chordValue(chord){return chord.root+'|'+chord.quality}
  function selectedChord(select){
    var parts=select.value.split('|');
    return {root:parts[0],quality:parts[1]};
  }
  function chordIsInKey(chord){
    var key=keySelect.value.split('|'),interval=(rootPitch(chord.root)-Number(key[0])+12)%12;
    return diatonicTriads[key[1]][chord.quality].includes(interval);
  }
  function renderChordChoices(select,value){
    if(!keySelect.value){
      select.replaceChildren(...chordChoices.map(function(chord){
        return new Option(chordName(chord),chordValue(chord));
      }));
    }else{
      var inKey=document.createElement('optgroup'),outside=document.createElement('optgroup');
      inKey.label='In key';
      outside.label='Outside key';
      chordChoices.forEach(function(chord){
        var group=chordIsInKey(chord)?inKey:outside;
        group.append(new Option(chordName(chord),chordValue(chord)));
      });
      select.replaceChildren(inKey,outside);
    }
    select.value=value;
  }
  function updateChordKeyStatus(row,chord){
    var status=row.querySelector('.strum-chord-key-status');
    status.hidden=!keySelect.value;
    if(status.hidden){
      status.textContent='';
      return;
    }
    var inKey=chordIsInKey(chord);
    status.textContent=inKey?'In key':'Outside key';
    status.classList.toggle('in-key',inKey);
  }
  function chordVoicing(chord){var root=rootPitch(chord.root),third=(root+(chord.quality==='minor'?3:4))%12,fifth=(root+7)%12,tones=[root,third,fifth],notes=openStrings.map(function(open){for(var fret=0;fret<=12;fret++)if(tones.indexOf((open+fret)%12)>=0)return{fret:fret,midi:open+fret};return{fret:0,midi:open}});return notes}
  function iconMarkup(isPlaying){return isPlaying?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>'}
  function updatePlayButton(){playButton.innerHTML=iconMarkup(active);playButton.setAttribute('aria-label',active?'Pause practice':'Start practice');playButton.setAttribute('aria-pressed',active?'true':'false')}
  function directionName(direction){return direction==='up'?'Up':direction==='rest'?'Rest':'Down'}
  function resizePattern(count){
    count=Math.max(1,+count||1);
    var old=pattern;
    pattern=Array.from({length:count},function(_,i){
      return old[i]||{direction:i%2===0?'down':'up',percussive:false};
    });
    renderPattern();
  }
  function renderPattern(){
    host.innerHTML=pattern.map(function(step,index){
      var direction=step.direction,rest=direction==='rest',name=directionName(direction);
      var previous=pattern[(index+pattern.length-1)%pattern.length];
      var repeated=!rest&&previous.direction===direction;
      var pulse='Pulse '+(index+1);
      var warning=repeated?'<span class="strum-warning" title="Consecutive '+name.toLowerCase()+' strums" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M10 2 18.2 17H1.8L10 2Z"/><path d="M10 7v4.5M10 14.2v.2"/></svg></span>':'';
      return '<div class="strum-pulse-controls"><button type="button" class="strum-step'+
        (active&&index===currentPulse?' active-pulse':'')+(rest?' rest-step':'')+
        (repeated?' repeated-direction':'')+'" data-pulse="'+index+'" aria-label="'+pulse+': '+
        (rest?'Rest':name+' strum')+(repeated?', repeated direction':'')+'. Change direction"><small>'+
        String(index+1).padStart(2,'0')+'</small><strong aria-hidden="true">'+
        (direction==='up'?'↑':rest?'—':'↓')+'</strong><span>'+name+'</span>'+warning+'</button>'+
        '<button type="button" class="strum-percussion-toggle" data-percussion-pulse="'+index+
        '" aria-label="'+pulse+' percussive strum" aria-pressed="'+(!rest&&step.percussive)+'"'+
        (rest?' disabled':'')+'>Percussive</button></div>';
    }).join('');
    highlightPulse(currentPulse);
    updateSummary();
  }
  function updateSummary(){
    var counts={down:0,up:0,rest:0},percussive=0;
    pattern.forEach(function(step){
      counts[step.direction]++;
      if(step.direction!=='rest'&&step.percussive)percussive++;
    });
    var parts=['down','up','rest'].filter(function(direction){return counts[direction]}).map(function(direction){
      return counts[direction]+' '+directionName(direction);
    });
    var summary=document.getElementById('strumPatternSummary');
    if(summary)summary.textContent=parts.join(' · ')+' pulses'+(percussive?' · '+percussive+' percussive':'');
  }
  function updateCurrentChord(){var chord=chords[currentChordIndex]||chords[0],root=document.getElementById('strumCurrentChord'),name=document.getElementById('strumCurrentChordName'),headerRoot=document.getElementById('strumHeaderRoot'),headerQuality=document.getElementById('strumHeaderQuality'),voicingHost=document.getElementById('strumCurrentChordVoicing');if(!chord)return;if(root)root.textContent=chord.root;if(name)name.textContent=chordName(chord);if(headerRoot)headerRoot.textContent=chord.root;if(headerQuality)headerQuality.textContent=chordName(chord);if(voicingHost){var voicing=chordVoicing(chord);voicingHost.innerHTML='<span>LOW E</span>'+voicing.map(function(note){return'<b>'+note.fret+'</b>'}).join('')+'<span>HIGH e</span>'}sequenceHost.querySelectorAll('.strum-chord-step').forEach(function(row,index){var current=index===currentChordIndex;row.classList.toggle('current-chord',current);if(current)row.setAttribute('aria-current','step');else row.removeAttribute('aria-current')})}
  function renderChordSequence(){sequenceHost.innerHTML=chords.map(function(chord,index){return'<div class="strum-chord-step" data-chord-step="'+index+'"><span class="strum-chord-number">'+(index+1)+'</span><div class="strum-chord-selection"><select data-chord-index="'+index+'" aria-label="Chord '+(index+1)+'" aria-describedby="strumChordKeyStatus'+index+'"></select><small class="strum-chord-key-status" id="strumChordKeyStatus'+index+'" hidden></small><label class="strum-chord-percussion"><input type="checkbox" data-percussion-chord="'+index+'" aria-label="Chord '+(index+1)+' percussive"'+(chord.percussive?' checked':'')+'> Percussive</label></div><div class="strum-chord-order"><button type="button" data-move-chord="-1" data-index="'+index+'" aria-label="Move chord '+(index+1)+' earlier" '+(index===0?'disabled':'')+'>↑</button><button type="button" data-move-chord="1" data-index="'+index+'" aria-label="Move chord '+(index+1)+' later" '+(index===chords.length-1?'disabled':'')+'>↓</button><button type="button" data-remove-chord="'+index+'" aria-label="Remove chord '+(index+1)+'" '+(chords.length===1?'disabled':'')+'>×</button></div></div>'}).join('');sequenceHost.querySelectorAll('[data-chord-index]').forEach(function(select){var index=+select.dataset.chordIndex,row=select.closest('.strum-chord-step');renderChordChoices(select,chordValue(chords[index]));updateChordKeyStatus(row,chords[index]);select.addEventListener('change',function(){Object.assign(chords[index],selectedChord(select));updateChordKeyStatus(row,chords[index]);updateCurrentChord()})});sequenceHost.querySelectorAll('[data-move-chord]').forEach(function(button){button.addEventListener('click',function(){var index=+button.dataset.index,target=index+(+button.dataset.moveChord);if(target<0||target>=chords.length)return;var current=chords[currentChordIndex],swap=chords[index];chords[index]=chords[target];chords[target]=swap;currentChordIndex=chords.indexOf(current);renderChordSequence()})});sequenceHost.querySelectorAll('[data-remove-chord]').forEach(function(button){button.addEventListener('click',function(){if(chords.length<=1)return;var index=+button.dataset.removeChord,current=chords[currentChordIndex];chords.splice(index,1);var found=chords.indexOf(current);currentChordIndex=found>=0?found:Math.min(index,chords.length-1);renderChordSequence()})});updateCurrentChord()}

  var patternStoreKey='gainly.strummingPatterns.v1';
  var meterControls=[
    {control:document.getElementById('strumMeterTop'),source:document.getElementById('sigTop'),key:'meterTop'},
    {control:document.getElementById('strumMeterUnit'),source:document.getElementById('sigUnit'),key:'meterUnit'}
  ];
  meterControls.forEach(function(meter){
    Array.from(meter.source.options).forEach(function(option){
      meter.control.add(new Option(option.value,option.value));
    });
    meter.control.addEventListener('change',function(){
      meter.source.value=meter.control.value;
      meter.source.dispatchEvent(new Event('change',{bubbles:true}));
    });
  });
  var patternChoice=document.getElementById('strumPatternChoice');
  var patternStatus=document.getElementById('strumPatternStatus');
  var presets=[
    ['Quarter-note downstrokes',4,4,'quarter','DDDD'],
    ['Alternating eighths',4,4,'eighth','DUDUDUDU'],
    ['Folk strum',4,4,'eighth','D-DU-UDU'],
    ['Waltz',3,4,'quarter','DDD'],
    ['Compound 6/8',6,8,'eighth','DUUDUU']
  ].map(function(preset){
    return {name:preset[0],meterTop:preset[1],meterUnit:preset[2],clickDuration:preset[3],
      steps:Array.from(preset[4],function(symbol){
        return {direction:{D:'down',U:'up','-':'rest'}[symbol],percussive:false};
      })};
  });
  function readSavedPatterns(){
    try{
      var entries=JSON.parse(localStorage.getItem(patternStoreKey)||'[]');
      return Array.isArray(entries)?entries.filter(function(entry){
        return entry&&typeof entry.name==='string'&&entry.name.trim()&&entry.name.length<=48&&
          Array.isArray(entry.steps)&&entry.steps.length>0&&entry.steps.every(function(step){
            return step&&['down','up','rest'].includes(step.direction)&&typeof step.percussive==='boolean';
          });
      }):[];
    }catch(error){return []}
  }
  function renderPatternChoices(selected){
    patternChoice.replaceChildren(new Option('Custom pattern',''));
    [['Presets','preset',presets],['Saved patterns','saved',readSavedPatterns()]].forEach(function(group){
      if(!group[2].length)return;
      var options=document.createElement('optgroup');
      options.label=group[0];
      group[2].forEach(function(entry,index){options.append(new Option(entry.name+' ('+entry.meterTop+'/'+entry.meterUnit+')',group[1]+'|'+index))});
      patternChoice.append(options);
    });
    patternChoice.value=selected||'';
  }
  function savePattern(event){
    event.preventDefault();
    var name=event.currentTarget.elements.patternName.value.trim();
    if(!name){patternStatus.textContent='Enter a pattern name.';return}
    var entries=readSavedPatterns();
    if(entries.some(function(entry){return entry.name.toLowerCase()===name.toLowerCase()})){
      patternStatus.textContent='A saved pattern already uses that name.';
      return;
    }
    var timing=window.getMetronomeState();
    entries.push({name:name,meterTop:timing.meterTop,meterUnit:timing.meterUnit,
      clickDuration:timing.clickDuration,steps:pattern});
    try{localStorage.setItem(patternStoreKey,JSON.stringify(entries))}
    catch(error){patternStatus.textContent='Could not save this pattern in the browser.';return}
    renderPatternChoices('saved|'+(entries.length-1));
    event.currentTarget.reset();
    patternStatus.textContent='Saved '+name+'.';
  }
  function loadPattern(){
    if(!patternChoice.value)return;
    var selection=patternChoice.value,parts=selection.split('|');
    var entry=(parts[0]==='preset'?presets:readSavedPatterns())[Number(parts[1])];
    if(!entry||!window.setMetronomeTiming(entry,entry.steps.length)){
      patternChoice.value='';
      patternStatus.textContent='This pattern has unsupported timing.';
      return;
    }
    if(active)stop();
    pattern=entry.steps.map(function(step){return Object.assign({},step)});
    renderPattern();
    patternChoice.value=selection;
    patternStatus.textContent='Loaded '+entry.name+'.';
  }
  function generatePattern(){
    if(active)stop();
    var original=pattern.map(function(step){return step.direction}).join(',');
    var timing=window.getMetronomeState(),pulsesPerBeat=pattern.length/timing.meterTop;
    pattern=pattern.map(function(_,index){
      var onBeat=index*timing.meterTop%pattern.length===0;
      var direction=index===0?'down':onBeat?(Math.random()<.85?'down':'rest'):(Math.random()<.75?'up':'rest');
      if(pulsesPerBeat<1&&index>0)direction=Math.random()<.7?'down':'up';
      return {direction:direction,percussive:false};
    });
    if(pattern.length>1&&pattern.map(function(step){return step.direction}).join(',')===original){
      var last=pattern.at(-1);
      last.direction=last.direction==='rest'?'up':'rest';
    }
    patternChoice.value='';
    renderPattern();
    patternStatus.textContent='Generated a pattern for the current timing.';
  }
  function highlightPulse(index){
    currentPulse=index;
    var chord=chords[currentChordIndex];
    host.querySelectorAll('.strum-step').forEach(function(button){
      var highlighted=active&&+button.dataset.pulse===index;
      var step=pattern[+button.dataset.pulse];
      button.classList.toggle('active-pulse',highlighted);
      button.classList.toggle('active-muted',highlighted&&step.direction!=='rest'&&
        Boolean(step.percussive||chord.percussive));
    });
  }
  function playStrummedChord(chord,direction){var context=window.ctx;if(!context)return;if(context.state==='suspended')context.resume();var voicing=chordVoicing(chord);if(direction==='up')voicing.reverse();var onset=context.currentTime+.002;voicing.forEach(function(note,index){var start=onset+index*.006,osc=context.createOscillator(),filter=context.createBiquadFilter(),gain=context.createGain();osc.type='triangle';osc.frequency.value=440*Math.pow(2,(note.midi-69)/12);filter.type='lowpass';filter.frequency.value=2600;filter.Q.value=.7;gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(.045,start+.008);gain.gain.exponentialRampToValueAtTime(.001,start+.34);osc.connect(filter);filter.connect(gain);gain.connect(context.destination);osc.start(start);osc.stop(start+.36)})}
  var mutedStrumNoise=null;
  function playMutedStrum(direction){
    var context=window.ctx;
    if(!context)return;
    if(context.state==='suspended')context.resume();
    if(!mutedStrumNoise){
      mutedStrumNoise=context.createBuffer(1,Math.round(context.sampleRate*.07),context.sampleRate);
      var samples=mutedStrumNoise.getChannelData(0);
      for(var i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    var source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    var start=context.currentTime+.002;
    source.buffer=mutedStrumNoise;
    filter.type='bandpass';
    filter.frequency.value=direction==='up'?1500:1050;
    filter.Q.value=.65;
    gain.gain.setValueAtTime(.001,start);
    gain.gain.linearRampToValueAtTime(.26,start+.003);
    gain.gain.exponentialRampToValueAtTime(.025,start+.012);
    gain.gain.linearRampToValueAtTime(.15,start+.016);
    gain.gain.exponentialRampToValueAtTime(.001,start+.062);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start(start);
  }
  function onPulse(pulse){
    if(!active||!pattern[pulse]||(currentPulse<0&&pulse!==0))return;
    if(pulse===0&&currentPulse===pattern.length-1){
      currentChordIndex=(currentChordIndex+1)%chords.length;
      updateCurrentChord();
    }
    var step=pattern[pulse],chord=chords[currentChordIndex];
    highlightPulse(pulse);
    if(step.direction!=='rest'){
      if(step.percussive||chord.percussive)playMutedStrum(step.direction);
      else playStrummedChord(chord,step.direction);
    }
  }
  var metronomeTiming='';
  function syncMetronome(state){
    if(!state)return;
    tempo.value=state.bpm;
    tempoValue.textContent=state.bpm+' BPM ('+state.tempoUnitLabel.toLowerCase()+')';
    // Tempo changes must not reset the active stroke or the selected pattern.
    var timing=[state.meterTop,state.meterUnit,state.clickDuration].join('|');
    if(timing===metronomeTiming)return;
    metronomeTiming=timing;
    patternChoice.value='';
    meterControls.forEach(function(meter){meter.control.value=state[meter.key]});
    currentPulse=-1;
    resizePattern(state.pulses);
    document.getElementById('strumMeter').textContent=state.meterTop+'/'+state.meterUnit+' BAR';
    var options=document.getElementById('clickDuration').options;
    subdivision.innerHTML='';
    Array.from(options).forEach(function(option){
      var clone=new Option(option.text,option.value);
      clone.disabled=option.disabled;
      clone.hidden=option.hidden&&option.value!==state.clickDuration;
      subdivision.add(clone);
    });
    subdivision.value=state.clickDuration;
  }
  function start(){active=true;currentChordIndex=0;currentPulse=-1;updateCurrentChord();ownsMetronome=!(window.isMetronomePlaying&&window.isMetronomePlaying());window.strummingOnPulse=onPulse;updatePlayButton();if(ownsMetronome){var metroPlay=document.getElementById('play');if(metroPlay)metroPlay.click()}}
  function stop(){var shouldStop=ownsMetronome&&window.isMetronomePlaying&&window.isMetronomePlaying();active=false;window.strummingOnPulse=null;ownsMetronome=false;updatePlayButton();highlightPulse(-1);if(shouldStop){var metroPlay=document.getElementById('play');if(metroPlay)metroPlay.click()}}
  window.strummingOnPulse=window.strummingOnPulse||null;window.strummingOnConfig=syncMetronome;window.stopStrummingTrainer=stop;
  playButton.addEventListener('click',function(){if(active)stop();else start()});
  sequenceHost.addEventListener('change',function(event){
    var control=event.target.closest('[data-percussion-chord]');
    if(control)chords[+control.dataset.percussionChord].percussive=control.checked;
  });
  host.addEventListener('click',function(event){
    var button=event.target.closest('button');
    if(!button)return;
    var control=button.hasAttribute('data-percussion-pulse')?'data-percussion-pulse':'data-pulse';
    var index=+button.getAttribute(control),step=pattern[index];
    if(control==='data-percussion-pulse')step.percussive=!step.percussive;
    else step.direction=step.direction==='down'?'up':step.direction==='up'?'rest':'down';
    patternChoice.value='';
    renderPattern();
    host.querySelector('['+control+'="'+index+'"]').focus({preventScroll:true});
  });
  host.addEventListener('keydown',function(event){if(event.key==='ArrowLeft'||event.key==='ArrowRight'){var current=event.target.closest('.strum-step');if(!current)return;var index=+current.dataset.pulse,next=Math.max(0,Math.min(pattern.length-1,index+(event.key==='ArrowRight'?1:-1)));var target=host.querySelector('[data-pulse="'+next+'"]');if(target){event.preventDefault();target.focus()}}});
  tempo.addEventListener('input',function(){
    var source=document.getElementById('tempo');
    source.value=tempo.value;
    source.dispatchEvent(new Event('input',{bubbles:true}));
  });
  subdivision.addEventListener('change',function(){var source=document.getElementById('clickDuration');source.value=subdivision.value;source.dispatchEvent(new Event('change',{bubbles:true}))});
  ['major','minor'].forEach(function(mode){
    var group=document.createElement('optgroup');
    group.label=mode==='major'?'Major keys':'Minor keys (natural)';
    keyNames[mode].forEach(function(name,pitch){
      group.append(new Option(name+' '+mode,pitch+'|'+mode));
    });
    keySelect.append(group);
  });
  keySelect.addEventListener('change',function(){
    renderChordChoices(chordChoice,chordChoice.value);
    renderChordSequence();
  });
  addChord.addEventListener('click',function(){
    chords.push(selectedChord(chordChoice));
    renderChordSequence();
  });
  document.getElementById('strumCircleLink').addEventListener('click',function(event){
    event.preventDefault();
    window.show('circle');
    var heading=document.querySelector('#circle h1');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  });
  patternChoice.addEventListener('change',loadPattern);
  document.getElementById('strumGeneratePattern').addEventListener('click',generatePattern);
  document.getElementById('strumSavePattern').addEventListener('submit',savePattern);
  renderPatternChoices();
  renderChordChoices(chordChoice,'C|major');
  syncMetronome(window.getMetronomeState&&window.getMetronomeState());
  renderChordSequence();
  updatePlayButton();
})();
