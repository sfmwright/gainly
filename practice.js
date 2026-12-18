function countInBanner(id, prefix) {
  return `<div class="count-in-banner" id="${id}" hidden role="dialog" aria-modal="true" aria-labelledby="${prefix}Exercise" aria-describedby="${prefix}Guidance"><div class="count-in-dialog"><div class="count-in-copy"><small>UP NEXT</small><strong id="${prefix}Exercise"></strong><p id="${prefix}Guidance"></p></div><div class="count-in-number"><small>COUNT IN</small><strong id="${prefix}Beat">—</strong></div></div></div>`;
}

// Exercise previews keep their slightly quieter mix.
function practiceClick(ac, accent, subdivision, when, preview = false) {
  const start = when == null ? ac.currentTime : Math.max(ac.currentTime, when);
  const duration = subdivision ? .045 : .065;
  const volume = preview
    ? (subdivision ? .05 : accent ? .15 : .09)
    : (subdivision ? .055 : accent ? .17 : .10);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.value = subdivision ? 460 : accent ? 1000 : 680;
  gain.gain.setValueAtTime(.001, start);
  gain.gain.linearRampToValueAtTime(volume, start + .004);
  gain.gain.exponentialRampToValueAtTime(.001, start + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + .005);
  return osc;
}

(function(){
  'use strict';
  const pulseCount=5, pulseSpacingMs=450, pulseMs=200, quietMs=500;
  const warningMs=(pulseCount-1)*pulseSpacingMs+pulseMs+quietMs;
  const warningOptions = {
    countIn: 'Before repeat count-in',
    always: 'Always',
    off: 'Off'
  };
  var openMidi=[64,59,55,50,45,40], stringNames=['e','B','G','D','A','E'], fretLimit=24;
  var noteDurationOptions=[['whole','Whole'],['dotted-whole','Dotted whole'],['whole-triplet','Whole triplet'],['half','Half'],['dotted-half','Dotted half'],['half-triplet','Half-note triplet'],['quarter','Quarter'],['dotted-quarter','Dotted quarter'],['quarter-triplet','Quarter-note triplet'],['eighth','Eighth'],['dotted-eighth','Dotted eighth'],['eighth-triplet','Eighth-note triplet'],['sixteenth','Sixteenth'],['dotted-sixteenth','Dotted sixteenth'],['sixteenth-triplet','Sixteenth-note triplet']];
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      noteDurationBeats, exerciseSoundEvents, timeSignatureBeats, alignTabBarBoundary,
      exerciseBars, restsToFillExerciseBar, editBar, routineDuration, formatTime,
      countInBeats, repetitionEvents
    };
    return;
  }
  const lastIterationBanner = '<div class="count-in-banner" id="lastIterationWarning" role="status" hidden>'+
    '<div class="count-in-dialog"><div class="count-in-copy"><small>UP NEXT</small>'+
    '<strong>Last iteration</strong><p></p></div>'+
    '<div class="exercise-property-actions"><button class="btn" type="button" id="warningPause">Pause</button>'+
    '<button class="btn" type="button" id="warningStop">Stop</button></div></div></div>';
  var exerciseGuidanceLimit=10000;
  var app=document.getElementById('practiceApp'), exerciseApp=document.getElementById('exerciseApp'), routines=loadRoutines(), exercises=[], customExercises=[], exerciseFolders=loadExerciseFolders(), expandedExerciseFolders=Object.create(null), editingId=null, draft=null, exerciseDraft=null, editingExerciseId=null;
  var exercisePreview={playing:false,paused:false,index:-1,timer:null,due:0,oscillators:[],clicks:[],audio:null,tempo:80,feedback:null,feedbackTimer:null,addNoteDuration:'eighth',currentMessage:'',selectedBar:0,undoBar:null};
  var runner={playing:false,paused:false,routine:null,setIndex:0,rep:0,noteIndex:0,totalIterations:0,completedIterations:0,lastCountInBeats:0,currentMessage:'',sequence:[],seekSelected:false,metronomeTimer:null,metronomeIndex:0,metronomeSubdivisionCount:1,metronomeBeatMs:0,metronomeNextAt:0,noteAudioAt:0,noteDuePerformance:0,noteOscillators:[],clickOscillators:[],noteScheduleEvents:[],noteScheduleIndex:0,noteScheduleTimer:null,audioStateHandler:null,audioResumePromise:null,stageTimer:null,stageDue:0,stageRemaining:0,stageCallback:null,stagePhase:'',countInBeatsRemaining:0,countInBeatsTotal:0,countdownEndAt:0,countdownRemaining:0,countdownTimer:null,audio:null};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function loadRoutines(){return GainlyStorage.routines.load()}
  function saveRoutines(){return GainlyStorage.routines.save(routines)}
  function loadCustomExercises(){return GainlyStorage.exercises.load()}
  function saveCustomExercises(){return GainlyStorage.exercises.save(customExercises)}
  function loadExerciseFolders(){return GainlyStorage.folders.load().filter(function(x){return typeof x==='string'})}
  function saveExerciseFolders(){return GainlyStorage.folders.save(exerciseFolders)}
  var shareFormat='fretwise-share',shareVersion=1,shareFileLimit=5*1024*1024,shareDurations=noteDurationOptions.map(function(option){return option[0]}),shareSubdivisions=['quarter','eighth','triplet','sixteenth'],shareTechniques=['hammer-on','pull-off','tap','downstroke','upstroke','legato','slide','slide-in','slide-out','bend-1','bend-2','bend-3','bend-4'],shareStrings=['high-e','B','G','D','A','low-E'];
  function setShareStatus(kind,message){var el=document.getElementById(kind==='routine'?'routineShareStatus':'exerciseShareStatus');if(el)el.textContent=message}
  function safeFilename(name){return String(name||'share').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'share'}
  function makeLocalId(prefix,reserved){var id;do{id=prefix+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)}while(routines.some(function(item){return item.id===id})||customExercises.some(function(item){return item.id===id})||(reserved||[]).indexOf(id)>=0);if(reserved)reserved.push(id);return id}

  function stepTones(step){
    return !step||step.type==='rest'?[]:step.type==='chord'?step.tones:[step];
  }
  function cloneExerciseStep(step){
    return step.type==='chord'?Object.assign({},step,{tones:step.tones.map(function(tone){return Object.assign({},tone)})}):Object.assign({},step);
  }
  function serializedStep(step){
    function tone(note){
      return {string:shareStrings[note.string],fret:note.fret,technique:note.technique||'',finger:note.finger||null};
    }
    var saved={type:step.type,duration:step.duration,message:step.message||''};
    if(step.type==='rest')return Object.assign(saved,{letRing:!!step.letRing});
    if(step.type==='chord')return Object.assign(saved,{tones:step.tones.map(tone),strum:!!step.strum});
    return Object.assign(saved,tone(step));
  }
  function sharedExerciseData(source){
    var ex=normalizeExercise(source);
    return {id:String(source.id||''),name:ex.name,description:ex.description||'',guidance:ex.guidance||'',folderPath:ex.folderPath||'',
      timeSignature:ex.timeSignature,defaultSubdivision:ex.defaultSubdivision,notes:ex.notes.map(serializedStep)};
  }
  // Preserve numeric strings from older files without coercing booleans, null or arrays.
  function sharedInteger(value, min, max) {
    if (typeof value === 'string' && value.trim()) value = Number(value);
    return Number.isInteger(value) && value >= min && value <= max;
  }
  function validateSharedTone(tone){
    if(!tone||!shareStrings.includes(tone.string)||!Number.isInteger(tone.fret)||tone.fret<0||tone.fret>24||
      (tone.technique&&!shareTechniques.includes(tone.technique))||
      (tone.finger!=null&&!sharedInteger(tone.finger,1,4)))return null;
    return {string:tone.string,fret:tone.fret,technique:tone.technique||'',finger:tone.finger==null?null:+tone.finger};
  }
  function validateSharedStep(step){
    if(!step||!shareDurations.includes(step.duration)||typeof(step.message||'')!=='string'||(step.message||'').length>100)return null;
    var result={type:step.type,duration:step.duration,message:step.message||''};
    if(step.type==='rest'){
      if(step.letRing!=null && typeof step.letRing!=='boolean')return null;
      return Object.assign(result,{letRing:!!step.letRing});
    }
    if(step.type==='chord'){
      if(!Array.isArray(step.tones)||step.tones.length<2||step.tones.length>6||(step.strum!=null&&typeof step.strum!=='boolean'))return null;
      var tones=step.tones.map(validateSharedTone);
      if(tones.some(function(tone){return !tone})||new Set(tones.map(function(tone){return tone.string})).size!==tones.length)return null;
      return Object.assign(result,{tones:tones,strum:!!step.strum});
    }
    var tone=step.type==='note'&&validateSharedTone(step);
    return tone?Object.assign(result,tone):null;
  }
  function validateSharedExercise(value){
    if(!value||typeof value.id!=='string'||!value.id||value.id.length>120||typeof value.name!=='string'||!value.name.trim()||
      (value.folderPath!=null&&typeof value.folderPath!=='string')||
      value.name.length>60||typeof value.description!=='string'||value.description.length>240||
      typeof value.guidance!=='string'||value.guidance.length>exerciseGuidanceLimit||value.timeSignature!=='4/4'||
      !shareSubdivisions.includes(value.defaultSubdivision)||!Array.isArray(value.notes)||!value.notes.length||value.notes.length>1000)return null;
    var notes=value.notes.map(validateSharedStep);
    if(notes.some(function(note){return !note}))return null;
    return {id:value.id,name:value.name.trim(),description:value.description,guidance:value.guidance,folderPath:cleanFolderPath(value.folderPath),
      timeSignature:'4/4',defaultSubdivision:value.defaultSubdivision,notes:notes};
  }
  function validateSharedRoutine(value) {
    if (!value || typeof value.name !== 'string' || !value.name.trim() || value.name.length > 60 ||
        !Array.isArray(value.sets) || !value.sets.length || value.sets.length > 100) return null;
    const sets = [];
    for (const set of value.sets) {
      if (!set || typeof set.exerciseId !== 'string' || !set.exerciseId ||
          !sharedInteger(set.reps, 1, 50) || !sharedInteger(set.tempo, 40, 220) ||
          !sharedInteger(set.countIn, 0, 30) || typeof set.countInBetweenReps !== 'boolean' ||
          (set.lastWarning !== undefined && (typeof set.lastWarning !== 'string' || !Object.hasOwn(warningOptions, set.lastWarning))) ||
          !shareSubdivisions.includes(set.subdivision)) return null;
      sets.push({
        exerciseId: set.exerciseId, reps: +set.reps, tempo: +set.tempo, countIn: +set.countIn,
        countInBetweenReps: set.countInBetweenReps, lastWarning: set.lastWarning, subdivision: set.subdivision
      });
    }
    return {name: value.name.trim(), sets};
  }
  function newSharePackage(kind,value){return Object.assign({format:shareFormat,version:shareVersion,kind:kind},value)}
  function downloadShareFile(name,payload){try{var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=safeFilename(name)+'.json';document.body.appendChild(link);link.click();link.remove();setTimeout(function(){URL.revokeObjectURL(url)},1000);return true}catch(e){return false}}
  function exportExercise(id){var ex=customExercises.find(function(item){return item.id===id});if(!ex||!downloadShareFile('gainly-exercise-'+ex.name,newSharePackage('exercise',{exercise:sharedExerciseData(ex)})))setShareStatus('exercise','Could not export this exercise.');else setShareStatus('exercise','Exercise exported as a JSON file.')}
  function exportExerciseGroup(folder){
    folder=cleanFolderPath(folder);
    function inScope(path){
      path=cleanFolderPath(path);
      return !folder||path===folder||path.startsWith(folder+' / ');
    }
    var folders=exerciseFolders.filter(inScope).map(cleanFolderPath).filter(Boolean);
    var items=customExercises.filter(function(ex){return inScope(ex.folderPath)}).map(sharedExerciseData);
    var payload=newSharePackage('exercise-group',{folders:folders,exercises:items});
    if(new Blob([JSON.stringify(payload,null,2)]).size>shareFileLimit){
      setShareStatus('exercise','This export exceeds 5 MB. Export smaller folders or individual exercises.');
      return;
    }
    var name=folder?folder.split(' / ').pop():'library';
    if(!downloadShareFile('gainly-exercises-'+name,payload)){
      setShareStatus('exercise','Could not export this exercise group.');
      return;
    }
    setShareStatus('exercise',folder?'Folder exported as a JSON file.':'Exercise library exported as a JSON file.');
  }
  function exportRoutine(id){var routine=routines.find(function(item){return item.id===id});if(!routine){setShareStatus('routine','Could not find this routine.');return}var seen=Object.create(null),dependencies=[];for(var i=0;i<routine.sets.length;i++){var ex=exercise(routine.sets[i].exerciseId);if(!ex){setShareStatus('routine','This routine refers to an unavailable exercise.');return}if(!seen[ex.id]){seen[ex.id]=true;dependencies.push(sharedExerciseData(ex))}}var portable={name:routine.name,sets:routine.sets.map(function(s){var ex=exercise(s.exerciseId);return{exerciseId:ex.id,reps:+s.reps,tempo:+s.tempo,countIn:+s.countIn||0,countInBetweenReps:!!s.countInBetweenReps,lastWarning:s.lastWarning,subdivision:s.subdivision||ex.defaultSubdivision||'quarter'}})},payload=newSharePackage('routine',{routine:portable,exercises:dependencies});if(!downloadShareFile('gainly-routine-'+routine.name,payload))setShareStatus('routine','Could not export this routine.');else setShareStatus('routine','Routine exported with its exercises as a JSON file.')}
  function openShareFilePicker(kind){var input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=function(){if(input.files&&input.files[0])readShareFile(input.files[0],kind)};input.click()}
  function readShareFile(file,expectedKind){if(file.size>shareFileLimit){setShareStatus(expectedKind,'Share files must be 5 MB or smaller.');return}var reader=new FileReader();reader.onerror=function(){setShareStatus(expectedKind,'Could not read that file.')};reader.onload=function(){try{var payload=JSON.parse(String(reader.result||''));if(!payload||payload.format!==shareFormat||payload.version!==shareVersion)throw new Error('This is not a supported Gainly share file.');if(expectedKind==='exercise'&&payload.kind==='exercise-group'){importExerciseGroup(payload);return}if(payload.kind!==expectedKind)throw new Error(expectedKind==='routine'?'Choose a routine share file.':'Choose an exercise or exercise group share file.');if(expectedKind==='exercise'){var one=validateSharedExercise(payload.exercise);if(!one)throw new Error('The exercise file is incomplete or invalid.');importSharedItems([one],null,expectedKind);return}var routine=validateSharedRoutine(payload.routine),sourceExercises=payload.exercises;if(!routine||!Array.isArray(sourceExercises)||!sourceExercises.length||sourceExercises.length>100)throw new Error('The routine file is incomplete or invalid.');var byId=Object.create(null),validExercises=[];for(var i=0;i<sourceExercises.length;i++){var item=validateSharedExercise(sourceExercises[i]);if(!item||byId[item.id])throw new Error('The routine contains an invalid or duplicate exercise.');byId[item.id]=item;validExercises.push(item)}if(routine.sets.some(function(s){return!byId[s.exerciseId]}))throw new Error('The routine file is missing one or more exercises.');importSharedItems(validExercises,routine,expectedKind)}catch(error){setShareStatus(expectedKind,error.message||'Could not import this file.')}};reader.readAsText(file)}
  function importExerciseGroup(payload){
    if(!Array.isArray(payload.exercises)||!Array.isArray(payload.folders)||
        (!payload.exercises.length&&!payload.folders.length)||
        payload.folders.some(function(folder){return typeof folder!=='string'||!cleanFolderPath(folder)})){
      throw new Error('The exercise group file is incomplete or invalid.');
    }
    var ids=new Set(),items=payload.exercises.map(function(source){
      var item=validateSharedExercise(source);
      if(!item||typeof source.folderPath!=='string'||ids.has(item.id)){
        throw new Error('The group contains an invalid or duplicate exercise.');
      }
      ids.add(item.id);
      return item;
    });
    importSharedItems(items,null,'exercise',payload.folders);
  }
  function importSharedItems(sourceExercises,sourceRoutine,kind,sourceFolders){var oldExercises=customExercises.slice(),oldRoutines=routines.slice(),reserved=[],idMap=Object.create(null),added=[];sourceExercises.forEach(function(source){var copy=JSON.parse(JSON.stringify(source));copy.id=makeLocalId('shared-exercise',reserved);idMap[source.id]=copy.id;added.push(copy)});var oldFolders=exerciseFolders.slice();if(sourceFolders){sourceFolders.concat(added.map(function(item){return item.folderPath})).filter(Boolean).forEach(ensureFolderPath);if(!saveExerciseFolders()){exerciseFolders=oldFolders;setShareStatus(kind,'Could not save imported folders. Check available browser storage.');return}}customExercises=customExercises.concat(added);if(!saveCustomExercises()){customExercises=oldExercises;if(sourceFolders){exerciseFolders=oldFolders;saveExerciseFolders()}setShareStatus(kind,'Could not save imported exercises. Check available browser storage.');return}if(sourceRoutine){var imported={id:makeLocalId('shared-routine',reserved),name:sourceRoutine.name,sets:sourceRoutine.sets.map(function(s){return{exerciseId:idMap[s.exerciseId],reps:s.reps,tempo:s.tempo,countIn:s.countIn,countInBetweenReps:s.countInBetweenReps,lastWarning:s.lastWarning,subdivision:s.subdivision}})};routines=routines.concat([imported]);if(!saveRoutines()){routines=oldRoutines;customExercises=oldExercises;saveCustomExercises();setShareStatus(kind,'Could not save the routine. Check available browser storage.');return}}render();setShareStatus(kind,sourceRoutine?'Routine and '+added.length+' exercise'+(added.length===1?'':'s')+' imported.':sourceFolders?'Exercise group imported ('+added.length+' exercise'+(added.length===1?'':'s')+').':'Exercise imported.')}

  function normalizeExercise(ex){
    var names={'high-e':0,e:0,B:1,G:2,D:3,A:4,'low-E':5,E:5};
    function tone(note){
      return {string:typeof note.string==='string'?names[note.string]:+note.string,fret:+note.fret,
        technique:shareTechniques.includes(note.technique)?note.technique:'',
        finger:Number.isInteger(+note.finger)&&+note.finger>=1&&+note.finger<=4?+note.finger:null};
    }
    var fallback=ex.defaultNoteDuration||'eighth';
    return Object.assign({},ex,{timeSignature:ex.timeSignature||'4/4',defaultSubdivision:ex.defaultSubdivision||'quarter',
      notes:(ex.notes||[]).map(function(note){
        if(Array.isArray(note))return Object.assign({type:'note',duration:note[2]||fallback,message:note[3]||''},
          tone({string:+note[0],fret:note[1],technique:note[4],finger:note[5]}));
        var step={type:note.type||'note',duration:note.duration||fallback,message:note.message||''};
        if(step.type==='rest')return Object.assign(step,{letRing:!!note.letRing});
        if(step.type==='chord')return Object.assign(step,{tones:note.tones.map(tone),strum:!!note.strum});
        return Object.assign(step,tone(note));
      })});
  }
  function refreshExercises(){customExercises=loadCustomExercises();exercises=customExercises.map(normalizeExercise)}
  function exercise(id){if(id==='__gainly_single_exercise__'&&singlePlayback)return singlePlayback.exercise;return exercises.find(function(x){return x.id===id})}
  function buildSequence(r){var sequence=[];(r.sets||[]).forEach(function(s,setIndex){var ex=exercise(s.exerciseId);if(!ex)return;for(var repIndex=0;repIndex<Math.max(1,+s.reps||1);repIndex++)ex.notes.forEach(function(note,noteIndex){sequence.push({setIndex:setIndex,repIndex:repIndex,noteIndex:noteIndex})})});return sequence}
  function sequencePosition(){return runner.sequence.findIndex(function(n){return n.setIndex===runner.setIndex&&n.repIndex===runner.rep&&n.noteIndex===runner.noteIndex})}
  function latestNoteMessage(ex,index){var message='';for(var i=0;i<=index&&i<ex.notes.length;i++){var next=(ex.notes[i].message||'').trim();if(next)message=next}return message}
  function stepMessage(step){return(step.message||'').trim()}
  function showRoutineNoteMessage(message){runner.currentMessage=message||'';var el=document.getElementById('routineNoteMessage');if(el){el.textContent=runner.currentMessage;el.hidden=!runner.currentMessage}}
  function showExercisePreviewMessage(message){exercisePreview.currentMessage=message||'';var el=document.getElementById('exercisePreviewMessage');if(el){el.textContent=exercisePreview.currentMessage;el.hidden=!exercisePreview.currentMessage}}
  function iterationStarts(){return runner.sequence.map(function(note,index){return{note:note,index:index}}).filter(function(entry){return entry.note.noteIndex===0})}
  function iterationPosition(){var current=runner.sequence[sequencePosition()];return current?iterationStarts().findIndex(function(entry){return entry.note.setIndex===current.setIndex&&entry.note.repIndex===current.repIndex}):-1}
  function routineNextFret(){if(!runner.routine)return null;var s=runner.routine.sets[runner.setIndex],ex=s&&exercise(s.exerciseId);if(!s||!ex)return null;for(var n=runner.noteIndex+1;n<ex.notes.length;n++)if(ex.notes[n].type!=='rest')return ex.notes[n];if(runner.rep+1<Math.max(1,+s.reps||1))return ex.notes.find(function(step){return step.type!=='rest'})||null;for(var i=runner.setIndex+1;i<runner.routine.sets.length;i++){var nextSet=runner.routine.sets[i],nextEx=exercise(nextSet.exerciseId);if(nextEx&&nextEx.notes.length)return nextEx.notes.find(function(step){return step.type!=='rest'})||null}return null}
  function updateNavigation(){var prev=document.getElementById('routinePreviousNote'),next=document.getElementById('routineNextNote'),prevIteration=document.getElementById('routinePreviousIteration'),nextIteration=document.getElementById('routineNextIteration'),enabled=runner.paused&&runner.stagePhase==='note',at=enabled?sequencePosition():-1,iteration=enabled?iterationPosition():-1,iterations=iterationStarts();if(prev)prev.disabled=!enabled||at<=0;if(next)next.disabled=!enabled||at<0||at>=runner.sequence.length-1;if(prevIteration)prevIteration.disabled=!enabled||iteration<=0;if(nextIteration)nextIteration.disabled=!enabled||iteration<0||iteration>=iterations.length-1}
  function seekNote(direction){if(!runner.paused||runner.stagePhase!=='note')return;var at=sequencePosition(),target=runner.sequence[at+direction];if(!target)return;runner.setIndex=target.setIndex;runner.rep=target.repIndex;runner.noteIndex=target.noteIndex;runner.stageCallback=null;runner.stageRemaining=0;runner.seekSelected=true;var s=runner.routine.sets[runner.setIndex],ex=exercise(s.exerciseId),note=ex.notes[runner.noteIndex];showRoutineNoteMessage(stepMessage(note));drawFretboard(note,ex,'routineFret',routineNextFret());updateProgress(ex.name+' · Paused · '+(note.type==='rest'?(note.letRing?'Let ring':'Rest'):'Note')+' '+(runner.noteIndex+1)+' of '+ex.notes.length);updateNavigation()}
  function seekIteration(direction){if(!runner.paused||runner.stagePhase!=='note')return;var starts=iterationStarts(),position=iterationPosition(),target=starts[position+direction];if(!target)return;runner.setIndex=target.note.setIndex;runner.rep=target.note.repIndex;runner.noteIndex=0;runner.stageCallback=null;runner.stageRemaining=0;runner.seekSelected=true;var s=runner.routine.sets[runner.setIndex],ex=exercise(s.exerciseId),note=ex.notes[0];showRoutineNoteMessage(stepMessage(note));drawFretboard(note,ex,'routineFret',routineNextFret());updateProgress(ex.name+' · Paused · Iteration '+(runner.rep+1)+' of '+s.reps);updateNavigation()}
  function formatTime(ms){var s=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(s/60);return String(m).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
  function noteDurationBeats(note){var base={whole:4,half:2,quarter:1,eighth:.5,sixteenth:.25},duration=note.duration||'eighth',parts=duration.match(/^(dotted|whole-triplet|half-triplet|quarter-triplet|eighth-triplet|sixteenth-triplet)-(whole|half|quarter|eighth|sixteenth)$/);if(parts)return base[parts[2]]*(parts[1]==='dotted'?1.5:2/3);var triplet=duration.match(/^(whole|half|quarter|eighth|sixteenth)-triplet$/);if(triplet)return base[triplet[1]]*2/3;return base[duration]||.5}

  function countInBeats(set, inherited) {
    return Math.max(0, Math.min(30, Math.round(+set.countIn || 0))) || inherited;
  }

  function hasLastIterationWarning(set, beats) {
    if (set.reps <= 1 || set.lastWarning === 'off') return false;
    return set.lastWarning === 'always' || (set.countInBetweenReps && beats > 0);
  }

  function routineDuration(routine, lookup = exercise) {
    var inherited = 0;
    return (routine.sets || []).reduce(function(total, set) {
      var ex = lookup(set.exerciseId);
      if (!ex) return total;
      inherited = countInBeats(set, inherited);
      var reps = Math.max(1, +set.reps || 1);
      var beats = ex.notes.reduce((sum, note) => sum + noteDurationBeats(note), 0);
      var leadIn = inherited * (set.countInBetweenReps ? reps : 1);
      var warning = hasLastIterationWarning(set, inherited) ? warningMs : 0;
      return total + warning + (leadIn + beats * reps) * 60000 / (+set.tempo || 80);
    }, 0);
  }
  function updateProgress(message){var r=runner.routine,sets=r&&r.sets||[],count=sets.length,done=runner.completedIterations,total=runner.totalIterations,setIndex=Math.min(runner.setIndex,Math.max(0,count-1)),s=sets[setIndex],ex=s&&exercise(s.exerciseId),setLabel=document.getElementById('routineSetProgress'),exerciseLabel=document.getElementById('routineExercise'),iterationLabel=document.getElementById('routineIterationProgress'),tempoLabel=document.getElementById('routineTempo'),fill=document.getElementById('routineProgressFill'),track=document.getElementById('routineProgressTrack'),text=document.getElementById('routineProgressText');if(exerciseLabel)exerciseLabel.textContent=ex?'Exercise: '+ex.name:'Exercise: —';if(setLabel)setLabel.textContent=count?'Set '+(Math.min(runner.setIndex+1,count))+' of '+count:'Set — of —';if(iterationLabel)iterationLabel.textContent=s?'Iteration '+Math.min(runner.rep+1,+s.reps)+' of '+s.reps:'Iteration — of —';if(tempoLabel)tempoLabel.textContent=s?(+s.tempo||80)+' BPM':'— BPM';if(fill)fill.style.width=(total?Math.min(100,done/total*100):0)+'%';if(track)track.setAttribute('aria-valuenow',String(done));if(track)track.setAttribute('aria-valuemax',String(total));if(text)text.textContent=done+' / '+total+' total iterations completed';if(message)setStatus(message)}
  function stopTabScroll(host){if(host._tabScrollFrame)cancelAnimationFrame(host._tabScrollFrame);host._tabScrollFrame=0;host._tabScrollLastTime=0}
  function startTabScroll(host,speed){host._tabScrollSpeed=speed;if(host._tabScrollFrame)return;function step(time){var active=host.id==='exercisePreviewTab'?exercisePreview.playing:runner.playing&&!runner.paused;if(!active){host._tabScrollFrame=0;host._tabScrollLastTime=0;return}var elapsed=host._tabScrollLastTime?Math.max(0,(time-host._tabScrollLastTime)/1000):0;host._tabScrollLastTime=time;var maxScroll=Math.max(0,host.scrollWidth-host.clientWidth);host.scrollLeft=Math.min(maxScroll,host.scrollLeft+host._tabScrollSpeed*elapsed);if(host.scrollLeft>=maxScroll){host._tabScrollFrame=0;host._tabScrollLastTime=0;return}host._tabScrollFrame=requestAnimationFrame(step)}host._tabScrollFrame=requestAnimationFrame(step)}
  function scrollRoutinePlayerToBottom(){var player=document.getElementById('routinePlayer');if(!player)return;requestAnimationFrame(function(){requestAnimationFrame(function(){var bottom=player.getBoundingClientRect().bottom+window.pageYOffset;window.scrollTo({top:Math.max(0,bottom-window.innerHeight),behavior:'smooth'})})})}
  function resetTabScroll(host){stopTabScroll(host);host.scrollLeft=0}

  function timeSignatureBeats(ex){var match=String(ex&&ex.timeSignature||'4/4').match(/^(\d+)\/(\d+)$/),numerator=match?+match[1]:4,denominator=match?+match[2]:4;return numerator*4/denominator}
  function alignTabBarBoundary(beats,beatsPerBar){var boundary=Math.round(beats/beatsPerBar)*beatsPerBar;return Math.abs(beats-boundary)<1e-7?boundary:beats}
  function exerciseBars(notes,includeTrailingBars){var beat=0,per=4,bars=[];(notes||[]).forEach(function(note,index){var bar=Math.floor((beat+1e-7)/per);while(bars.length<=bar)bars.push({start:index,end:index,beats:0,endBeat:beat});var duration=noteDurationBeats(note);beat+=duration;bars[bar].end=index+1;bars[bar].beats+=duration;bars[bar].endBeat=beat});if(includeTrailingBars){while(beat>bars.length*per+1e-7)bars.push({start:notes.length,end:notes.length,beats:0,endBeat:beat})}return bars.length?bars:[{start:0,end:0,beats:0,endBeat:0}]}
  function restsToFillExerciseBar(bar,index){
    if(!bar)return [];
    // Straight, dotted and triplet durations are all exact in 24 ticks per beat.
    var ticksPerBeat=24,remaining=Math.round(((index+1)*4-bar.endBeat)*ticksPerBeat);
    if(remaining<=0)return [];
    var options=noteDurationOptions.map(function(option){
      return {duration:option[0],ticks:Math.round(noteDurationBeats({duration:option[0]})*ticksPerBeat)};
    }).sort(function(a,b){return b.ticks-a.ticks});
    var best=[[]];
    for(var ticks=1;ticks<=remaining;ticks++){
      options.forEach(function(option){
        var previous=best[ticks-option.ticks];
        if(previous&&(!best[ticks]||previous.length+1<best[ticks].length)){
          best[ticks]=[option.duration].concat(previous);
        }
      });
    }
    return (best[remaining]||[]).map(function(duration){
      return {type:'rest',duration:duration,letRing:false,message:''};
    });
  }
  function fillExerciseBar(index){
    if(!exerciseDraft)return;
    var notes=exerciseDraft.notes,bar=exerciseBars(notes,true)[index],rests=restsToFillExerciseBar(bar,index);
    if(!rests.length)return;
    if(exercisePreview.playing||exercisePreview.paused)stopPreviewAudio();
    notes.splice(bar.end,0,...rests);
    setExerciseSelection([bar.end],bar.end);
    exercisePreview.selectedBar=index;
    exercisePreview.undoBar=null;
    renderExerciseBuilder();
  }

  function bindExerciseBarMoveButtons(root){if(!root)return;root.querySelectorAll('[data-action="move-exercise-bar-up"],[data-action="move-exercise-bar-down"]').forEach(function(button){button.addEventListener('click',function(event){event.preventDefault();event.stopPropagation();changeExerciseBar(button.dataset.action==='move-exercise-bar-up'?'up':'down',+button.dataset.index)})})}

  function editBar(notes, action, index, undo) {
    if (action === 'undo') {
      if (!undo) return null;
      notes.splice(undo.at, 0, ...undo.notes);
      return {selected: undo.bar};
    }
    var bars = exerciseBars(notes);
    var bar = bars[index];
    if (!bar || bar.start === bar.end) return null;
    var length = bar.end - bar.start;
    if (action === 'delete') {
      var removed = notes.splice(bar.start, length);
      return {
        selected: Math.max(0, Math.min(index, bars.length - 2)),
        undo: {at: bar.start, notes: removed, bar: index}
      };
    }
    if (action === 'duplicate') {
      var copy = notes.slice(bar.start, bar.end).map(cloneExerciseStep);
      notes.splice(bar.end, 0, ...copy);
      var selected = exerciseBars(notes).findIndex(b => b.start <= bar.end && bar.end < b.end);
      return {selected, reveal: [bar.end, bar.end + length - 1]};
    }
    if (action !== 'up' && action !== 'down') return null;
    var target = index + (action === 'up' ? -1 : 1);
    if (!bars[target] || bars[target].start === bars[target].end) return null;
    // In either direction the later bar moves before its neighbour.
    var first = Math.min(index, target);
    var left = bars[first], right = bars[first + 1];
    var earlier = notes.slice(left.start, left.end);
    var later = notes.slice(right.start, right.end);
    var padding = restsToFillExerciseBar(right, first + 1);
    notes.splice(left.start, right.end - left.start, ...later, ...padding, ...earlier);
    return {selected: target};
  }

  function changeExerciseBar(action, index) {
    if (!exerciseDraft) return;
    if (exercisePreview.playing || exercisePreview.paused) stopPreviewAudio();
    var result = editBar(exerciseDraft.notes, action, index, exercisePreview.undoBar);
    if (!result) return;
    exercisePreview.undoBar = result.undo || null;
    selectExerciseBar(result.selected);
    if (result.reveal) revealExerciseTabSteps(...result.reveal);
  }
  function drawTab(ex,targetId,index){
    var host=document.getElementById(targetId);if(!host)return;
    var notes=ex&&ex.notes||[];
    if(!notes.length){host.innerHTML='<div class="tab-empty">Add notes or rests to see the tab.</div>';return}
    var beatsPerBar=timeSignatureBeats(ex),unit=156,left=92,top=62,gap=28,labels=['e','B','G','D','A','E'],widths=notes.map(function(n){return noteDurationBeats(n)}),starts=[],cursor=0;
    widths.forEach(function(beats){starts.push(alignTabBarBoundary(cursor,beatsPerBar));cursor+=beats});
    cursor=alignTabBarBoundary(cursor,beatsPerBar);var playbackBar=index>=0?Math.floor(starts[index]/beatsPerBar):-1;
    var bars=Math.max(1,Math.ceil(cursor/beatsPerBar)),contentBeats=bars*beatsPerBar,tailSpace=Math.max(0,(host.clientWidth||600)/2),width=left+contentBeats*unit+20+tailSpace,height=top+5*gap+72,bottom=top+5*gap+12,hasFingerRow=notes.some(function(note){return note.type==='note'&&Number.isInteger(+note.finger)&&+note.finger>0});
    var svg='<svg class="exercise-tab-svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="'+(targetId==='exercisePreviewTab'&&exerciseDraft?'group':'img')+'" aria-label="Guitar tab in '+(ex.timeSignature||'4/4')+', '+notes.length+' steps across '+bars+' bars">';
    for(var bar=0;bar<=bars;bar++){var barX=left+bar*beatsPerBar*unit;if(bar===playbackBar)svg+='<rect class="tab-playback-bar" x="'+barX+'" y="'+(top-14)+'" width="'+(beatsPerBar*unit)+'" height="'+(bottom-top+26)+'"/>';svg+='<line x1="'+barX+'" y1="'+(top-10)+'" x2="'+barX+'" y2="'+bottom+'" class="tab-bar-line"/>';if(bar<bars)svg+='<text x="'+(barX+5)+'" y="15" class="tab-bar-number'+(targetId==='exercisePreviewTab'&&exercisePreview.selectedBar===bar?' selected-bar':'')+'"'+(targetId==='exercisePreviewTab'&&exerciseDraft?' data-bar-index="'+bar+'" tabindex="0" role="button" aria-label="Select bar '+(bar+1)+'"':'')+'>'+(bar+1)+'</text>'}
    for(var s=0;s<6;s++){var y=top+s*gap;svg+='<text x="4" y="'+(y+4)+'" class="tab-string-label">'+labels[s]+'</text><line x1="18" y1="'+y+'" x2="'+(left+contentBeats*unit)+'" y2="'+y+'" class="tab-string-line"/>'}

    var meter=(ex.timeSignature||'4/4').split('/');
    svg+='<g class="tab-notation" role="img" aria-label="Treble clef, '+esc(meter.join('/'))+' time">'+
      '<text x="39" y="'+(top+3.6*gap)+'" text-anchor="middle" class="tab-clef" aria-hidden="true">𝄞</text>'+
      '<text x="73" y="'+(top+2.15*gap)+'" text-anchor="middle" class="tab-meter" aria-hidden="true">'+esc(meter[0])+'</text>'+
      '<text x="73" y="'+(top+3.35*gap)+'" text-anchor="middle" class="tab-meter" aria-hidden="true">'+esc(meter[1])+'</text></g>';
    function stepX(i){
      var barStart=left+Math.floor(starts[i]/beatsPerBar)*beatsPerBar*unit;
      return Math.max(barStart+12,Math.min(barStart+beatsPerBar*unit-12,left+starts[i]*unit+12));
    }
    function stringY(string){return top+string*gap}
    if(hasFingerRow){
      var fingerY=bottom+40;
      svg+='<text x="4" y="'+fingerY+'" class="tab-finger-row-label">FINGER</text>';
      notes.forEach(function(step,i){
        if(step.type==='note'&&step.finger)svg+='<text x="'+stepX(i)+'" y="'+fingerY+'" text-anchor="middle" class="tab-finger-row">'+step.finger+'</text>';
      });
    }
    notes.forEach(function(step,i){
      stepTones(step).forEach(function(tone){
        var technique=noteArticulation(notes,i,tone),previous=previousStringTone(notes,i,tone);
        if(!previous||!['hammer-on','pull-off','slide'].includes(technique))return;
        var x1=stepX(i-1)+10,x2=stepX(i)-10,y=stringY(tone.string)-12,mid=(x1+x2)/2;
        if(technique==='slide'){
          var rise=previous.fret<=tone.fret?5:-5;
          svg+='<line x1="'+x1+'" y1="'+(y+rise)+'" x2="'+x2+'" y2="'+(y-rise)+'" class="tab-technique-arc tab-slide"/>';
        }else{
          svg+='<path d="M '+x1+' '+y+' Q '+mid+' '+(y-28)+' '+x2+' '+y+'" class="tab-technique-arc'+(i===index?' current':'')+
            '"/><text x="'+mid+'" y="'+(y-17)+'" text-anchor="middle" class="tab-technique-arc-label">'+(technique==='hammer-on'?'H':'P')+'</text>';
        }
      });
    });
    notes.forEach(function(step,i){
      var x=left+starts[i]*unit,end=left+alignTabBarBoundary(starts[i]+widths[i],beatsPerBar)*unit,labelX=stepX(i);
      var current=i===index,done=index>=0&&i<index,isRest=step.type==='rest',isChord=step.type==='chord';
      var selected=targetId==='exercisePreviewTab'&&exerciseDraft&&selectedExerciseSteps.has(i);
      var ariaLabel='Select '+(isChord?'chord ':isRest?'rest ':'step ')+(i+1);
      svg+='<g class="tab-note'+(isRest?' tab-rest':'')+(isChord?' tab-chord':'')+(current?' current':'')+(done?' played':'')+(selected?' selected':'')+'"'+
        (targetId==='exercisePreviewTab'&&exerciseDraft?' data-step-index="'+i+'" tabindex="0" role="button" aria-pressed="'+selected+'" aria-label="'+ariaLabel+'"':'')+'>';
      var symbols={'hammer-on':'H','pull-off':'P',tap:'T',downstroke:'↑',upstroke:'↓',slide:'Sl','slide-in':'/','slide-out':'\\',
        'bend-1':'↑½','bend-2':'↑1','bend-3':'↑1½','bend-4':'↑2'};
      var names={'hammer-on':'Hammer-on','pull-off':'Pull-off',tap:'Tap',downstroke:'Downstroke',upstroke:'Upstroke',slide:'Slide','slide-in':'Slide in','slide-out':'Slide out',
        'bend-1':'Half-step bend','bend-2':'Whole-step bend','bend-3':'One-and-a-half-step bend','bend-4':'Two-step bend'};
      var tones=isRest?[null]:stepTones(step);
      tones.forEach(function(tone){
        var y=tone?stringY(tone.string):top+2.5*gap;
        var articulation=tone?noteArticulation(notes,i,tone):'',connected=tone&&previousStringTone(notes,i,tone)&&['hammer-on','pull-off','slide'].includes(articulation);
        var above=articulation&&!['tap','upstroke','downstroke'].includes(articulation);
        var mark=symbols[articulation];
        if(tone&&tone.fret<2){
          if(articulation==='slide-in')mark=String.fromCharCode(92);
          if(articulation==='slide-out')mark='/';
        }
        svg+='<title>'+(isChord?(step.strum?'Strummed chord · ':'Chord · '):isRest?(step.letRing?'Let ring · ':'Rest · '):'')+widths[i]+' beats'+
          (articulation?' · '+names[articulation]:'')+(tone&&tone.finger?' · Finger '+tone.finger:'')+'</title><line x1="'+x+'" y1="'+(y+10)+
          '" x2="'+end+'" y2="'+(y+10)+'" class="tab-duration-line"/><rect x="'+(labelX-10)+'" y="'+(y-12)+
          '" width="20" height="24" rx="4"/><text x="'+labelX+'" y="'+(y+4)+'" text-anchor="middle">'+(tone?tone.fret:'𝄽')+'</text>';
        if(isRest&&step.letRing)svg+='<text x="'+labelX+'" y="'+(y-16)+'" class="tab-ring" text-anchor="middle">~</text>';
        if(articulation&&!connected)svg+='<text x="'+labelX+'" y="'+(above?y-15:(isChord?y+23:bottom+19))+
          '" class="tab-technique" text-anchor="middle" aria-label="'+names[articulation]+'">'+mark+'</text>';
      });
      svg+='</g>';
    });
    svg+='</svg>';host.innerHTML=svg;
    if(targetId==='exercisePreviewTab'&&exerciseDraft){host.onclick=function(event){var step=event.target.closest('[data-step-index]');if(step){selectExerciseStep(+step.dataset.stepIndex,event);step.focus({preventScroll:true})}};host.querySelectorAll('[data-bar-index]').forEach(function(label){label.style.cursor='pointer';label.addEventListener('click',function(){selectExerciseBar(+label.dataset.barIndex)});label.addEventListener('keydown',function(event){if(event.key==='Enter'||event.key===' '){event.preventDefault();selectExerciseBar(+label.dataset.barIndex)}else if(event.altKey&&(event.key==='ArrowUp'||event.key==='ArrowDown')){event.preventDefault();changeExerciseBar(event.key==='ArrowUp'?'up':'down',+label.dataset.barIndex)}})})}
    var exerciseKey=String(ex&&ex.id||'');if(host.dataset.tabExercise!==exerciseKey){host.dataset.tabExercise=exerciseKey;host.dataset.centerFollow='false';host.dataset.lastTabIndex='-1';resetTabScroll(host)}
    if(index<0){host.dataset.centerFollow='false';host.dataset.lastTabIndex='-1';if(targetId==='exercisePreviewTab')stopTabScroll(host);else resetTabScroll(host)}
    else{
      if(index===0&&+host.dataset.lastTabIndex>0){host.dataset.centerFollow='false';resetTabScroll(host)}
      var current=host.querySelector('.current rect');if(current){var hostRect=host.getBoundingClientRect(),noteRect=current.getBoundingClientRect(),noteCenter=noteRect.left+noteRect.width/2,viewCenter=hostRect.left+host.clientWidth/2,isPlaying=targetId==='exercisePreviewTab'?exercisePreview.playing:runner.playing&&!runner.paused;if(!isPlaying){stopTabScroll(host);if(noteRect.left<hostRect.left||noteRect.right>hostRect.right)host.scrollLeft=Math.max(0,Math.min(host.scrollWidth-host.clientWidth,host.scrollLeft+noteCenter-viewCenter))}else{var follow=host.dataset.centerFollow==='true'||noteCenter>=viewCenter;if(follow){host.dataset.centerFollow='true';var reduceMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches,tempo=targetId==='exercisePreviewTab'?(+exercisePreview.tempo||80):(runner.routine&&runner.routine.sets[runner.setIndex]?+runner.routine.sets[runner.setIndex].tempo||80:80),speed=156*tempo/60;if(reduceMotion){stopTabScroll(host);host.scrollLeft=Math.max(0,Math.min(host.scrollWidth-host.clientWidth,host.scrollLeft+noteCenter-viewCenter))}else{if(Math.abs(noteCenter-viewCenter)>host.clientWidth*.3){host.scrollLeft=Math.max(0,Math.min(host.scrollWidth-host.clientWidth,host.scrollLeft+noteCenter-viewCenter));host._tabScrollLastTime=0}startTabScroll(host,speed)}}else stopTabScroll(host)}}
      host.dataset.lastTabIndex=String(index)
    }
  }
  function drawFretboard(active,ex,targetId,next){var planned=new Set(),currentBar=new Set(),position=0,beatsPerBar=timeSignatureBeats(ex),tabIndex=targetId==='exercisePreviewFret'?exercisePreview.index:(ex&&runner.stagePhase==='note'?runner.noteIndex:-1),positions=[];(ex&&ex.notes||[]).forEach(function(note){positions.push(alignTabBarBoundary(position,beatsPerBar));position+=noteDurationBeats(note)});var start=tabIndex>=0?Math.floor(positions[tabIndex]/beatsPerBar)*beatsPerBar:-1;(ex&&ex.notes||[]).forEach(function(note,index){stepTones(note).forEach(function(tone){var key=tone.string+':'+tone.fret;planned.add(key);if(start>=0&&positions[index]<start+beatsPerBar-1e-7&&positions[index]+noteDurationBeats(note)>start+1e-7)currentBar.add(key)})});var activeTones=stepTones(active),nextTones=stepTones(next);var html='<table><tr><th>STRING</th>'+Array.from({length:fretLimit+1},function(_,i){return'<th>'+i+'</th>'}).join('')+'</tr>';for(var s=0;s<6;s++){html+='<tr><td>'+stringNames[s]+'</td>';for(var f=0;f<=fretLimit;f++){var key=s+':'+f,on=activeTones.find(function(tone){return tone.string===s&&tone.fret===f}),isNext=nextTones.some(function(tone){return tone.string===s&&tone.fret===f}),isPlanned=planned.has(key),inBar=currentBar.has(key),midi=openMidi[s]+f,label=window.N?window.N[midi%12]:'●';html+='<td data-string="'+s+'" data-fret="'+f+'"'+(targetId==='exercisePreviewFret'?' title="Click to add '+label+' on '+stringNames[s]+' string, fret '+f+'"':'')+'>'+(on?'<i class="active-fret'+(isNext?' next-fret':'')+'">'+label+(on.finger?'<sup class="fret-finger">'+on.finger+'</sup>':'')+'</i>':isPlanned||isNext?'<i class="planned-fret'+(inBar?' current-bar-fret':'')+(isNext?' next-fret':'')+'" title="'+(isNext?'Next note: ':inBar?'Current bar: ':'Exercise note: ')+label+'">'+label+'</i>':'')+'</td>'}html+='</tr>'}html+='</table>';var host=document.getElementById(targetId||'routineFret');if(host){host.innerHTML=html;if(window.fitFretboards)window.fitFretboards()}var tabId=targetId==='exercisePreviewFret'?'exercisePreviewTab':'routineTab';drawTab(ex,tabId,tabIndex)}
  function previewExerciseData(){return exerciseDraft?normalizeExercise(exerciseDraft):null}
  function updateExerciseBarActions(){var host=document.getElementById('exerciseBarActions');if(!host||!exerciseDraft)return;var bars=exerciseBars(exerciseDraft.notes,true),selectedStep=exerciseDraft.selectedIndex,stepBar=bars.findIndex(function(bar){return selectedStep>=bar.start&&selectedStep<bar.end}),index=stepBar>=0?stepBar:Math.max(0,Math.min(exercisePreview.selectedBar,bars.length-1)),bar=bars[index],hasSteps=bar.start<bar.end;exercisePreview.selectedBar=index;document.querySelectorAll('#exerciseBuilder .exercise-bar-heading').forEach(function(el){el.classList.toggle('active',+el.dataset.index===index)});host.innerHTML='<span>BAR '+(index+1)+' OF '+bars.length+'</span><button class="btn" type="button" data-action="fill-exercise-bar" data-index="'+index+'" '+(restsToFillExerciseBar(bars[index],index).length?'':'disabled')+'>Fill with rests</button><button class="btn" data-action="duplicate-exercise-bar" data-index="'+index+'" '+(hasSteps?'':'disabled')+'>Duplicate</button><button class="btn" data-action="move-exercise-bar-up" data-index="'+index+'" '+(!hasSteps||index===0?'disabled':'')+'>Move earlier</button><button class="btn" data-action="move-exercise-bar-down" data-index="'+index+'" '+(index===bars.length-1||bars[index+1].start===bars[index+1].end?'disabled':'')+'>Move later</button><button class="btn" data-action="delete-exercise-bar" data-index="'+index+'" '+(hasSteps?'':'disabled')+'>Delete bar</button>'+(exercisePreview.undoBar?'<button class="btn" data-action="undo-exercise-bar">Undo delete</button>':'')+'<small>Steps that cross a bar line stay intact with their starting bar.</small>'}  function refreshExercisePreview(){updateExerciseBarActions();var ex=previewExerciseData(),note=ex&&ex.notes[exercisePreview.index],next=(exercisePreview.playing||exercisePreview.paused)&&ex?ex.notes[exercisePreview.index+1]:null;drawFretboard(note,ex,'exercisePreviewFret',next&&next.type!=='rest'?next:null);var board=document.getElementById('exercisePreviewFret'),status=document.getElementById('exercisePreviewStatus');if(board){board.onclick=function(event){if(!exerciseDraft)return;var target=event.target.closest('td[data-string][data-fret]');if(!target)return;var rows=Array.from(board.querySelectorAll('table tr')).slice(1),string=+target.dataset.string,bestDistance=Infinity;rows.forEach(function(row,index){var lineY=row.getBoundingClientRect().bottom,distance=Math.abs(event.clientY-lineY);if(distance<bestDistance){bestDistance=distance;string=index}});var fretCells=rows[string].querySelectorAll('td[data-fret]'),fret=+target.dataset.fret,closestDistance=Infinity;fretCells.forEach(function(cell){var rect=cell.getBoundingClientRect(),distance=Math.abs(event.clientX-(rect.left+rect.width/2));if(distance<closestDistance){closestDistance=distance;fret=+cell.dataset.fret}});if(exercisePreview.playing||exercisePreview.paused)stopPreviewAudio();var strings=['high-e','B','G','D','A','low-E'];exerciseDraft.notes.push({type:'note',string:strings[string],fret:fret,duration:exercisePreview.addNoteDuration||'eighth',message:''});setExerciseSelection([exerciseDraft.notes.length-1],exerciseDraft.notes.length-1);exercisePreview.feedback={string:string,fret:fret};clearTimeout(exercisePreview.feedbackTimer);renderExerciseBuilder();exercisePreview.feedbackTimer=setTimeout(function(){exercisePreview.feedback=null;refreshExercisePreview()},550)};if(exercisePreview.feedback){var added=board.querySelector('td[data-string="'+exercisePreview.feedback.string+'"][data-fret="'+exercisePreview.feedback.fret+'"] .planned-fret');if(added)added.classList.add('added-fret')}}if(status&&!exercisePreview.playing&&!exercisePreview.paused)status.textContent=ex&&ex.notes.length?ex.notes.length+' steps ready · click a fret to add a note':'Click a fret to add the first note.'}
  function silencePreview(){clearTimeout(exercisePreview.timer);exercisePreview.timer=null;var ac=exercisePreview.audio,now=ac?ac.currentTime:0;exercisePreview.oscillators.concat(exercisePreview.clicks).forEach(function(o){try{o.stop(now)}catch(e){}});exercisePreview.oscillators=[];exercisePreview.clicks=[]}
  function updatePreviewControls(){var play=document.getElementById('exercisePreviewPlay'),pause=document.getElementById('exercisePreviewPause'),stop=document.getElementById('exercisePreviewStop'),previous=document.getElementById('exercisePreviewPrevious'),next=document.getElementById('exercisePreviewNext'),length=exerciseDraft?exerciseDraft.notes.length:0,active=exercisePreview.playing||exercisePreview.paused;if(play){play.hidden=active;play.disabled=!length}if(pause){pause.hidden=false;pause.disabled=!active;pause.textContent=exercisePreview.paused?'▶ Resume':'Ⅱ Pause'}if(stop){stop.hidden=false;stop.disabled=!active}var single=document.querySelector('#exerciseBuilder [data-action="play-single-exercise"]');if(single)single.disabled=!length;if(previous){previous.hidden=false;previous.disabled=!exercisePreview.paused||exercisePreview.index<=0}if(next){next.hidden=false;next.disabled=!exercisePreview.paused||exercisePreview.index<0||exercisePreview.index>=length-1}}
  function stopPreviewAudio(){silencePreview();exercisePreview.playing=false;exercisePreview.paused=false;exercisePreview.index=-1;showExercisePreviewMessage('');document.querySelectorAll('#exerciseBuilder .exercise-note-row').forEach(function(row){row.classList.remove('preview-current-note')});refreshExercisePreview();updatePreviewControls()}
  function pauseExercisePreview(){if(!exercisePreview.playing)return;silencePreview();exercisePreview.playing=false;exercisePreview.paused=true;refreshExercisePreview();var status=document.getElementById('exercisePreviewStatus');if(status)status.textContent='Paused · note '+(exercisePreview.index+1)+' of '+exerciseDraft.notes.length;updatePreviewControls()}
  function navigateExercisePreview(direction){if(!exercisePreview.paused)return;var target=exercisePreview.index+direction;if(target<0||target>=exerciseDraft.notes.length)return;exercisePreview.index=target;var ex=previewExerciseData();showExercisePreviewMessage(stepMessage(ex.notes[target]));refreshExercisePreview();var status=document.getElementById('exercisePreviewStatus');if(status)status.textContent='Paused · '+(ex.notes[target].type==='rest'?(ex.notes[target].letRing?'let ring':'rest'):'note')+' '+(target+1)+' of '+exerciseDraft.notes.length;updatePreviewControls()}
  function playExercisePreview(){var ex=previewExerciseData();if(!ex||!ex.notes.length)return;var resuming=exercisePreview.paused,startIndex=resuming?exercisePreview.index:0;if(!resuming)showExercisePreviewMessage('');silencePreview();var ac=audioContext();if(!ac)return;exercisePreview.audio=ac;exercisePreview.playing=true;exercisePreview.paused=false;var tempo=exercisePreview.tempo||80,quarter=60/tempo,counts={quarter:1,eighth:2,triplet:3,sixteenth:4},subdivisions=counts[ex.defaultSubdivision]||1,start=ac.currentTime+.07,offset=0,totalBeats=0;for(var i=startIndex;i<ex.notes.length;i++){var note=ex.notes[i],duration=noteDurationBeats(note);exerciseSoundEvents(ex.notes,i,quarter,start+offset*quarter,i===startIndex).forEach(function(event){exerciseNoteTone(ac,event,exercisePreview.oscillators)});offset+=duration}totalBeats=offset;for(var beat=0;beat<totalBeats-1e-6;beat+=1/subdivisions){var mainBeat=Math.abs(beat-Math.round(beat))<1e-6,barBeat=mainBeat&&Math.round(beat)%4===0;trackOscillator(exercisePreview.clicks,practiceClick(ac,barBeat,!mainBeat,start+beat*quarter,true))}exercisePreview.due=performance.now()+70;var status=document.getElementById('exercisePreviewStatus');function showNote(index){if(!exercisePreview.playing)return;if(index>=ex.notes.length){stopPreviewAudio();if(status)status.textContent='Preview complete';return}exercisePreview.index=index;var message=stepMessage(ex.notes[index]);if(message)showExercisePreviewMessage(message);else showExercisePreviewMessage('');refreshExercisePreview();if(status)status.textContent='Playing '+(ex.notes[index].type==='rest'?(ex.notes[index].letRing?'let ring':'rest'):ex.notes[index].type==='chord'?'chord':'note')+' '+(index+1)+' of '+ex.notes.length+' · '+tempo+' BPM';exercisePreview.due+=noteDurationBeats(ex.notes[index])*quarter*1000;exercisePreview.timer=setTimeout(function(){showNote(index+1)},Math.max(0,exercisePreview.due-performance.now()))}showNote(startIndex);updatePreviewControls()}
  window.stopExercisePreview=stopPreviewAudio;

  var singlePlayback=null;
  function openSingleExerciseDialog(ex){
    if(!ex||!ex.notes.length)return;
    var dialog=document.getElementById('singleExerciseDialog');
    ex=Object.assign({},ex,{name:ex.name.trim()||'Unsaved exercise'});
    dialog.querySelector('strong').textContent=ex.name;
    var tempo=dialog.querySelector('[name="tempo"]');
    tempo.value=exercisePreview.tempo||80;
    dialog.querySelector('[name="countIn"]').checked=false;
    dialog.querySelector('form').onsubmit=function(event){
      event.preventDefault();
      var useCountIn=event.currentTarget.elements.countIn.checked;
      var bpm=Number(tempo.value);
      if(!Number.isInteger(bpm)||bpm<40||bpm>220)return;
      exercisePreview.tempo=bpm;
      singlePlayback={exercise:ex,routine:{singleExercise:true,sets:[{
        exerciseId:'__gainly_single_exercise__',reps:1,tempo:bpm,countIn:useCountIn?4:0,
        countInBetweenReps:false,subdivision:ex.defaultSubdivision
      }]}};
      dialog.close();
      window.show('practice');
      playRoutine(singlePlayback.routine);
      document.getElementById('routinePlayer').scrollIntoView({block:'start'});
      document.getElementById('routinePause').focus({preventScroll:true});
    };
    dialog.showModal();
  }
  function updateSinglePlaybackControls(active){
    var playNotes=document.getElementById('routinePlayNotes');
    if(playNotes)playNotes.closest('label').hidden=active;
    ['routineReplayExercise','routineReturnToExercise'].forEach(function(id){
      var button=document.getElementById(id);
      if(button)button.hidden=!active;
    });
  }

  function previousStringTone(notes,index,tone){
    return stepTones(notes[index-1]).find(function(previous){return previous.string===tone.string});
  }
  function noteArticulation(notes,index,tone){
    var previous=previousStringTone(notes,index,tone);
    if(tone.technique==='slide'&&!previous)return 'slide-in';
    if(tone.technique!=='legato')return tone.technique||'';
    if(!previous)return 'hammer-on';
    if(previous.fret===tone.fret)return '';
    return previous.fret<tone.fret?'hammer-on':'pull-off';
  }
  function pitchMovement(notes,index,tone,midi){
    var technique=noteArticulation(notes,index,tone),previous=previousStringTone(notes,index,tone);
    var nearby=midi+(tone.fret>=2?-2:2);
    if(technique==='slide'||technique==='slide-in'){
      return {from:technique==='slide'&&previous?openMidi[tone.string]+previous.fret:nearby,kind:'slide'};
    }
    if(technique==='slide-out')return {to:nearby,kind:'out'};
    if(technique.startsWith('bend-'))return {to:midi+Number(technique.slice(5)),kind:'bend'};
    if(technique==='hammer-on'||technique==='pull-off'){
      return {from:previous&&previous.fret!==tone.fret?openMidi[tone.string]+previous.fret:midi+(technique==='pull-off'?1:-1),kind:'legato'};
    }
    return null;
  }
  function exerciseSoundEvents(notes,index,quarter,when,resume){
    var step=notes[index],beat=noteDurationBeats(step),source=index;
    var duration=beat*quarter;
    if(step.type==='rest'){
      if(!resume||!step.letRing)return [];
      source=index-1;
    }else if(notes[index+1]&&notes[index+1].type==='rest'&&notes[index+1].letRing){
      duration+=noteDurationBeats(notes[index+1])*quarter;
    }
    var tones=stepTones(notes[source]).slice().sort(function(a,b){return b.string-a.string});
    var spacing=step.strum?Math.min(.012,duration/(2*tones.length)):0;
    return tones.map(function(tone,position){
      var offset=position*spacing,midi=openMidi[tone.string]+tone.fret;
      return {midi:midi,duration:duration-offset,when:when+offset,volume:.16/Math.sqrt(tones.length),
        movement:source===index?pitchMovement(notes,index,tone,midi):null};
    });
  }
  function exerciseNoteTone(ac,event,collection){
    var osc=ac.createOscillator(),gain=ac.createGain();
    var start=Math.max(ac.currentTime,event.when),duration=Math.max(.015,event.duration),movement=event.movement;
    var incoming=movement&&movement.from!=null,volume=event.volume;
    var frequency=function(pitch){return 440*Math.pow(2,(pitch-69)/12)};
    osc.type='triangle';
    osc.frequency.setValueAtTime(frequency(incoming?movement.from:event.midi),start);
    if(incoming){
      osc.frequency.exponentialRampToValueAtTime(frequency(event.midi),start+Math.min(movement.kind==='legato'?.025:.10,duration*.55));
    }else if(movement){
      if(movement.kind==='out')osc.frequency.setValueAtTime(frequency(event.midi),start+duration*.6);
      osc.frequency.exponentialRampToValueAtTime(frequency(movement.to),start+duration*(movement.kind==='out'?.96:.45));
    }
    gain.gain.setValueAtTime(incoming?.02:.001,start);
    gain.gain.linearRampToValueAtTime(incoming?.68*volume:volume,start+(incoming?.016:.004));
    gain.gain.exponentialRampToValueAtTime(.001,start+duration+.003);
    osc.connect(gain);
    gain.connect(ac.destination);
    trackOscillator(collection,osc);
    osc.start(start);
    osc.stop(start+duration+.008);
  }
  function estimatedDuration(r){return formatTime(routineDuration(r))}
  function newExerciseDraft(ex){return ex?Object.assign({},ex,{notes:normalizeExercise(ex).notes.map(serializedStep)}):{id:'',name:'',description:'',guidance:'',folderPath:'',timeSignature:'4/4',defaultSubdivision:'quarter',notes:[],error:''}}
  function beginExerciseEdit(ex){stopPreviewAudio();if(runner.playing)stopRoutine('Playback stopped to edit an exercise.');editingExerciseId=ex?ex.id:null;exerciseDraft=newExerciseDraft(ex);setExerciseSelection([],-1);exercisePreview.selectedBar=0;exercisePreview.undoBar=null;render();var input=document.getElementById('exerciseName');if(input)input.focus()}
  function cleanFolderPath(path){return String(path||'').split('/').map(function(part){return part.trim()}).filter(Boolean).join(' / ')}
  function ensureFolderPath(path){var parts=cleanFolderPath(path).split(' / '),current='';parts.forEach(function(part){current=current?current+' / '+part:part;if(exerciseFolders.indexOf(current)<0)exerciseFolders.push(current)})}

  function relocateExerciseFolder(oldPath,newPath){
    if(oldPath===newPath)return '';
    var oldKey=oldPath.toLowerCase(),newKey=newPath.toLowerCase();
    if(newKey.startsWith(oldKey+' / '))return 'A folder cannot be moved inside itself.';
    if(newKey!==oldKey&&exerciseFolders.some(function(path){return cleanFolderPath(path).toLowerCase()===newKey})){
      return 'That folder already exists.';
    }
    function rewrite(path){
      path=cleanFolderPath(path);
      return path===oldPath||path.startsWith(oldPath+' / ')?newPath+path.slice(oldPath.length):path;
    }
    var previousFolders=exerciseFolders,previousExercises=customExercises,previousExpanded=expandedExerciseFolders;
    var nextExpanded=Object.create(null);
    Object.keys(expandedExerciseFolders).forEach(function(path){nextExpanded[rewrite(path)]=true});
    exerciseFolders=exerciseFolders.map(rewrite);
    customExercises=customExercises.map(function(ex){
      var path=rewrite(ex.folderPath);
      return path===cleanFolderPath(ex.folderPath)?ex:Object.assign({},ex,{folderPath:path});
    });
    expandedExerciseFolders=nextExpanded;
    if(!saveExerciseFolders()||!saveCustomExercises()){
      exerciseFolders=previousFolders;
      customExercises=previousExercises;
      expandedExerciseFolders=previousExpanded;
      saveExerciseFolders();
      saveCustomExercises();
      return 'Could not update the folder. Check available browser storage.';
    }
    return '';
  }
  function renderCustomExerciseList(){
    var host=document.getElementById('customExerciseList');if(!host)return;
    var tree={folders:Object.create(null),items:[]};
    customExercises.forEach(function(ex){var path=cleanFolderPath(ex.folderPath);if(path)ensureFolderPath(path);var parts=path?path.split(' / '):[],node=tree;parts.forEach(function(part){node.folders[part]=node.folders[part]||{folders:Object.create(null),items:[]};node=node.folders[part]});node.items.push(ex)});
    exerciseFolders.slice().forEach(function(path){var node=tree;cleanFolderPath(path).split(' / ').forEach(function(part){if(!part)return;node.folders[part]=node.folders[part]||{folders:Object.create(null),items:[]};node=node.folders[part]})});
    saveExerciseFolders();
    function cards(items){return items.map(function(ex){return'<div class="custom-exercise-card" draggable="true" data-exercise-drag="'+esc(ex.id)+'"><div class="exercise-drag-handle" aria-hidden="true">⠿</div><div class="exercise-card-copy"><strong>'+esc(ex.name)+'</strong><small>'+ex.notes.length+' steps · 4/4</small></div><div class="routine-actions"><button class="btn" data-action="play-single-exercise" data-id="'+esc(ex.id)+'">Play</button><button class="btn" data-action="export-exercise" data-id="'+esc(ex.id)+'">Export</button><button class="btn" data-action="edit-exercise" data-id="'+esc(ex.id)+'">Edit</button><button class="btn" data-action="delete-exercise" data-id="'+esc(ex.id)+'">Delete</button></div></div>'}).join('')}
    function folders(node,path){return Object.keys(node.folders).sort(function(a,b){return a.localeCompare(b)}).map(function(name){var child=node.folders[name],full=path?path+' / '+name:name,count=(function count(n){return n.items.length+Object.keys(n.folders).reduce(function(sum,k){return sum+count(n.folders[k])},0)})(child),empty=!count&&!Object.keys(child.folders).length;return'<details class="exercise-folder" data-folder="'+esc(full)+'"'+(expandedExerciseFolders[full]?' open':'')+'><summary><span class="exercise-folder-name" draggable="true" data-folder-drag="'+esc(full)+'" title="Drag to move this folder">📁 '+esc(name)+' <small>'+count+' exercise'+(count===1?'':'s')+'</small></span><span class="exercise-folder-actions"><button type="button" class="btn" data-action="export-exercise-group" data-folder="'+esc(full)+'" aria-label="Export folder '+esc(full)+'">Export</button><button type="button" class="btn" data-action="rename-exercise-folder" data-folder="'+esc(full)+'">Rename</button><button type="button" class="btn" data-action="delete-exercise-folder" data-folder="'+esc(full)+'" '+(empty?'':'disabled title="Move or delete its contents first."')+'>Delete</button></span></summary><div class="exercise-folder-contents">'+cards(child.items)+folders(child,full)+'</div></details>'}).join('')}
    host.innerHTML='<div class="exercise-folder-toolbar"><span>Drag exercises or folders onto a folder or the library root.</span><button type="button" class="btn" data-action="new-exercise-folder">＋ New folder</button></div><div class="exercise-unfiled" data-folder-drop=""><span class="exercise-root-label">Library root</span>'+cards(tree.items)+'</div>'+folders(tree,'');
    host.querySelectorAll('[data-exercise-drag]').forEach(function(card){card.addEventListener('dragstart',function(event){event.dataTransfer.setData('text/plain',card.dataset.exerciseDrag);event.dataTransfer.effectAllowed='move';card.classList.add('dragging')});card.addEventListener('dragend',function(){card.classList.remove('dragging');host.querySelectorAll('.drag-over').forEach(function(el){el.classList.remove('drag-over')})})});
    host.querySelectorAll('.exercise-folder').forEach(function(folder){folder.addEventListener('toggle',function(){var path=folder.dataset.folder;if(folder.open)expandedExerciseFolders[path]=true;else delete expandedExerciseFolders[path]})});host.querySelectorAll('.exercise-folder-actions button').forEach(function(button){button.addEventListener('click',function(event){event.preventDefault()})});

    var folderDragType='application/x-gainly-exercise-folder';
    function clearDropTargets(){
      host.querySelectorAll('.drag-over').forEach(function(target){target.classList.remove('drag-over')});
    }
    host.addEventListener('dragstart',function(event){
      var handle=event.target.closest('[data-folder-drag]');
      if(!handle)return;
      event.dataTransfer.setData(folderDragType,handle.dataset.folderDrag);
      event.dataTransfer.effectAllowed='move';
      handle.classList.add('dragging');
    });
    host.addEventListener('dragend',function(event){
      var handle=event.target.closest('[data-folder-drag]');
      if(handle)handle.classList.remove('dragging');
      clearDropTargets();
    });
    host.addEventListener('dragover',function(event){
      var target=event.target.closest('.exercise-folder,[data-folder-drop]');
      if(!target||!event.dataTransfer.types.some(function(type){return type===folderDragType||type==='text/plain'}))return;
      event.preventDefault();
      event.dataTransfer.dropEffect='move';
      clearDropTargets();
      target.classList.add('drag-over');
    });
    host.addEventListener('dragleave',function(event){
      if(!host.contains(event.relatedTarget))clearDropTargets();
    });
    host.addEventListener('drop',function(event){
      var target=event.target.closest('.exercise-folder,[data-folder-drop]');
      if(!target)return;
      clearDropTargets();
      var folder=event.dataTransfer.getData(folderDragType),destination=cleanFolderPath(target.dataset.folder);
      if(folder&&exerciseFolders.includes(folder)){
        event.preventDefault();
        var name=folder.split(' / ').pop(),newPath=destination?destination+' / '+name:name;
        var error=relocateExerciseFolder(folder,newPath);
        if(error){setShareStatus('exercise',error);return}
        if(newPath===folder)return;
        if(destination)expandedExerciseFolders[destination]=true;
        render();
        setShareStatus('exercise','Moved '+name+' to '+(destination||'the library root')+'.');
        return;
      }
      var id=event.dataTransfer.getData('text/plain');
      var ex=customExercises.find(function(item){return item.id===id});
      if(!ex)return;
      event.preventDefault();
      var oldPath=ex.folderPath||'';
      if(cleanFolderPath(oldPath)===destination)return;
      ex.folderPath=destination;
      ensureFolderPath(destination);
      if(!saveCustomExercises()){
        ex.folderPath=oldPath;
        setShareStatus('exercise','Could not move the exercise. Check available browser storage.');
        return;
      }
      saveExerciseFolders();
      render();
    });
  }
  function renderExerciseBuilder(){var host=document.getElementById('exerciseBuilder');if(!host||!exerciseDraft)return;var previousTab=document.getElementById('exercisePreviewTab'),previousTabScrollLeft=previousTab?previousTab.scrollLeft:null;var durations=noteDurationOptions;host.innerHTML='<div class="exercise-builder-form"><details class="builder-details"'+(exerciseDraft.detailsCollapsed?'':' open')+'><summary>Exercise Details</summary><div class="builder-section-fields"><label>NAME<input id="exerciseName" maxlength="60" value="'+esc(exerciseDraft.name)+'" placeholder="e.g. Two-string arpeggio"></label><label>FOLDER<select id="exerciseFolderPath"><option value="">Unfiled</option>'+Array.from(new Set(exerciseFolders.concat(exerciseDraft.folderPath||'').filter(Boolean))).sort().map(function(folder){return '<option value="'+esc(folder)+'"'+(folder===exerciseDraft.folderPath?' selected':'')+'>'+esc(folder)+'</option>'}).join('')+'</select></label><label>DESCRIPTION<textarea id="exerciseDescription" rows="2" maxlength="240" placeholder="What does this exercise practise?">'+esc(exerciseDraft.description)+'</textarea></label><label>GUIDANCE<textarea id="exerciseGuidance" rows="5" maxlength="'+exerciseGuidanceLimit+'" placeholder="Give the player a useful practice cue.">'+esc(exerciseDraft.guidance)+'</textarea></label><div class="exercise-builder-meta"><label>TIME SIGNATURE<strong>4/4</strong></label><label>DEFAULT METRONOME SUBDIVISION<select id="exerciseSubdivision"><option value="quarter">Quarter · 1 / beat</option><option value="eighth">Eighth · 2 / beat</option><option value="triplet">Triplet · 3 / beat</option><option value="sixteenth">Sixteenth · 4 / beat</option></select></label></div></div></details><details class="builder-properties"'+(exerciseDraft.propertiesCollapsed?'':' open')+'><summary>Properties</summary><div class="builder-section-fields"><small>In the tab, use Ctrl/Cmd-click to toggle steps and Shift-click for a range. Arrows move steps or change pitch. Press D or U for strokes, L for legato, or B to cycle bend size.</small><div id="exerciseProperties"></div></div></details><div class="exercise-add-note-controls"><button class="btn" type="button" data-action="exercise-add-note">＋ Add note</button><button class="btn" type="button" data-action="exercise-add-rest">＋ Add rest</button><label>NEW STEP DURATION<select id="exerciseAddNoteDuration">'+durations.map(function(x){return'<option value="'+x[0]+'">'+x[1]+'</option>'}).join('')+'</select></label></div>'+(exerciseDraft.error?'<p class="exercise-builder-error">'+esc(exerciseDraft.error)+'</p>':'')+'<div class="practice-actions"><button class="btn" type="button" data-action="cancel-exercise">Cancel</button><button class="btn" type="button" data-action="play-single-exercise" '+(exerciseDraft.notes.length?'':'disabled')+'>Play exercise</button><button class="primary" type="button" data-action="save-exercise">Save exercise</button></div></div>';
    var panel=exerciseApp.querySelector('.exercise-page-panel');if(panel)panel.hidden=true;var title=exerciseApp.querySelector('.title'),lede=exerciseApp.querySelector('.lede'),form=host.querySelector('.exercise-builder-form');if(title)title.textContent=editingExerciseId?'Edit exercise':'New exercise';if(lede)lede.textContent='Describe the exercise, then build its note and rest sequence.';host.insertAdjacentHTML('afterbegin','<div class="exercise-builder-top"><button type="button" class="btn" data-action="cancel-exercise">← Back to exercises</button><span>EXERCISE BUILDER · 4/4</span></div>');if(form){form.querySelector('.exercise-builder-meta').classList.add('builder-meta');form.querySelector('.exercise-add-note-controls').classList.add('builder-add-note');form.querySelector('.practice-actions').classList.add('builder-actions');form.insertAdjacentHTML('afterbegin','<div class="exercise-preview builder-preview"><div class="exercise-preview-heading"><div><h4>Fretboard preview</h4><p>Dim notes show the full exercise. Brighter notes show the current playback bar. Select a bar by clicking its number.</p></div><span id="exercisePreviewStatus" aria-live="polite">Add notes to see the fretboard preview.</span></div><div class="exercise-bar-actions" id="exerciseBarActions"></div><div class="exercise-preview-controls"><label>TEMPO <strong id="exercisePreviewTempoValue">'+exercisePreview.tempo+' BPM</strong><input id="exercisePreviewTempo" type="range" min="40" max="220" value="'+exercisePreview.tempo+'"></label><button class="btn" id="exercisePreviewPrevious" data-action="previous-exercise-preview" hidden disabled>← Previous step</button><button class="btn" id="exercisePreviewNext" data-action="next-exercise-preview" hidden disabled>Next step →</button><button class="primary" id="exercisePreviewPlay" data-action="play-exercise-preview">▶ Preview</button><button class="primary" id="exercisePreviewPause" data-action="pause-exercise-preview" hidden disabled>Ⅱ Pause</button><button class="btn" id="exercisePreviewStop" data-action="stop-exercise-preview" hidden disabled>■ Stop</button></div><div class="exercise-note-message" id="exercisePreviewMessage" hidden></div><div class="routine-fret fret exercise-preview-fret" id="exercisePreviewFret"></div><section class="tab-panel"><h4>Guitar tab</h4><div class="exercise-tab" id="exercisePreviewTab" tabindex="0" aria-label="Exercise steps"></div></section></div>')}
    [['.builder-details','detailsCollapsed'],['.builder-properties','propertiesCollapsed']].forEach(function(section){
      var panel=host.querySelector(section[0]);
      panel.querySelector('summary').addEventListener('click',function(){exerciseDraft[section[1]]=panel.open});
    });
    host.querySelector('#exerciseName').oninput=function(){exerciseDraft.name=this.value};host.querySelector('#exerciseFolderPath').onchange=function(){exerciseDraft.folderPath=this.value};host.querySelector('#exerciseDescription').oninput=function(){exerciseDraft.description=this.value};host.querySelector('#exerciseGuidance').oninput=function(){exerciseDraft.guidance=this.value};host.querySelector('#exerciseSubdivision').value=exerciseDraft.defaultSubdivision||'quarter';host.querySelector('#exerciseSubdivision').onchange=function(){exerciseDraft.defaultSubdivision=this.value;if(exercisePreview.playing)stopPreviewAudio()};var addDurationSelect=host.querySelector('#exerciseAddNoteDuration');addDurationSelect.value=exercisePreview.addNoteDuration||'eighth';addDurationSelect.onchange=function(){exercisePreview.addNoteDuration=this.value};var tempoInput=host.querySelector('#exercisePreviewTempo');tempoInput.oninput=function(){exercisePreview.tempo=+this.value;host.querySelector('#exercisePreviewTempoValue').textContent=this.value+' BPM';if(exercisePreview.playing)stopPreviewAudio()};renderExerciseProperties();refreshExercisePreview();bindExerciseBarMoveButtons(host);updatePreviewControls();if(previousTabScrollLeft!==null){var restoredTab=document.getElementById('exercisePreviewTab');if(restoredTab)restoredTab.scrollLeft=Math.min(previousTabScrollLeft,Math.max(0,restoredTab.scrollWidth-restoredTab.clientWidth))}
  }
  var selectedExerciseSteps=new Set(),exerciseSelectionAnchor=-1,exerciseClipboard=[];
  function setExerciseSelection(indices,primary){
    selectedExerciseSteps=new Set(indices);
    exerciseDraft.selectedIndex=primary;
    exerciseSelectionAnchor=primary;
  }
  function selectedStepIndices(){return Array.from(selectedExerciseSteps).sort(function(a,b){return a-b})}
  function selectExerciseStep(index,event){
    if(!exerciseDraft||!exerciseDraft.notes[index])return;
    if(event&&event.shiftKey&&exerciseSelectionAnchor>=0){
      var low=Math.min(exerciseSelectionAnchor,index),high=Math.max(exerciseSelectionAnchor,index);
      selectedExerciseSteps=new Set(Array.from({length:high-low+1},function(_,i){return low+i}));
      exerciseDraft.selectedIndex=index;
    }else if(event&&(event.ctrlKey||event.metaKey)){
      if(selectedExerciseSteps.has(index))selectedExerciseSteps.delete(index);
      else selectedExerciseSteps.add(index);
      exerciseDraft.selectedIndex=selectedExerciseSteps.has(index)?index:(selectedStepIndices().at(-1)??-1);
      exerciseSelectionAnchor=index;
    }else setExerciseSelection([index],index);
    updateExerciseBarActions();
    var tab=document.getElementById('exercisePreviewTab');
    tab.querySelectorAll('[data-step-index]').forEach(function(step){
      var selected=selectedExerciseSteps.has(+step.dataset.stepIndex);
      step.classList.toggle('selected',selected);
      step.setAttribute('aria-pressed',String(selected));
    });
    tab.querySelectorAll('[data-bar-index]').forEach(function(bar){
      bar.classList.toggle('selected-bar',+bar.dataset.barIndex===exercisePreview.selectedBar);
    });
    renderExerciseProperties();
  }
  function selectExerciseBar(index){
    setExerciseSelection([],-1);
    exercisePreview.selectedBar=index;
    renderExerciseBuilder();
  }

  function groupedTones(steps){
    return steps.length>=2&&steps.every(function(step){return step.type==='note'})&&
      new Set(steps.map(function(step){return step.string})).size===steps.length;
  }
  function renderExerciseProperties(){
    var host=document.getElementById('exerciseProperties');
    if(!host)return;
    var steps=selectedStepIndices().map(function(i){return exerciseDraft.notes[i]});
    var notes=steps.filter(function(step){return step.type==='note'}),rests=steps.filter(function(step){return step.type==='rest'});
    var chords=steps.filter(function(step){return step.type==='chord'}),chord=steps.length===1&&chords[0];
    var strings=shareStrings.map(function(string,index){return [string,stringNames[index]]});
    var fingers=[['','None'],['1','Index'],['2','Middle'],['3','Ring'],['4','Little']];
    var techniques=[['','None'],['legato','Automatic legato'],['hammer-on','Hammer-on'],['pull-off','Pull-off'],['tap','Tap'],
      ['downstroke','Downstroke'],['upstroke','Upstroke'],['slide','Slide from previous note'],['slide-in','Slide in'],['slide-out','Slide out'],
      ['bend-1','Bend ½ step'],['bend-2','Bend 1 step'],['bend-3','Bend 1½ steps'],['bend-4','Bend 2 steps']];
    function value(items,field){
      var read=function(item){return String(['letRing','strum'].includes(field)?!!item[field]:(item[field]??''))};
      var first=read(items[0]);
      return items.every(function(item){return read(item)===first})?first:null;
    }
    function select(items,field,label,options){
      var chosen=value(items,field),mixed=chosen===null?'<option value="" selected disabled>Mixed values</option>':'';
      return '<label>'+label+'<select data-note-field="'+field+'">'+mixed+options.map(function(option){
        return '<option value="'+esc(option[0])+'"'+(chosen===option[0]?' selected':'')+'>'+esc(option[1])+'</option>';
      }).join('')+'</select></label>';
    }
    function input(items,field,label,attributes){
      var chosen=value(items,field);
      return '<label>'+label+'<input data-note-field="'+field+'" '+attributes+' value="'+esc(chosen??'')+'"'+(chosen===null?' placeholder="Mixed values"':'')+'></label>';
    }
    function toneFields(items,availableStrings){
      return select(items,'string','String',availableStrings)+input(items,'fret','Fret','type="number" min="0" max="24"')+
        select(items,'finger','Finger',fingers)+select(items,'technique','Technique',techniques);
    }
    var fields=steps.length?select(steps,'duration','Duration',noteDurationOptions)+input(steps,'message','Message','maxlength="100"'):'';
    if(notes.length)fields+=toneFields(notes,strings);
    if(rests.length)fields+=select(rests,'letRing','Let previous step ring',[['false','No'],['true','Yes']]);
    if(chords.length)fields+=select(chords,'strum','Chord playback',[['false','Together'],['true','Staggered strum']]);
    var tonePanels=chord?chord.tones.map(function(tone,index){
      var available=strings.filter(function(option){
        return !chord.tones.some(function(other){return other!==tone&&other.string===option[0]});
      });
      return '<fieldset class="exercise-chord-tone" data-chord-tone="'+index+'"><legend>'+esc(stringNames[shareStrings.indexOf(tone.string)])+
        ' string</legend><div class="exercise-property-fields">'+toneFields([tone],available)+'</div></fieldset>';
    }).join(''):'';
    host.innerHTML='<p aria-live="polite">'+(steps.length?steps.length+' step'+(steps.length===1?'':'s')+' selected':'Select a note, chord, or rest in the tab.')+
      '</p><div class="exercise-property-fields">'+fields+'</div>'+tonePanels+
      '<div class="exercise-property-actions">'+[
        ['copy','Copy',steps.length],['paste','Paste',exerciseClipboard.length],['earlier','Move earlier',steps.length],
        ['later','Move later',steps.length],['delete','Delete',steps.length],['group','Group as chord',groupedTones(steps)],
        ['ungroup','Ungroup chord',chord]
      ].map(function(button){
        return '<button type="button" class="btn" data-exercise-edit="'+button[0]+'"'+(button[2]?'':' disabled')+'>'+button[1]+'</button>';
      }).join('')+'</div>';
    host.onchange=function(event){
      var input=event.target,field=input.dataset.noteField;
      if(!field)return;
      var changed=input.value;
      if(field==='fret'&&changed==='')return;
      if(field==='fret')changed=Math.max(0,Math.min(24,Math.round(+changed)));
      if(field==='finger')changed=changed?+changed:null;
      if(field==='letRing'||field==='strum')changed=changed==='true';
      var tonePanel=input.closest('[data-chord-tone]');
      var targets=tonePanel?[chord.tones[+tonePanel.dataset.chordTone]]:
        field==='strum'?chords:field==='letRing'?rests:['string','fret','finger','technique'].includes(field)?notes:steps;
      targets.forEach(function(step){step[field]=changed});
      refreshAfterExerciseEdit(false,!(tonePanel&&field==='string'));
    };
  }
  function revealExerciseTabSteps(first,last){
    var tab=document.getElementById('exercisePreviewTab');
    if(!tab)return;
    var start=tab.querySelector('[data-step-index="'+first+'"]');
    var end=tab.querySelector('[data-step-index="'+last+'"]');
    if(!start||!end)return;
    var viewport=tab.getBoundingClientRect();
    var left=start.getBoundingClientRect().left,right=end.getBoundingClientRect().right;
    var margin=12;
    if(left<viewport.left+margin||right-left>viewport.width-2*margin){
      tab.scrollLeft+=left-viewport.left-margin;
    }else if(right>viewport.right-margin){
      tab.scrollLeft+=right-viewport.right+margin;
    }
  }
  function refreshAfterExerciseEdit(focusTab,keepProperties){
    if(exercisePreview.playing||exercisePreview.paused)stopPreviewAudio();
    refreshExercisePreview();
    if(!keepProperties)renderExerciseProperties();
    if(focusTab){
      var tab=document.getElementById('exercisePreviewTab');
      var step=tab.querySelector('[data-step-index="'+exerciseDraft.selectedIndex+'"]');
      if(step){
        step.focus({preventScroll:true});
        revealExerciseTabSteps(exerciseDraft.selectedIndex,exerciseDraft.selectedIndex);
      }
      else tab.focus({preventScroll:true});
    }
  }
  function editExerciseSteps(action,focusTab){
    var notes=exerciseDraft.notes,indices=selectedStepIndices();

    if(action==='group'){
      var steps=indices.map(function(index){return notes[index]});
      if(!groupedTones(steps))return;
      var first=indices[0],initial=steps[0];
      var tones=steps.map(function(note){
        return {string:note.string,fret:note.fret,technique:note.technique||'',finger:note.finger||null};
      });
      indices.slice().reverse().forEach(function(index){notes.splice(index,1)});
      notes.splice(first,0,{type:'chord',tones:tones,duration:initial.duration,message:initial.message||'',strum:false});
      setExerciseSelection([first],first);
      refreshAfterExerciseEdit(focusTab);
      return;
    }
    if(action==='ungroup'){
      var index=indices[0],chord=notes[index];
      if(indices.length!==1||chord.type!=='chord')return;
      var singles=chord.tones.map(function(tone,i){
        return Object.assign({type:'note',duration:chord.duration,message:i===0?chord.message:''},tone);
      });
      notes.splice(index,1,...singles);
      setExerciseSelection(singles.map(function(_,i){return index+i}),index);
      refreshAfterExerciseEdit(focusTab);
      return;
    }
    if(action==='copy'){
      if(indices.length)exerciseClipboard=indices.map(function(index){return cloneExerciseStep(notes[index])});
      var paste=document.querySelector('[data-exercise-edit="paste"]');
      if(paste)paste.disabled=!exerciseClipboard.length;
      return;
    }
    if(action==='paste'){
      if(!exerciseClipboard.length)return;
      var at=indices.length?indices.at(-1)+1:notes.length;
      var copies=exerciseClipboard.map(cloneExerciseStep);
      notes.splice(at,0,...copies);
      setExerciseSelection(copies.map(function(_,i){return at+i}),at+copies.length-1);
    }else{
      if(!indices.length)return;
      if(action==='delete'){
        indices.slice().reverse().forEach(function(index){notes.splice(index,1)});
        var next=Math.min(indices[0],notes.length-1);
        setExerciseSelection(next<0?[]:[next],next);
      }else{
        var direction=action==='earlier'?-1:1;
        if(indices[0]+direction<0||indices.at(-1)+direction>=notes.length)return;
        var order=direction<0?indices:indices.slice().reverse();
        order.forEach(function(index){
          var step=notes[index];
          notes[index]=notes[index+direction];
          notes[index+direction]=step;
        });
        setExerciseSelection(indices.map(function(index){return index+direction}),exerciseDraft.selectedIndex+direction);
      }
    }
    refreshAfterExerciseEdit(focusTab);
  }
  function handleExerciseShortcut(event){
    if(!exerciseDraft||!exerciseApp.closest('.view.on')||document.getElementById('singleExerciseDialog').open||event.defaultPrevented||
      event.target.closest('input,textarea,select,[contenteditable]'))return;
    var key=event.key.toLowerCase(),action;
    if(event.ctrlKey||event.metaKey){
      action={c:'copy',v:'paste'}[key];
      if(!action)return;
      if(key==='c'&&window.getSelection().toString())return;
    }else if(event.altKey)return;
    else action={arrowleft:'earlier',arrowright:'later',delete:'delete',backspace:'delete'}[key];
    var tabStep=event.target.closest('[data-step-index]');
    if(tabStep&&(key==='enter'||key===' ')){
      event.preventDefault();
      selectExerciseStep(+tabStep.dataset.stepIndex,event);
      return;
    }
    if(action){
      if(action!=='paste'&&!selectedExerciseSteps.size&&tabStep)selectExerciseStep(+tabStep.dataset.stepIndex);
      if(action!=='paste'&&!selectedExerciseSteps.size)return;
      event.preventDefault();
      editExerciseSteps(action,true);
      return;
    }
    var pitches={arrowup:1,arrowdown:-1},techniques={h:'hammer-on',p:'pull-off',t:'tap',d:'downstroke',u:'upstroke'};
    if(!(key in pitches)&&!(key in techniques)&&!/^([0-4]|l|b)$/.test(key))return;
    if(!selectedExerciseSteps.size&&tabStep)selectExerciseStep(+tabStep.dataset.stepIndex);
    var notes=selectedStepIndices().flatMap(function(index){return stepTones(exerciseDraft.notes[index])});
    if(!notes.length)return;
    event.preventDefault();
    var technique=key==='l'?(notes.every(function(note){return note.technique==='legato'})?'':'legato'):techniques[key];
    notes.forEach(function(note){
      if(key in pitches)note.fret=Math.max(0,Math.min(24,note.fret+pitches[key]));
      else if(key==='b'){
        var bend=Number((note.technique||'').match(/^bend-([1-4])$/)?.[1]||0);
        note.technique=bend===4?'':'bend-'+(bend+1);
      }else if(technique!==undefined)note.technique=technique;
      else note.finger=+key||null;
    });
    if((key==='d'||key==='u')&&selectedExerciseSteps.size===1){
      var next=exerciseDraft.notes.findIndex(function(step,index){
        return index>exerciseDraft.selectedIndex&&step.type!=='rest';
      });
      if(next>=0)setExerciseSelection([next],next);
    }
    refreshAfterExerciseEdit(true);
  }
  function saveExerciseDraft(){if(!exerciseDraft)return;var name=(exerciseDraft.name||'').trim();if(!name){exerciseDraft.error='Enter an exercise name.';exerciseDraft.detailsCollapsed=false;renderExerciseBuilder();document.getElementById('exerciseName').focus();return}if(!(exerciseDraft.description||'').trim()){exerciseDraft.error='Add a short description.';exerciseDraft.detailsCollapsed=false;renderExerciseBuilder();document.getElementById('exerciseDescription').focus();return}var guidance=exerciseDraft.guidance||'';if(!guidance.trim()||guidance.length>exerciseGuidanceLimit){exerciseDraft.error=guidance.trim()?'Practice guidance must be '+exerciseGuidanceLimit+' characters or fewer.':'Add practice guidance.';exerciseDraft.detailsCollapsed=false;renderExerciseBuilder();document.getElementById('exerciseGuidance').focus();return}if(!exerciseDraft.notes.length){exerciseDraft.error='Add at least one step.';renderExerciseBuilder();return}var validated=exerciseDraft.notes.map(validateSharedStep);if(validated.some(function(step){return !step})){exerciseDraft.error='Check each step duration, string, and fret.';renderExerciseBuilder();return}var saved={id:editingExerciseId||('custom-exercise-'+Date.now()+'-'+Math.random().toString(36).slice(2,7)),name:name,description:exerciseDraft.description.trim(),guidance:guidance.trim(),folderPath:(exerciseDraft.folderPath||'').split('/').map(function(part){return part.trim()}).filter(Boolean).join(' / '),timeSignature:'4/4',defaultSubdivision:exerciseDraft.defaultSubdivision||'quarter',notes:validated.map(function(step){step.message=step.message.trim();return step})};var at=customExercises.findIndex(function(x){return x.id===saved.id});var previous=customExercises;customExercises=previous.slice();if(at>=0)customExercises[at]=saved;else customExercises.push(saved);if(!saveCustomExercises()){customExercises=previous;exerciseDraft.error='Could not save this exercise in browser storage.';renderExerciseBuilder();return}exerciseDraft=null;editingExerciseId=null;render()}
  function handleExerciseAction(action,b){if(action==='new-exercise-folder'){var created=cleanFolderPath(window.prompt('Folder name or nested path (for example: Technique / Picking):',''));if(!created)return;if(exerciseFolders.some(function(path){return cleanFolderPath(path).toLowerCase()===created.toLowerCase()})){window.alert('That folder already exists.');return}var oldFolders=exerciseFolders.slice();ensureFolderPath(created);if(!saveExerciseFolders()){exerciseFolders=oldFolders;window.alert('Could not save the folder. Check available browser storage.');return}render();return true}if(action==='rename-exercise-folder'){
  var oldPath=cleanFolderPath(b.dataset.folder),parts=oldPath.split(' / ');
  var newName=String(window.prompt('Rename folder:',parts[parts.length-1])||'').trim();
  if(!newName)return true;
  if(newName.includes('/')){window.alert('Folder names cannot contain /.');return true}
  var newPath=parts.slice(0,-1).concat([newName]).join(' / ');
  var error=relocateExerciseFolder(oldPath,newPath);
  if(error)window.alert(error);else render();
  return true;
}if(action==='delete-exercise-folder'){var folder=cleanFolderPath(b.dataset.folder),prefix=folder+' / ',hasExercise=customExercises.some(function(ex){var path=cleanFolderPath(ex.folderPath);return path===folder||path.indexOf(prefix)===0}),hasSubfolder=exerciseFolders.some(function(path){path=cleanFolderPath(path);return path.indexOf(prefix)===0});if(hasExercise||hasSubfolder){window.alert('This folder must be empty, including subfolders, before it can be deleted.');return true}var previousFolders=exerciseFolders;exerciseFolders=exerciseFolders.filter(function(path){return cleanFolderPath(path)!==folder});if(!saveExerciseFolders()){exerciseFolders=previousFolders;window.alert('Could not delete the folder. Check available browser storage.');return true}delete expandedExerciseFolders[folder];render();return true}if(action==='navigate-exercises'){window.show('exercises');return true}if(action==='navigate-practice'){window.show('practice');return true}if(action==='play-single-exercise'){openSingleExerciseDialog(b.dataset.id?exercise(b.dataset.id):previewExerciseData());return true}if(action==='cancel-single-exercise'){document.getElementById('singleExerciseDialog').close();return true}if(action==='replay-single-exercise'&&singlePlayback){playRoutine(singlePlayback.routine);return true}if(action==='return-to-exercise'){stopRoutine('Playback stopped.');updateSinglePlaybackControls(false);window.show('exercises');return true}if(action==='play-exercise-preview'){playExercisePreview();return true}if(action==='pause-exercise-preview'){if(exercisePreview.playing)pauseExercisePreview();else if(exercisePreview.paused)playExercisePreview();return true}if(action==='previous-exercise-preview'){navigateExercisePreview(-1);return true}if(action==='next-exercise-preview'){navigateExercisePreview(1);return true}if(action==='stop-exercise-preview'){stopPreviewAudio();return true}if(action==='new-exercise'){beginExerciseEdit(null);return true}if(action==='edit-exercise'){beginExerciseEdit(customExercises.find(function(x){return x.id===b.dataset.id}));return true}if(action==='delete-exercise'){var id=b.dataset.id,used=routines.some(function(r){return(r.sets||[]).some(function(s){return s.exerciseId===id})})||(draft&&draft.sets.some(function(s){return s.exerciseId===id}));if(used){window.alert('This exercise is used in a saved or edited routine. Remove it from those routines before deleting it.');return true}if(window.confirm('Delete this custom exercise?')){customExercises=customExercises.filter(function(x){return x.id!==id});saveCustomExercises();render()}return true}if(action==='select-exercise-bar'&&exerciseDraft){selectExerciseBar(+b.dataset.index);return true}if(action==='fill-exercise-bar'){fillExerciseBar(+b.dataset.index);return true}if(action==='duplicate-exercise-bar'){changeExerciseBar('duplicate',+b.dataset.index);return true}if(action==='delete-exercise-bar'){changeExerciseBar('delete',+b.dataset.index);return true}if(action==='move-exercise-bar-up'){changeExerciseBar('up',+b.dataset.index);return true}if(action==='move-exercise-bar-down'){changeExerciseBar('down',+b.dataset.index);return true}if(action==='undo-exercise-bar'){changeExerciseBar('undo',0);return true}if(action==='exercise-add-note'&&exerciseDraft){if(exercisePreview.playing||exercisePreview.paused)stopPreviewAudio();exerciseDraft.notes.push({type:'note',string:'low-E',fret:0,duration:exercisePreview.addNoteDuration||'eighth',message:''});setExerciseSelection([exerciseDraft.notes.length-1],exerciseDraft.notes.length-1);renderExerciseBuilder();return true}if(action==='exercise-add-rest'&&exerciseDraft){if(exercisePreview.playing||exercisePreview.paused)stopPreviewAudio();exerciseDraft.notes.push({type:'rest',duration:exercisePreview.addNoteDuration||'eighth',letRing:false,message:''});setExerciseSelection([exerciseDraft.notes.length-1],exerciseDraft.notes.length-1);renderExerciseBuilder();return true}if(action==='cancel-exercise'){stopPreviewAudio();exerciseDraft=null;editingExerciseId=null;render();return true}if(action==='save-exercise'){stopPreviewAudio();saveExerciseDraft();return true}return false}
  function render(){
    refreshExercises();
    var listHtml=routines.length?routines.map(function(r){return'<div class="routine-card"><div><h3>'+esc(r.name)+'</h3><p>'+(r.sets||[]).length+' sets · '+estimatedDuration(r)+' estimated</p></div><div class="routine-actions"><button class="btn" data-action="play-routine" data-id="'+esc(r.id)+'">▶ Play</button><button class="btn" data-action="edit-routine" data-id="'+esc(r.id)+'">Edit</button><button class="btn" data-action="export-routine" data-id="'+esc(r.id)+'">Export</button><button class="btn" data-action="delete-routine" data-id="'+esc(r.id)+'">Delete</button></div></div>'}).join(''):'<div class="practice-empty">No saved routines yet. Create one or import a shared routine.</div>';
    app.innerHTML='<div class="eyebrow">GAIN MOMENTUM - PRACTICE ROUTINES</div><h1 class="title">Build a steady practice.</h1><p class="lede practice-intro">Create routines from your exercises, or import a shared routine file. Routine files include the exercises they need, and imports are added as copies.</p><div class="routine-tools-link"><span>Create or import exercises for your sets. Shared routine files include their exercises.</span><button class="btn" data-action="navigate-exercises">Manage exercises →</button></div><div class="practice-columns"><article class="box"><div class="section" style="margin-top:0"><h2>Your routines</h2><div class="routine-actions"><button class="btn" data-action="import-routine">Import routine</button><button class="primary" data-action="new-routine">＋ New routine</button></div></div><p class="share-status" id="routineShareStatus" aria-live="polite"></p><div class="routine-list">'+listHtml+'</div><div class="routine-editor" id="routineEditor"></div><div class="routine-player box" id="routinePlayer">'+countInBanner("routineCountIn","countIn")+lastIterationBanner+'<h2>Practice player</h2><div class="exercise-property-actions"><button type="button" class="btn" id="routineReplayExercise" data-action="replay-single-exercise" hidden>Play again</button><button type="button" class="btn" id="routineReturnToExercise" data-action="return-to-exercise" hidden>Back to exercises</button></div><div class="player-status" id="routineStatus" aria-live="polite">Choose a saved routine to begin.</div><div class="practice-actions"><button class="btn" id="routinePreviousIteration" disabled aria-label="Previous iteration">← Previous iteration</button><button class="btn" id="routinePreviousNote" disabled aria-label="Previous note">← Previous note</button><button class="btn" id="routineNextNote" disabled aria-label="Next note">Next note →</button><button class="btn" id="routineNextIteration" disabled aria-label="Next iteration">Next iteration →</button><button class="primary" id="routinePause" disabled>Ⅱ Pause</button><button class="btn" id="routineStop" disabled>■ Stop</button><label class="play-notes-label"><input id="routinePlayNotes" type="checkbox"> Play Notes</label></div><div class="routine-fret fret" id="routineFret"></div><section class="tab-panel"><h3>Guitar tab</h3><div class="exercise-tab" id="routineTab"></div></section><div class="exercise-note-message routine-note-message" id="routineNoteMessage" hidden></div><div class="playback-progress"><div class="progress-summary"><span id="routineExercise">Exercise: —</span><span id="routineSetProgress">Set — of —</span></div><div class="progress-summary"><span id="routineIterationProgress">Iteration — of —</span><strong id="routineTempo">— BPM</strong></div><div class="progress-track" id="routineProgressTrack" role="progressbar" aria-label="Routine iteration progress" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><div id="routineProgressFill"></div></div><small class="progress-caption" id="routineProgressText">0 / 0 total iterations completed</small></div></div></article></div>';
    exerciseApp.innerHTML='<div class="eyebrow">GAIN SKILL - EXERCISES</div><h1 class="title">Your exercises.</h1><p class="lede">Create exercises for your routines, or import a shared exercise or group. Imported exercises are added as copies.</p><div class="exercise-page-layout"><aside class="aside exercise-page-panel"><div class="custom-exercise-section"><div class="section"><h3>My exercises</h3><div class="routine-actions"><button class="btn" data-action="import-exercise">Import file</button><button class="btn" data-action="export-exercise-group" '+(customExercises.length||exerciseFolders.some(Boolean)?'':'disabled')+'>Export library</button><button class="btn" data-action="new-exercise">＋ New exercise</button></div></div><p class="share-status" id="exerciseShareStatus" aria-live="polite"></p><div id="customExerciseList"></div></div></aside><div id="exerciseBuilder"></div></div><dialog id="singleExerciseDialog" aria-labelledby="singleExerciseTitle"><form><h2 id="singleExerciseTitle">Play exercise</h2><strong></strong><label>Tempo (BPM)<input type="number" min="40" max="220" required name="tempo"></label><label><input type="checkbox" name="countIn"> Four-beat count-in</label><div class="exercise-property-actions"><button type="button" class="btn" data-action="cancel-single-exercise">Cancel</button><button type="submit" class="primary">Play</button></div></form></dialog>';
    document.getElementById('routinePlayNotes').checked=GainlyStorage.playNotes.load();drawFretboard(null);renderCustomExerciseList();if(draft)renderEditor();if(exerciseDraft)renderExerciseBuilder();bindPlayer();
  }
  function defaultSet(){var ex=exercises[0];return ex?{exerciseId:ex.id,reps:2,tempo:80,countIn:0,countInBetweenReps:false,subdivision:ex.defaultSubdivision}:null}
  function routineExerciseOptions(selectedId){var groups=Object.create(null);exercises.forEach(function(ex){var path=cleanFolderPath(ex.folderPath)||'Unfiled';groups[path]=groups[path]||[];groups[path].push(ex)});return Object.keys(groups).sort(function(a,b){if(a==='Unfiled')return -1;if(b==='Unfiled')return 1;return a.localeCompare(b)}).map(function(path){var options=groups[path].slice().sort(function(a,b){return a.name.localeCompare(b.name)}).map(function(ex){return'<option value="'+esc(ex.id)+'" '+(selectedId===ex.id?'selected':'')+'>'+esc(ex.name)+'</option>'}).join('');return'<optgroup label="'+esc(path)+'">'+options+'</optgroup>'}).join('')}
  function warningControl(set){
    var options=Object.entries(warningOptions).map(function([value,label]){
      return '<option value="'+value+'"'+(value===set.lastWarning?' selected':'')+'>'+label+'</option>';
    }).join('');
    return '<label class="set-warning">LAST ITERATION WARNING (5 PULSES)<select data-field="lastWarning">'+options+'</select></label>';
  }
  function renderEditor(){var host=document.getElementById('routineEditor');if(!host||!draft)return;host.innerHTML='<div class="rule"></div><h2>'+(editingId?'Edit routine':'New routine')+'</h2><label>ROUTINE NAME<input id="routineName" type="text" maxlength="60" value="'+esc(draft.name)+'" placeholder="e.g. Morning warm-up"></label><div class="set-list">'+draft.sets.map(function(s,i){var ex=exercise(s.exerciseId),subdivision=s.subdivision||ex.defaultSubdivision||'quarter';return'<div class="set-row" data-set="'+i+'"><label>EXERCISE<select data-field="exerciseId">'+routineExerciseOptions(s.exerciseId)+'</select></label><label>REPETITIONS<input data-field="reps" type="number" min="1" max="50" value="'+(+s.reps||1)+'"></label><label>TEMPO (BPM)<input data-field="tempo" type="number" min="40" max="220" value="'+(+s.tempo||80)+'"></label><label>COUNT-IN (BEATS; 0 INHERITS)<input data-field="countIn" type="number" min="0" max="30" step="1" value="'+(+s.countIn||0)+'"></label><label>SUBDIVISION<select data-field="subdivision"><option value="quarter" '+(subdivision==='quarter'?'selected':'')+'>Quarter · 1 / beat</option><option value="eighth" '+(subdivision==='eighth'?'selected':'')+'>Eighth · 2 / beat</option><option value="triplet" '+(subdivision==='triplet'?'selected':'')+'>Triplet · 3 / beat</option><option value="sixteenth" '+(subdivision==='sixteenth'?'selected':'')+'>Sixteenth · 4 / beat</option></select></label><label class="set-countin-toggle"><span>COUNT IN BETWEEN REPS</span><input data-field="countInBetweenReps" type="checkbox" '+(s.countInBetweenReps?'checked':'')+'></label>'+warningControl(s)+'<div class="set-controls"><button type="button" data-action="up-set" data-index="'+i+'" aria-label="Move set up">↑</button><button type="button" data-action="down-set" data-index="'+i+'" aria-label="Move set down">↓</button><button type="button" data-action="remove-set" data-index="'+i+'" aria-label="Remove set">×</button></div></div>'}).join('')+'</div><div class="editor-footer"><button class="btn" data-action="add-set">＋ Add exercise set</button><div class="practice-actions"><button class="btn" data-action="cancel-edit">Cancel</button><button class="primary" data-action="save-routine">Save routine</button></div></div>';
    host.querySelector('#routineName').addEventListener('input',function(){draft.name=this.value});host.querySelectorAll('.set-row').forEach(function(row){row.querySelectorAll('[data-field]').forEach(function(input){input.addEventListener('change',function(){var set=draft.sets[+row.dataset.set],field=this.dataset.field;if(field==='exerciseId'){set.exerciseId=this.value;set.subdivision=exercise(this.value).defaultSubdivision||'quarter';row.querySelector('[data-field="subdivision"]').value=set.subdivision}else if(field==='subdivision'||field==='lastWarning')set[field]=this.value;else if(field==='countInBetweenReps')set[field]=this.checked;else set[field]=Math.max(+this.min||0,Math.min(+this.max||999,+this.value||0))})})});
  }
  function beginEdit(r){if(!r&&!exercises.length){setShareStatus('routine','Create or import an exercise before building a routine.');return}if(runner.playing)stopRoutine('Playback stopped to edit the routine.');editingId=r?r.id:null;draft=r?JSON.parse(JSON.stringify(r)):{name:'',sets:[defaultSet()]};render();document.getElementById('routineName').focus()}
  function clearTimers(){clearTimeout(runner.stageTimer);clearInterval(runner.countdownTimer);clearInterval(runner.noteScheduleTimer);runner.stageTimer=runner.countdownTimer=runner.noteScheduleTimer=null;runner.noteScheduleEvents=[];runner.noteScheduleIndex=0;stopMetronome()}
  function clearHighlight(){drawFretboard(null)}
  function stopRoutine(message){
    document.getElementById('lastIterationWarning').hidden=true;
    clearTimers();stopNoteSound();stopClickSounds();runner.playing=false;runner.paused=false;runner.routine=null;runner.sequence=[];runner.seekSelected=false;runner.totalIterations=0;runner.completedIterations=0;runner.lastCountInBeats=0;runner.countdownEndAt=0;runner.countdownRemaining=0;showRoutineNoteMessage('');updateCountdown();showCountIn(null);clearHighlight();updateProgress(message||'Playback stopped.');var pause=document.getElementById('routinePause'),stop=document.getElementById('routineStop');if(pause){pause.disabled=true;pause.textContent='Ⅱ Pause'}if(stop)stop.disabled=true;updateNavigation()}
  function resumeRoutineAudio(ac){if(!ac||!runner.playing||runner.paused||runner.audioResumePromise)return;var state=ac.state;if(state==='suspended'||state==='interrupted'){try{runner.audioResumePromise=Promise.resolve(ac.resume()).then(function(){runner.audioResumePromise=null;if(ac.state==='running'){var status=document.getElementById('routineStatus');if(status&&status.textContent.indexOf('Audio ')===0)setStatus('Playback audio restored.')}}).catch(function(){runner.audioResumePromise=null;setStatus('Audio is paused by the browser or audio device. Press Resume to try again.')})}catch(e){runner.audioResumePromise=null;setStatus('Audio could not resume. Check the browser audio output and press Resume to try again.')}}}
  function audioContext(){var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;if(!runner.audio||runner.audio.state==='closed'){runner.audio=new C();runner.audioStateHandler=null}if(!runner.audioStateHandler){runner.audioStateHandler=function(){if(!runner.playing||runner.paused)return;if(runner.audio.state==='running'){var status=document.getElementById('routineStatus');if(status&&status.textContent.indexOf('Audio ')===0)setStatus('Playback audio restored.')}else resumeRoutineAudio(runner.audio)};runner.audio.addEventListener('statechange',runner.audioStateHandler)}resumeRoutineAudio(runner.audio);return runner.audio}
  function clickSound(ac,accent,subdivision,when){
    if(ac)trackOscillator(runner.clickOscillators,practiceClick(ac,accent,subdivision,when))
  }
  function stopMetronome(){clearTimeout(runner.metronomeTimer);runner.metronomeTimer=null}
  function scheduleMetronomeTick(){stopMetronome();var ac=audioContext(),delay=Math.max(0,(runner.metronomeNextAt-ac.currentTime-.10)*1000);runner.metronomeTimer=setTimeout(function(){runner.metronomeTimer=null;metronomeTick()},delay)}
  function metronomeTick(){if(!runner.playing||runner.paused)return;var ac=audioContext(),beatIndex=Math.floor(runner.metronomeIndex/runner.metronomeSubdivisionCount),onBeat=runner.metronomeIndex%runner.metronomeSubdivisionCount===0;clickSound(ac,onBeat&&beatIndex%4===0,!onBeat,runner.metronomeNextAt);runner.metronomeIndex++;runner.metronomeNextAt+=runner.metronomeBeatMs/1000/runner.metronomeSubdivisionCount;scheduleMetronomeTick()}
  function startMetronomeForSet(){stopMetronome();var s=runner.routine.sets[runner.setIndex],ex=exercise(s.exerciseId),kind=s.subdivision||ex.defaultSubdivision||'quarter',counts={quarter:1,eighth:2,triplet:3,sixteenth:4},ac=audioContext(),start=ac.currentTime+.06;runner.metronomeSubdivisionCount=counts[kind]||1;runner.metronomeBeatMs=60000/(+s.tempo||80);runner.metronomeIndex=0;runner.metronomeNextAt=start;runner.noteAudioAt=start;runner.noteDuePerformance=performance.now()+60;scheduleMetronomeTick()}
  function trackOscillator(list,o){list.push(o);o.onended=function(){var i=list.indexOf(o);if(i>=0)list.splice(i,1)}}
  function stopOscillators(list){var now=runner.audio?runner.audio.currentTime:0;list.slice().forEach(function(o){try{o.stop(now)}catch(e){}});list.length=0}
  function stopNoteSound(){clearInterval(runner.noteScheduleTimer);runner.noteScheduleTimer=null;runner.noteScheduleEvents=[];runner.noteScheduleIndex=0;stopOscillators(runner.noteOscillators)}
  function stopClickSounds(){stopOscillators(runner.clickOscillators)}
  function setStatus(text){var el=document.getElementById('routineStatus');if(el)el.textContent=text}
  function schedule(ms,fn,phase){clearTimeout(runner.stageTimer);runner.stageRemaining=Math.max(0,ms);runner.stageDue=performance.now()+runner.stageRemaining;runner.stageCallback=fn;runner.stagePhase=phase||'';runner.stageTimer=setTimeout(function(){runner.stageTimer=null;runner.stageRemaining=0;runner.stageCallback=null;runner.stagePhase='';if(runner.playing&&!runner.paused)fn()},runner.stageRemaining)}
  function scheduleAt(due,fn,phase){clearTimeout(runner.stageTimer);runner.stageDue=due;runner.stageRemaining=Math.max(0,due-performance.now());runner.stageCallback=fn;runner.stagePhase=phase||'';runner.stageTimer=setTimeout(function(){runner.stageTimer=null;runner.stageRemaining=0;runner.stageCallback=null;runner.stagePhase='';if(runner.playing&&!runner.paused)fn()},runner.stageRemaining)}
  function updateCountdown(value){var el=document.getElementById('routineCountdown');if(!el)return;el.textContent=value?value+' '+(value===1?'beat':'beats'):'—'}
  function showCountIn(ex,beats){var banner=document.getElementById('routineCountIn');if(!banner)return;if(!ex){banner.hidden=true;return}banner.hidden=false;document.getElementById('countInExercise').textContent=ex.name;document.getElementById('countInGuidance').textContent=ex.guidance;document.getElementById('countInBeat').textContent=beats}
  function lastIterationChime(remainingMs) {
    var ac=audioContext();
    if(!ac)return;
    var elapsed=warningMs-remainingMs;
    var now=ac.currentTime;
    // Schedule on the audio clock so rendering cannot change the pulse spacing.
    // On resume, skip elapsed pulses and preserve the quiet tail.
    for(var index=0;index<pulseCount;index++){
      var offset=index*pulseSpacingMs-elapsed;
      if(offset+pulseMs<=0)continue;
      var start=now+Math.max(0,offset)/1000;
      var end=now+(offset+pulseMs)/1000;
      var oscillator=ac.createOscillator(),gain=ac.createGain();
      oscillator.frequency.value=1320;
      var attack=Math.min(.008,(end-start)/3);
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(.16,start+attack);
      gain.gain.setValueAtTime(.16,Math.max(start+attack,end-.055));
      gain.gain.linearRampToValueAtTime(0,end);
      oscillator.connect(gain);
      gain.connect(ac.destination);
      trackOscillator(runner.clickOscillators,oscillator);
      oscillator.start(start);
      oscillator.stop(end);
    }
  }

  function warnLastIteration(remainingMs) {
    stopMetronome();
    stopNoteSound();
    stopClickSounds();
    var set=runner.routine.sets[runner.setIndex],ex=exercise(set.exerciseId);
    runner.noteIndex=0;
    updateProgress(ex.name+' · Last iteration');
    var banner=document.getElementById('lastIterationWarning');
    banner.querySelector('p').textContent=ex.name+' · '+set.reps+' of '+set.reps;
    banner.hidden=false;
    lastIterationChime(remainingMs);
    schedule(remainingMs,function(){
      banner.hidden=true;
      if(set.countInBetweenReps)startCountIn(true);
      else beginSetPlayback();
    },'warning');
  }

  function countInBeat(){var s=runner.routine.sets[runner.setIndex],interval=60000/(+s.tempo||80);clickSound(audioContext(),runner.countInBeatsRemaining===runner.countInBeatsTotal);updateCountdown(runner.countInBeatsRemaining);showCountIn(exercise(s.exerciseId),runner.countInBeatsRemaining);if(runner.countInBeatsRemaining>1){runner.countInBeatsRemaining--;schedule(interval,countInBeat,'countin')}else{runner.countInBeatsRemaining=0;schedule(interval,function(){updateCountdown(0);showCountIn(null);if(runner.resumeAtCurrentNote){runner.resumeAtCurrentNote=false;beginPlaybackAtCurrentNote()}else beginSetPlayback()},'countinTransition')}}
  function startCountIn(preserveRepetition,preserveNote){stopMetronome();stopNoteSound();stopClickSounds();runner.stagePhase='countin';var s=runner.routine.sets[runner.setIndex],ex=exercise(s.exerciseId),beats=countInBeats(s,runner.lastCountInBeats);if(!preserveRepetition)runner.rep=0;if(!preserveNote)runner.noteIndex=0;drawFretboard(null,ex);updateProgress(ex.name+' · Count-in');if(beats>0){runner.lastCountInBeats=beats;runner.countInBeatsTotal=beats;runner.countInBeatsRemaining=beats;updateCountdown(beats);showCountIn(ex,beats);countInBeat()}else{updateCountdown(0);showCountIn(null);if(runner.resumeAtCurrentNote){runner.resumeAtCurrentNote=false;beginPlaybackAtCurrentNote()}else beginSetPlayback()}}
  // A fresh count-in starts a new scheduling window between repetitions.
  function repetitionEvents(notes, set, rep, noteIndex, at) {
    var quarter = 60 / (+set.tempo || 80);
    var end = set.countInBetweenReps ? rep + 1 : +set.reps;
    // Rebuild the audio schedule after the warning instead of playing through it.
    if (set.lastWarning === 'always' && rep < +set.reps - 1) end = Math.min(end, +set.reps - 1);
    var events = [];
    for (var current = rep; current < end; current++) {
      var first = current === rep ? noteIndex : 0;
      for (var i = first; i < notes.length; i++) {
        events.push(...exerciseSoundEvents(notes, i, quarter, at, i === first));
        at += quarter * noteDurationBeats(notes[i]);
      }
    }
    return events;
  }

  function scheduleRemainingNoteSounds() {
    clearInterval(runner.noteScheduleTimer);
    runner.noteScheduleTimer = null;
    runner.noteScheduleEvents = [];
    runner.noteScheduleIndex = 0;
    stopNoteSound();
    if (!runner.routine.singleExercise && !document.getElementById('routinePlayNotes').checked) return;
    var s = runner.routine.sets[runner.setIndex], ex = exercise(s.exerciseId);
    runner.noteScheduleEvents = repetitionEvents(ex.notes, s, runner.rep, runner.noteIndex, runner.noteAudioAt);
    function fillNoteAudioWindow(){if(!runner.playing||runner.paused)return;var ac=audioContext();if(!ac||ac.state!=='running')return;var horizon=ac.currentTime+.18;while(runner.noteScheduleIndex<runner.noteScheduleEvents.length&&runner.noteScheduleEvents[runner.noteScheduleIndex].when<=horizon){var event=runner.noteScheduleEvents[runner.noteScheduleIndex++];exerciseNoteTone(ac,event,runner.noteOscillators)}if(runner.noteScheduleIndex>=runner.noteScheduleEvents.length){clearInterval(runner.noteScheduleTimer);runner.noteScheduleTimer=null}}fillNoteAudioWindow();if(runner.noteScheduleIndex<runner.noteScheduleEvents.length)runner.noteScheduleTimer=setInterval(fillNoteAudioWindow,25)}
  function beginSetPlayback(){startMetronomeForSet();scheduleRemainingNoteSounds();startRepetition()}
  function beginPlaybackAtCurrentNote(){var s=runner.routine.sets[runner.setIndex],ex=exercise(s.exerciseId);startMetronomeForSet();scheduleRemainingNoteSounds();showRoutineNoteMessage(latestNoteMessage(ex,runner.noteIndex));updateProgress(ex.name+' · Playing');playCurrentNote()}
  function startRepetition(){var s=runner.routine.sets[runner.setIndex],ex=exercise(s.exerciseId);runner.noteIndex=0;showRoutineNoteMessage('');updateProgress(ex.name+' · Playing');playCurrentNote()}
  function playCurrentNote(){var s=runner.routine.sets[runner.setIndex],ex=exercise(s.exerciseId),note=ex.notes[runner.noteIndex],quarterMs=60000/(+s.tempo||80),noteDuration=quarterMs*noteDurationBeats(note),message=stepMessage(note);runner.stagePhase='note';if(message)showRoutineNoteMessage(message);drawFretboard(note,ex,'routineFret',routineNextFret());if(runner.setIndex===0&&runner.rep===0&&runner.noteIndex===0)scrollRoutinePlayerToBottom();runner.noteAudioAt+=noteDuration/1000;runner.noteDuePerformance+=noteDuration;scheduleAt(runner.noteDuePerformance,function(){runner.noteIndex++;if(runner.noteIndex<ex.notes.length){playCurrentNote();return}runner.rep++;runner.completedIterations++;showRoutineNoteMessage('');updateProgress(ex.name+(runner.rep<+s.reps?' · Repetition complete':' · Set complete'));if(runner.rep<+s.reps){
        if(runner.rep===+s.reps-1 && hasLastIterationWarning(s,runner.lastCountInBeats)){
          warnLastIteration(warningMs);
        }else if(s.countInBetweenReps)startCountIn(true);
        else startRepetition();
        return;
      }runner.setIndex++;if(runner.setIndex<runner.routine.sets.length)startCountIn();else finishRoutine()},'note')}
  function finishRoutine(){clearTimers();stopNoteSound();stopClickSounds();runner.playing=false;runner.paused=false;runner.completedIterations=runner.totalIterations;runner.setIndex=runner.routine.sets.length-1;runner.rep=+runner.routine.sets[runner.setIndex].reps;runner.countdownEndAt=0;updateCountdown();showCountIn(null);clearHighlight();updateProgress(runner.routine.singleExercise?'Exercise complete.':'Routine complete. Nice work.');document.getElementById('routinePause').disabled=true;document.getElementById('routineStop').disabled=true;updateNavigation()}
  function playRoutine(r){if(!r||!r.sets||!r.sets.length){setStatus('Add at least one exercise set before playing.');return}stopPreviewAudio();stopRoutine('Preparing routine…');updateSinglePlaybackControls(!!r.singleExercise);
    try {
      if(!audioContext())return setStatus('Audio is unavailable in this browser.');
    } catch(error) {
      return setStatus('Audio is unavailable. Check your browser and audio device.');
    }
    runner.routine=JSON.parse(JSON.stringify(r));runner.sequence=buildSequence(runner.routine);runner.totalIterations=r.sets.reduce(function(sum,s){return sum+(+s.reps||1)},0);runner.completedIterations=0;runner.lastCountInBeats=0;runner.setIndex=0;runner.rep=0;runner.noteIndex=0;runner.seekSelected=false;runner.playing=true;runner.paused=false;document.getElementById('routinePause').disabled=false;document.getElementById('routineStop').disabled=false;document.getElementById('routinePause').textContent='Ⅱ Pause';updateNavigation();updateProgress('Starting routine…');startCountIn()}
  function pauseRoutine(){if(!runner.playing)return;if(!runner.paused){runner.paused=true;clearTimeout(runner.stageTimer);runner.stageRemaining=Math.max(0,runner.stageDue-performance.now());
    if(runner.stagePhase==='warning'){
      stopClickSounds();
      document.getElementById('lastIterationWarning').hidden=true;
    }
    if(runner.stagePhase==='note'){stopMetronome();stopNoteSound();stopClickSounds()}document.getElementById('routinePause').textContent='▶ Resume';setStatus('Paused · '+(runner.routine.sets[runner.setIndex]?exercise(runner.routine.sets[runner.setIndex].exerciseId).name:''));updateNavigation();return}var resumeAtNote=runner.stagePhase==='note'||runner.resumeAtCurrentNote;runner.paused=false;document.getElementById('routinePause').textContent='Ⅱ Pause';updateNavigation();
    if(runner.stagePhase==='warning'){
      warnLastIteration(runner.stageRemaining);
      return;
    }
    runner.stageCallback=null;runner.stagePhase='';runner.stageRemaining=0;runner.seekSelected=false;runner.resumeAtCurrentNote=resumeAtNote;startCountIn(true,resumeAtNote)}
  function bindPlayer(){var pause=document.getElementById('routinePause'),stop=document.getElementById('routineStop'),playNotes=document.getElementById('routinePlayNotes'),previous=document.getElementById('routinePreviousNote'),next=document.getElementById('routineNextNote'),previousIteration=document.getElementById('routinePreviousIteration'),nextIteration=document.getElementById('routineNextIteration');document.getElementById('warningPause').onclick=pauseRoutine;
    document.getElementById('warningStop').onclick=function(){stop.click()};
    pause.onclick=pauseRoutine;stop.onclick=function(){stopRoutine('Playback stopped.')};playNotes.onchange=function(){GainlyStorage.playNotes.save(this.checked);if(runner.playing){stopNoteSound();if(this.checked&&!runner.paused)scheduleRemainingNoteSounds()}};previous.onclick=function(){seekNote(-1)};next.onclick=function(){seekNote(1)};previousIteration.onclick=function(){seekIteration(-1)};nextIteration.onclick=function(){seekIteration(1)}}
  document.addEventListener('keydown',handleExerciseShortcut);
  document.addEventListener('click',function(e){
    var edit=e.target.closest('[data-exercise-edit]');
    if(edit&&exerciseDraft)editExerciseSteps(edit.dataset.exerciseEdit,false);
  });
  document.addEventListener('click',function(e){var b=e.target.closest('[data-action]');if(!b)return;var action=b.dataset.action,id=b.dataset.id,r=routines.find(function(x){return x.id===id});if(action==='import-exercise'){openShareFilePicker('exercise');return}if(action==='export-exercise'){exportExercise(id);return}if(action==='export-exercise-group'){exportExerciseGroup(b.dataset.folder);return}if(action==='import-routine'){openShareFilePicker('routine');return}if(action==='export-routine'){exportRoutine(id);return}if(handleExerciseAction(action,b))return;if(action==='new-routine')beginEdit(null);else if(action==='edit-routine'&&r)beginEdit(r);else if(action==='delete-routine'&&r){if(window.confirm('Delete “'+r.name+'”?')){routines=routines.filter(function(x){return x.id!==id});saveRoutines();render()}}else if(action==='play-routine'&&r)playRoutine(r);else if(action==='add-set'&&draft){draft.sets.push(defaultSet());renderEditor()}else if(action==='remove-set'&&draft){draft.sets.splice(+b.dataset.index,1);renderEditor()}else if((action==='up-set'||action==='down-set')&&draft){var i=+b.dataset.index,j=i+(action==='up-set'?-1:1);if(j>=0&&j<draft.sets.length){var t=draft.sets[i];draft.sets[i]=draft.sets[j];draft.sets[j]=t;renderEditor()}}else if(action==='cancel-edit'){draft=null;editingId=null;render()}else if(action==='save-routine'&&draft){var name=(draft.name||'').trim();if(!name){document.getElementById('routineName').focus();return}if(!draft.sets.length){setStatus('Add at least one exercise set before saving.');return}var saved={id:editingId||('routine-'+Date.now()),name:name,sets:draft.sets.map(function(s){return{exerciseId:s.exerciseId,reps:Math.max(1,Math.min(50,+s.reps||1)),tempo:Math.max(40,Math.min(220,+s.tempo||80)),countIn:Math.max(0,Math.min(30,+s.countIn||0)),countInBetweenReps:!!s.countInBetweenReps,lastWarning:s.lastWarning,subdivision:s.subdivision||exercise(s.exerciseId).defaultSubdivision||'quarter'}})};if(editingId){var at=routines.findIndex(function(x){return x.id===editingId});if(at>=0)routines[at]=saved}else routines.push(saved);draft=null;editingId=null;if(!saveRoutines())setStatus('Could not save routines in this browser. Check available storage.');render()}});
  render();
})();
