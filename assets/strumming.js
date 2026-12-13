(function(){
  'use strict';
  var host=document.getElementById('strumPattern'),tempo=document.getElementById('strumTempo'),tempoValue=document.getElementById('strumTempoValue'),subdivision=document.getElementById('strumSubdivision'),playButton=document.getElementById('strumPlay'),sequenceHost=document.getElementById('strumChordSequence'),addChord=document.getElementById('strumAddChord'),chordChoice=document.getElementById('strumChordChoice'),keySelect=document.getElementById('strumKey'),pattern=[],chords=[{root:'G',quality:'major'}],active=false,ownsMetronome=false,currentPulse=-1,currentChordIndex=0,pulsesInChord=0,hasPlayedPulse=false;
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
  function resizePattern(count){count=Math.max(1,+count||1);var old=pattern.slice();pattern=Array.from({length:count},function(_,i){return old[i]||(i%2===0?'down':'up')});if(active&&old.length!==count){pulsesInChord=0;hasPlayedPulse=false}renderPattern()}
  function renderPattern(){host.innerHTML=pattern.map(function(direction,index){var activeClass=active&&index===currentPulse?' active-pulse':'',restClass=direction==='rest'?' rest-step':'',previous=pattern[(index+pattern.length-1)%pattern.length],repeated=direction!=='rest'&&previous===direction,warning=repeated?'<span class="strum-warning" title="Consecutive '+directionName(direction).toLowerCase()+' strums" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M10 2 18.2 17H1.8L10 2Z"/><path d="M10 7v4.5M10 14.2v.2"/></svg></span>':'';return'<button type="button" class="strum-step'+activeClass+restClass+(repeated?' repeated-direction':'')+'" data-pulse="'+index+'" aria-label="Pulse '+(index+1)+': '+(direction==='rest'?'Rest.':directionName(direction)+' strum.')+(repeated?' Alert: repeated direction follows the previous pulse.':'')+' Click to change direction"><small>'+String(index+1).padStart(2,'0')+'</small><strong aria-hidden="true">'+(direction==='up'?'↑':direction==='rest'?'—':'↓')+'</strong><span>'+directionName(direction)+'</span>'+warning+'</button>'}).join('');host.querySelectorAll('.strum-step').forEach(function(button){button.addEventListener('click',function(){var index=+button.dataset.pulse;pattern[index]=pattern[index]==='down'?'up':pattern[index]==='up'?'rest':'down';renderPattern();updateSummary()})});updateSummary()}
  function updateSummary(){var down=pattern.filter(function(x){return x==='down'}).length,up=pattern.filter(function(x){return x==='up'}).length,rest=pattern.filter(function(x){return x==='rest'}).length,parts=[];if(down)parts.push(down+' Down');if(up)parts.push(up+' Up');if(rest)parts.push(rest+' Rest');var summary=document.getElementById('strumPatternSummary');if(summary)summary.textContent=parts.join(' · ')+' pulses'}
  function updateCurrentChord(){var chord=chords[currentChordIndex]||chords[0],root=document.getElementById('strumCurrentChord'),name=document.getElementById('strumCurrentChordName'),headerRoot=document.getElementById('strumHeaderRoot'),headerQuality=document.getElementById('strumHeaderQuality'),voicingHost=document.getElementById('strumCurrentChordVoicing');if(!chord)return;if(root)root.textContent=chord.root;if(name)name.textContent=chordName(chord);if(headerRoot)headerRoot.textContent=chord.root;if(headerQuality)headerQuality.textContent=chordName(chord);if(voicingHost){var voicing=chordVoicing(chord);voicingHost.innerHTML='<span>LOW E</span>'+voicing.map(function(note){return'<b>'+note.fret+'</b>'}).join('')+'<span>HIGH e</span>'}sequenceHost.querySelectorAll('.strum-chord-step').forEach(function(row,index){var current=index===currentChordIndex;row.classList.toggle('current-chord',current);if(current)row.setAttribute('aria-current','step');else row.removeAttribute('aria-current')})}
  function renderChordSequence(){sequenceHost.innerHTML=chords.map(function(chord,index){return'<div class="strum-chord-step" data-chord-step="'+index+'"><span class="strum-chord-number">'+(index+1)+'</span><div class="strum-chord-selection"><select data-chord-index="'+index+'" aria-label="Chord '+(index+1)+'" aria-describedby="strumChordKeyStatus'+index+'"></select><small class="strum-chord-key-status" id="strumChordKeyStatus'+index+'" hidden></small></div><div class="strum-chord-order"><button type="button" data-move-chord="-1" data-index="'+index+'" aria-label="Move chord '+(index+1)+' earlier" '+(index===0?'disabled':'')+'>↑</button><button type="button" data-move-chord="1" data-index="'+index+'" aria-label="Move chord '+(index+1)+' later" '+(index===chords.length-1?'disabled':'')+'>↓</button><button type="button" data-remove-chord="'+index+'" aria-label="Remove chord '+(index+1)+'" '+(chords.length===1?'disabled':'')+'>×</button></div></div>'}).join('');sequenceHost.querySelectorAll('[data-chord-index]').forEach(function(select){var index=+select.dataset.chordIndex,row=select.closest('.strum-chord-step');renderChordChoices(select,chordValue(chords[index]));updateChordKeyStatus(row,chords[index]);select.addEventListener('change',function(){chords[index]=selectedChord(select);updateChordKeyStatus(row,chords[index]);updateCurrentChord()})});sequenceHost.querySelectorAll('[data-move-chord]').forEach(function(button){button.addEventListener('click',function(){var index=+button.dataset.index,target=index+(+button.dataset.moveChord);if(target<0||target>=chords.length)return;var current=chords[currentChordIndex],swap=chords[index];chords[index]=chords[target];chords[target]=swap;currentChordIndex=chords.indexOf(current);renderChordSequence()})});sequenceHost.querySelectorAll('[data-remove-chord]').forEach(function(button){button.addEventListener('click',function(){if(chords.length<=1)return;var index=+button.dataset.removeChord,current=chords[currentChordIndex];chords.splice(index,1);var found=chords.indexOf(current);currentChordIndex=found>=0?found:Math.min(index,chords.length-1);renderChordSequence()})});updateCurrentChord()}
  function setCue(index){currentPulse=index;host.querySelectorAll('.strum-step').forEach(function(button){button.classList.toggle('active-pulse',active&&+button.dataset.pulse===index)});var cue=document.getElementById('strumCue'),arrow=cue&&cue.querySelector('.strum-cue-arrow'),small=cue&&cue.querySelector('small'),label=cue&&cue.querySelector('strong'),count=document.getElementById('strumCueCount');if(!cue)return;if(index<0){cue.classList.remove('playing','resting');if(arrow)arrow.textContent='↓';if(small)small.textContent='READY';if(label)label.textContent='Down strum';if(count)count.textContent='—';return}var direction=pattern[index]||'down';cue.classList.toggle('resting',direction==='rest');cue.classList.add('playing');if(arrow)arrow.textContent=direction==='up'?'↑':direction==='rest'?'—':'↓';if(small)small.textContent=direction==='rest'?'REST':'STRUM';if(label)label.textContent=direction==='rest'?'Metronome only':directionName(direction)+' strum';if(count)count.textContent=(index+1)+' / '+pattern.length}
  function playStrummedChord(chord,direction){var context=window.ctx;if(!context)return;if(context.state==='suspended')context.resume();var voicing=chordVoicing(chord);if(direction==='up')voicing.reverse();var onset=context.currentTime+.002;voicing.forEach(function(note,index){var start=onset+index*.006,osc=context.createOscillator(),filter=context.createBiquadFilter(),gain=context.createGain();osc.type='triangle';osc.frequency.value=440*Math.pow(2,(note.midi-69)/12);filter.type='lowpass';filter.frequency.value=2600;filter.Q.value=.7;gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(.045,start+.008);gain.gain.exponentialRampToValueAtTime(.001,start+.34);osc.connect(filter);filter.connect(gain);gain.connect(context.destination);osc.start(start);osc.stop(start+.36)})}
  function onPulse(index){if(!active)return;if(hasPlayedPulse&&pulsesInChord>=pattern.length){currentChordIndex=(currentChordIndex+1)%chords.length;pulsesInChord=0;updateCurrentChord()}var pulse=pulsesInChord%pattern.length,direction=pattern[pulse]||'down';setCue(pulse);if(direction!=='rest')playStrummedChord(chords[currentChordIndex],direction);pulsesInChord++;hasPlayedPulse=true}
  function syncMetronome(state){if(!state)return;resizePattern(state.pulses||4);tempo.value=state.bpm||80;tempoValue.textContent=(state.bpm||80)+' BPM';var meter=document.getElementById('strumMeter');if(meter)meter.textContent=(state.meterTop||4)+'/'+(state.meterUnit||4)+' BAR';var options=document.getElementById('clickDuration').options;subdivision.innerHTML='';Array.from(options).forEach(function(option){var clone=new Option(option.text,option.value);clone.disabled=option.disabled;subdivision.add(clone)});subdivision.value=state.clickDuration||'quarter'}
  function start(){active=true;currentChordIndex=0;pulsesInChord=0;hasPlayedPulse=false;currentPulse=-1;updateCurrentChord();ownsMetronome=!(window.isMetronomePlaying&&window.isMetronomePlaying());window.strummingOnPulse=onPulse;updatePlayButton();if(ownsMetronome){var metroPlay=document.getElementById('play');if(metroPlay)metroPlay.click()}else setCue(0)}
  function stop(){var shouldStop=ownsMetronome&&window.isMetronomePlaying&&window.isMetronomePlaying();active=false;window.strummingOnPulse=null;ownsMetronome=false;updatePlayButton();setCue(-1);if(shouldStop){var metroPlay=document.getElementById('play');if(metroPlay)metroPlay.click()}}
  window.strummingOnPulse=window.strummingOnPulse||null;window.strummingOnConfig=syncMetronome;window.stopStrummingTrainer=stop;
  playButton.addEventListener('click',function(){if(active)stop();else start()});
  host.addEventListener('keydown',function(event){if(event.key==='ArrowLeft'||event.key==='ArrowRight'){var current=event.target.closest('.strum-step');if(!current)return;var index=+current.dataset.pulse,next=Math.max(0,Math.min(pattern.length-1,index+(event.key==='ArrowRight'?1:-1)));var target=host.querySelector('[data-pulse="'+next+'"]');if(target){event.preventDefault();target.focus()}}});
  tempo.addEventListener('input',function(){var source=document.getElementById('tempo');source.value=tempo.value;source.dispatchEvent(new Event('input',{bubbles:true}));tempoValue.textContent=tempo.value+' BPM'});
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
  renderChordChoices(chordChoice,'C|major');
  syncMetronome(window.getMetronomeState&&window.getMetronomeState());
  renderChordSequence();
  updatePlayButton();
})();
