(function(){
  'use strict';
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {hz, detectPitch};
    return;
  }
  var page=document.getElementById('tuning');
  if(!page)return;
  function find(id){return document.getElementById(id)}
  var tunings={
    standard:{name:'Standard',notes:[40,45,50,55,59,64],purpose:'The usual starting point for guitar. Most chord shapes, tabs, and lessons assume this tuning.'},
    dropD:{name:'Drop D',notes:[38,45,50,55,59,64],purpose:'Lower only the sixth string. It adds a low D and makes power chords on the lowest three strings easy to fret with one finger.'},
    halfDown:{name:'Half step down',notes:[39,44,49,54,58,63],flats:true,purpose:'Lower every string by one semitone. Familiar chord shapes sound a half step lower, and string tension is slightly reduced.'},
    dropC:{name:'Drop C',notes:[36,43,48,53,57,62],purpose:'Take Drop D down another whole step across all six strings for a lower register and the same one-finger power chords.'},
    dadgad:{name:'DADGAD',notes:[38,45,50,55,57,62],purpose:'The open strings give a D suspended sound. The tuning suits ringing drones and fingerstyle arrangements.'},
    openG:{name:'Open G',notes:[38,43,50,55,59,62],purpose:'The open strings form a G major chord. A straight barre or slide moves that major chord up the neck.'},
    openD:{name:'Open D',notes:[38,45,50,54,57,62],purpose:'The open strings form a D major chord, giving slide and fingerstyle playing a low D foundation.'},
    openD5:{name:'Open D5',notes:[38,45,50,57,62,62],purpose:'The open strings play only D and A, with the two highest strings tuned to the same D. The open chord can work with either major or minor melodies.'}
  };
  var sharps=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  var flats=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
  var tuning=find('guitarTuning'),target=find('tunerTarget'),fretboard=find('tuningFretboard');
  var start=find('tunerStart'),stop=find('tunerStop'),status=find('tunerStatus');
  var pitch=find('tunerPitch'),targetNote=find('tunerTargetNote'),feedback=find('tunerFeedback');
  var meter=find('tunerMeter'),indicator=find('tunerIndicator');
  var context,reference,quietUntil=0,request=null;

  function config(){return tunings[tuning.value]}
  function noteName(midi){return (config().flats?flats:sharps)[midi%12]+(Math.floor(midi/12)-1)}
  function hz(midi){return 440*Math.pow(2,(midi-69)/12)}
  function stringName(i){return 'String '+(6-i)}
  function drawFretboard(){
    fretboard.replaceChildren();
    var header=document.createElement('div');
    header.className='tuning-fret-row tuning-fret-header';
    header.setAttribute('aria-hidden','true');
    ['Open',1,2,3,4,5,6,7,8,9,10,11,12].forEach(function(label){
      var cell=document.createElement('span');
      cell.textContent=label;
      header.append(cell);
    });
    fretboard.append(header);
    var neck=document.createElement('div');
    neck.className='rosewood-neck';
    fretboard.append(neck);
    for(var i=5;i>=0;i--){
      var button=document.createElement('button');
      button.type='button';
      button.className='tuning-fret-row tuning-string neck-string';
      button.dataset.tuningString=i;
      var name=noteName(config().notes[i]);
      button.setAttribute('aria-label','Play '+stringName(i)+', '+name);
      var open=document.createElement('span');
      open.className='tuning-open-note neck-nut';
      open.textContent=name;
      button.append(open);
      for(var fret=1;fret<=12;fret++){
        var cell=document.createElement('span');
        cell.className='neck-fret';
        // Inlays sit between strings, with a pair at the octave.
        if((i===3 && [3,5,7,9].includes(fret)) || (fret===12 && (i===4 || i===2))){
          var dot=document.createElement('i');
          dot.className='neck-inlay';
          dot.setAttribute('aria-hidden','true');
          cell.append(dot);
        }
        button.append(cell);
      }
      neck.append(button);
    }
  }
  function updateTuning(){
    var selected=target.value||'auto';
    find('tuningPurpose').textContent=config().purpose;
    drawFretboard();
    target.replaceChildren(new Option('Auto · nearest string','auto'),...config().notes.map(function(midi,i){
      return new Option(stringName(i)+' · '+noteName(midi),String(i));
    }));
    target.value=selected;
    clearReadout();
  }
  function clearReadout(){
    pitch.textContent='—';
    targetNote.textContent=target.value==='auto'?'Auto':noteName(config().notes[Number(target.value)]);
    feedback.textContent=request&&request.stream?'Pluck one string.':'';
    meter.removeAttribute('data-pitch');
    indicator.style.left='50%';
  }

  async function startAudio(){
    var AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext)throw new Error('Audio is unavailable in this browser.');
    context=context||new AudioContext();
    if(context.state==='suspended')await context.resume();
    return context;
  }
  function stopReference(){
    if(reference){
      reference.stop();
      reference=null;
    }
  }
  async function playReference(button){
    try{
      var audio=await startAudio();
      if(!button.isConnected||!page.classList.contains('on'))return;
      stopReference();
      find('tuningReferenceStatus').textContent='';
      var oscillator=audio.createOscillator(),gain=audio.createGain();
      var now=audio.currentTime;
      oscillator.type='triangle';
      oscillator.frequency.value=hz(config().notes[Number(button.dataset.tuningString)]);
      gain.gain.setValueAtTime(0.001,now);
      gain.gain.exponentialRampToValueAtTime(0.18,now+0.015);
      gain.gain.exponentialRampToValueAtTime(0.001,now+0.95);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      reference=oscillator;
      oscillator.onended=function(){
        oscillator.disconnect();
        gain.disconnect();
        if(reference===oscillator)reference=null;
      };
      quietUntil=now+1.12;
      oscillator.start(now);
      oscillator.stop(now+0.95);
    }catch(error){
      find('tuningReferenceStatus').textContent='Could not play the reference tone.';
    }
  }

  function detectPitch(samples,rate,difference){
    var shortest=Math.floor(rate/450),longest=Math.min(difference.length-2,Math.ceil(rate/55));
    var size=Math.min(2048,samples.length-longest);
    var energy=0;
    for(var i=0;i<size;i++)energy+=samples[i]*samples[i];
    if(energy/size<0.000025)return null;
    // YIN compares the waveform with delayed copies and picks the first convincing period.
    var sum=0;
    difference[0]=1;
    for(var lag=1;lag<=longest+1;lag++){
      var squared=0;
      for(var sample=0;sample<size-1;sample++){
        var delta=samples[sample]-samples[sample+lag];
        squared+=delta*delta;
      }
      sum+=squared;
      difference[lag]=sum?squared*lag/sum:1;
      if(lag>shortest&&difference[lag-1]<0.15&&difference[lag]>difference[lag-1]&&difference[lag-1]<difference[lag-2]){
        var middle=difference[lag-1],before=difference[lag-2],after=difference[lag];
        var offset=(before-after)/(2*(before-2*middle+after));
        return rate/(lag-1+offset);
      }
    }
    return null;
  }
  function showPitch(frequency){
    var midi=69+12*Math.log2(frequency/440),notes=config().notes;
    var index=target.value==='auto'?notes.reduce(function(best,note,i){
      return Math.abs(note-midi)<Math.abs(notes[best]-midi)?i:best;
    },0):Number(target.value);
    var cents=Math.round((midi-notes[index])*100);
    var label=Math.abs(cents)<=3?'In tune':cents<0?'Flat':'Sharp';
    pitch.textContent=noteName(Math.round(midi))+' · '+frequency.toFixed(1)+' Hz';
    var matchingStrings=notes.flatMap(function(note,i){return note===notes[index]?[6-i]:[]});
    var targetStrings=target.value==='auto'&&matchingStrings.length>1?'Strings '+matchingStrings.join(' / '):stringName(index);
    targetNote.textContent=noteName(notes[index])+' · '+targetStrings;
    feedback.textContent=label+' · '+(cents>0?'+':'')+cents+' cents';
    meter.dataset.pitch=label==='In tune'?'in-tune':'off';
    indicator.style.left=(50+Math.max(-50,Math.min(50,cents)))+'%';
  }
  function readMicrophone(session){
    if(context.currentTime<quietUntil){
      clearReadout();
      feedback.textContent='Playing the reference tone.';
      return;
    }
    session.analyser.getFloatTimeDomainData(session.samples);
    var frequency=detectPitch(session.samples,context.sampleRate,session.difference);
    if(frequency)showPitch(frequency);
    else clearReadout();
  }
  function releaseStream(stream){stream.getTracks().forEach(function(track){track.stop()})}
  function stopMicrophone(message){
    var session=request;
    request=null;
    if(session){
      clearInterval(session.timer);
      if(session.source)session.source.disconnect();
      if(session.stream)releaseStream(session.stream);
    }
    start.disabled=false;
    stop.disabled=true;
    status.textContent=message||'';
    clearReadout();
  }
  async function startMicrophone(){
    if(request)return;
    if(!navigator.mediaDevices?.getUserMedia){
      stopMicrophone('Microphone access is unavailable here. Open Gainly over HTTPS or on localhost.');
      return;
    }
    var session={};
    request=session;
    if(reference)stopReference();
    start.disabled=true;
    stop.disabled=false;
    status.textContent='Waiting for microphone permission…';
    try{
      var audio=await startAudio();
      if(request!==session)return;
      var stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(request!==session){releaseStream(stream);return}
      session.stream=stream;
      session.source=audio.createMediaStreamSource(stream);
      session.analyser=audio.createAnalyser();
      session.analyser.fftSize=8192;
      session.samples=new Float32Array(session.analyser.fftSize);
      session.difference=new Float32Array(Math.ceil(audio.sampleRate/55)+2);
      session.source.connect(session.analyser);
      stream.getTracks().forEach(function(track){
        track.addEventListener('ended',function(){
          if(request===session)stopMicrophone('The microphone disconnected.');
        });
      });
      status.textContent='Listening';
      clearReadout();
      session.timer=setInterval(function(){readMicrophone(session)},100);
    }catch(error){
      if(request!==session)return;
      stopMicrophone(error.name==='NotAllowedError'?'Microphone permission was denied.':
        error.name==='NotFoundError'?'No microphone was found.':'Could not start the microphone.');
    }
  }
  tuning.replaceChildren(...Object.entries(tunings).map(function(entry){return new Option(entry[1].name,entry[0])}));
  tuning.addEventListener('change',updateTuning);
  target.addEventListener('change',clearReadout);
  fretboard.addEventListener('click',function(event){
    var button=event.target.closest('[data-tuning-string]');
    if(button)playReference(button);
  });
  start.addEventListener('click',startMicrophone);
  stop.addEventListener('click',function(){stopMicrophone('Microphone stopped.')});
  window.stopGuitarTuning=function(){
    stopReference();
    stopMicrophone();
    find('tuningReferenceStatus').textContent='';
  };
  window.addEventListener('pagehide',window.stopGuitarTuning);
  updateTuning();
})();
