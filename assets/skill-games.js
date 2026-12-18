(function(){
  'use strict';
  var page=document.getElementById('skillgames');
  if(!page)return;
  function find(selector){return page.querySelector(selector)}
  var gameInput=find('#skillGame'),levelInput=find('#skillLevel'),startButton=find('#skillStart'),stopButton=find('#skillStop');
  var status=find('#skillStatus'),prompt=find('#skillPrompt'),timer=find('#skillTime'),score=find('#skillScore');
  var answerPanel=find('#skillAnswers'),board=find('#skillBoard'),records=find('#skillRecords'),celebration=find('#skillCelebration');
  var gameOver=find('#skillGameOver'),gameOverResult=find('#skillGameOverResult');
  var clearRecordsButton=find('#skillClearRecords');
  var strikeIcons=find('#skillStrikeIcons'),strikeStatus=find('#skillStrikeStatus');
  var stringPicker=find('#skillStrings'),stringMultiplier=find('#skillStringMultiplier');
  var earPanel=find('#skillEar'),earRoot=find('#skillEarRoot'),earOctave=find('#skillEarOctave'),earPlayback=find('#skillEarPlayback');
  var earAnswers=find('#skillEarAnswers'),earPreview=find('#skillEarPreview'),earReplay=find('#skillEarReplay');
  var earTones=[],earPreviewTimer=null,earHighlights=[],earHighlightFrame=null,earHighlightedButton=null;
  var intervals=['Unison','Minor 2nd','Major 2nd','Minor 3rd','Major 3rd','Perfect 4th','Tritone','Perfect 5th','Minor 6th','Major 6th','Minor 7th','Major 7th'];
  var beginnerIntervals=[0,4,7];
  var noviceIntervals=beginnerIntervals.concat(3,5,11);
  var earIntervals={
    beginner:beginnerIntervals,
    novice:noviceIntervals,
    intermediate:noviceIntervals.concat(10,2,9),
    god:intervals.map(function(_,index){return index})
  };
  var notes=['C','C♯ / D♭','D','D♯ / E♭','E','F','F♯ / G♭','G','G♯ / A♭','A','A♯ / B♭','B'];
  var tuning=[4,11,7,2,9,4],strings=['High E','B','G','D','A','Low E'];
  var levels={
    beginner:{name:'Beginner',seconds:20,goal:2,celebration:'✦'},
    novice:{name:'Novice',seconds:15,goal:5,celebration:'✧'},
    intermediate:{name:'Intermediate',seconds:10,goal:10,celebration:'★'},
    advanced:{name:'Advanced',seconds:5,celebration:'⚡'},
    god:{name:'God mode',seconds:5,goal:'all',celebration:'♛'}
  };
  var modes={
    name:{title:'Name That Note',levels:Object.keys(levels)},
    finder:{title:'Fretboard Finder',levels:['beginner','novice','intermediate','god']},
    ear:{title:'Ear Trainer',levels:Object.keys(earIntervals)}
  };
  var bests=GainlyStorage.bests.load(),run=null;
  var positions=[],buttons=[],fretCount=25,marked=[],selectedCell=0;
  var inlayFrets=new Set([3,5,7,9,12,15,17,19,21,24]);
  var gameAudio;
  find('.skill-string-options').innerHTML=strings.map(function(string,index){
    return '<label><input type="checkbox" value="'+index+'" checked> '+string+'</label>';
  }).join('');
  var stringInputs=Array.from(stringPicker.querySelectorAll('input'));
  earRoot.replaceChildren(new Option('Random','random'),...notes.map(function(note,index){return new Option(note,index)}));
  earRoot.value='0';
  renderBoard();
  answerPanel.innerHTML=notes.map(function(note,pitch){
    return '<button type="button" class="btn" data-note-answer="'+pitch+'">'+note+'</button>';
  }).join('');
  var answerButtons=Array.from(answerPanel.querySelectorAll('button'));

  function renderBoard(){
    var header='<th scope="col">String</th>'+Array.from({length:fretCount},function(_,fret){
      if(!fret)return '<th scope="col" class="skill-open" title="Open string. The nut is to the right.">0</th>';
      // Share 90% of the board across 24 frets, tapering without tiny hit areas.
      var width=3.75+(12.5-fret)*0.055;
      return '<th scope="col" style="width:'+width+'%" aria-label="Fret '+fret+
        (inlayFrets.has(fret)?', inlay':'')+'">'+fret+'</th>';
    }).join('');
    var rows=strings.map(function(string,row){
      var cells=Array.from({length:fretCount},function(_,fret){
        var index=positions.length,label=string+' string, '+(fret===0?'open':'fret '+fret);
        positions.push({index:index,row:row,pitch:(tuning[row]+fret)%12,label:label});
        // Anchor dots between strings, doubled at the octaves.
        var inlay=inlayFrets.has(fret)&&(fret%12===0?row===1||row===3:row===2);
        return '<td'+(fret===0?' class="skill-open"':'')+'>'+(inlay?'<i class="skill-inlay" aria-hidden="true"></i>':'')+
          '<button type="button" data-fret-position="'+index+
          '" aria-label="'+label+'" tabindex="-1" disabled><span aria-hidden="true"></span></button></td>';
      }).join('');
      return '<tr><th scope="row">'+string+'</th>'+cells+'</tr>';
    }).join('');
    board.innerHTML='<table aria-label="Standard tuning, open strings through fret 24"><thead><tr>'+header+
      '</tr></thead><tbody>'+rows+'</tbody></table>';
    buttons=Array.from(board.querySelectorAll('[data-fret-position]'));
  }
  function best(game,level){
    var value=bests[game+'-'+level];
    return Number.isInteger(value)&&value>0?value:0;
  }
  function saveBest(){
    if(run.score<=best(run.game,run.level))return;
    bests[run.game+'-'+run.level]=run.score;
    writeBests();
    updateRecords();
  }
  function writeBests(){
    GainlyStorage.bests.save(bests);
  }
  function clearSelectedRecords(){
    var game=gameInput.value;
    if(run||!window.confirm('Clear all best scores for '+modes[game].title+'?'))return;
    modes[game].levels.forEach(function(level){delete bests[game+'-'+level]});
    writeBests();
    updateRecords();
    status.textContent='Best scores cleared for '+modes[game].title+'.';
  }
  function updateRecords(){
    var game=gameInput.value;
    records.innerHTML=modes[game].levels.map(function(level){
      return '<div><dt>'+levels[level].name+'</dt><dd>'+best(game,level)+'</dd></div>';
    }).join('');
    clearRecordsButton.disabled=Boolean(run)||!modes[game].levels.some(function(level){return best(game,level)>0});
  }
  function updateSettings(){
    var game=gameInput.value,previous=levelInput.value;
    var stage=find('#skillStage');
    if(stage.dataset.game!==game){
      stage.dataset.game=game;
      find('#skillIcon').setAttribute('href','#skill-icon-'+game);
      var words=modes[game].title.split(' ');
      var accent=document.createElement('b');
      accent.textContent=words.pop();
      var logo=document.createElement('span');
      logo.className='skill-logo';
      logo.append(words.join(' ')+' ',accent);
      find('#skillTitle').replaceChildren(logo);
    }
    levelInput.replaceChildren(...modes[game].levels.map(function(key){
      return new Option(levels[key].name,key);
    }));
    if(modes[game].levels.includes(previous))levelInput.value=previous;
    updateReadyView();
  }
  function clearMarks(){
    marked.forEach(function(button){
      button.classList.remove('skill-target','skill-found','skill-wrong');
      button.firstElementChild.textContent='';
      button.setAttribute('aria-label',positions[+button.dataset.fretPosition].label);
    });
    marked=[];
  }
  function mark(index,className,symbol,description){
    var button=buttons[index];
    button.classList.add(className);
    button.firstElementChild.textContent=symbol;
    button.setAttribute('aria-label',positions[index].label+', '+description);
    marked.push(button);
  }
  function activeStrings(){
    return new Set(stringInputs.filter(function(input){return input.checked}).map(function(input){return +input.value}));
  }
  function updateStringControls(active,finder){
    var count=activeStrings().size;
    stringPicker.hidden=finder;
    stringPicker.disabled=active;
    startButton.disabled=active||(!finder&&count===0);
    stringMultiplier.textContent=count?'Score multiplier: ×'+count:'Select at least one string to start.';
  }
  function setControls(active){
    var finder=gameInput.value==='finder',ear=gameInput.value==='ear';
    gameInput.disabled=levelInput.disabled=active;
    updateStringControls(active,finder||ear);
    stopButton.disabled=!active;
    clearRecordsButton.disabled=active||!modes[gameInput.value].levels.some(function(level){return best(gameInput.value,level)>0});
    answerPanel.hidden=finder||ear;
    board.hidden=ear;
    earPanel.hidden=!ear;
    find('#skillTimerPanel').hidden=ear;
    setEarControls(active);
    answerButtons.forEach(function(button){button.disabled=!active});
    buttons.forEach(function(button,index){
      button.disabled=!active||!finder;
      button.tabIndex=active&&finder&&index===selectedCell?0:-1;
    });
  }
  function updateReadyView(){
    var finder=gameInput.value==='finder',level=levels[levelInput.value];
    clearMarks();
    stopEarAudio();
    celebration.close();
    gameOver.close();
    score.textContent='0';
    timer.textContent=(finder?20:level.seconds)+' s';
    updateStrikes(0);
    if(gameInput.value==='ear'){
      prompt.textContent='Identify the interval to earn one point. '+
        (failureLimit()===1?'One wrong answer ends the run.':'Three wrong answers end the run.');
      renderEarAnswers();
    }else prompt.textContent=finder?'Find every requested note before time runs out. '+
      (levelInput.value==='god'?'A wrong guess ends the run.':'Three wrong guesses end the run.'):
      'Name the marked note. '+(levelInput.value==='god'?'Your first answer must be right.':'Earn 10, 5, or 2 points depending on your attempt, multiplied by the number of strings in play.');
    status.textContent='';
    setControls(false);
    updateRecords();
  }
  function failureLimit(){return levelInput.value==='god'?1:3}
  function updateStrikes(count){
    var limit=failureLimit();
    strikeIcons.innerHTML=Array.from({length:limit},function(_,index){
      return '<svg viewBox="0 0 20 20"'+(index<count?' class="taken"':'')+'>'+
        '<path d="M3 5.5 5.5 3 10 7.5 14.5 3 17 5.5 12.5 10 17 14.5 14.5 17 10 12.5 5.5 17 3 14.5 7.5 10Z"/></svg>';
    }).join('');
    strikeStatus.textContent=count+' of '+limit+' strikes used';
  }
  function chooseDifferent(count,previous){
    if(previous<0)return Math.floor(Math.random()*count);
    var choice=Math.floor(Math.random()*(count-1));
    return choice>=previous?choice+1:choice;
  }
  function moveFocus(index){
    if(selectedCell!==index)buttons[selectedCell].tabIndex=-1;
    selectedCell=index;
    buttons[index].tabIndex=0;
    buttons[index].focus({preventScroll:true});
    reveal(index);
  }
  function reveal(index){
    var viewport=board.getBoundingClientRect(),cell=buttons[index].getBoundingClientRect();
    if(cell.left<viewport.left)board.scrollLeft-=viewport.left-cell.left;
    else if(cell.right>viewport.right)board.scrollLeft+=cell.right-viewport.right;
  }
  function begin(){
    if(run)return;
    var game=gameInput.value,level=levelInput.value;
    var enabled=activeStrings();
    if(game==='name'&&!enabled.size)return;
    run={game:game,level:level,score:0,startingBest:best(game,level),target:-1,found:new Set(),attempts:0,failures:0,roundPause:null};
    if(game==='name'){
      run.multiplier=enabled.size;
      run.eligiblePositions=positions.filter(function(position){return enabled.has(position.row)});
    }
    selectedCell=0;
    score.textContent='0';
    status.textContent='';
    updateStrikes(0);
    setControls(true);
    if(game==='ear'){
      nextEarQuestion();
      return;
    }
    prepareGameAudio();
    nextRound();
    if(game==='finder')moveFocus(0);
    else answerButtons[0].focus();
    run.clock=setInterval(tick,100);
  }
  function nextRound(countdownDelay){
    clearMarks();
    run.attempts=0;
    if(run.game==='name')updateStrikes(0);
    run.found.clear();
    var finder=run.game==='finder',level=levels[run.level];
    if(finder){
      run.target=chooseDifferent(notes.length,run.target);
      run.goal=level.goal==='all'?positions.filter(function(p){return p.pitch===run.target}).length:level.goal;
      showFinderGoal();
    }else{
      var eligible=run.eligiblePositions;
      var previous=eligible.indexOf(positions[run.target]);
      var target=eligible[chooseDifferent(eligible.length,previous)];
      run.target=target.index;
      mark(run.target,'skill-target','●','question note');
      prompt.textContent='Name the note on the '+target.label+'.';
      reveal(run.target);
    }
    var seconds=finder?20:level.seconds;
    run.deadline=performance.now()+seconds*1000;
    run.lastSecond=null;
    showCountdown(seconds,countdownDelay);
  }
  function prepareGameAudio(){
    try{
      var AudioContext=window.AudioContext||window.webkitAudioContext;
      if(!AudioContext)return;
      if(!gameAudio)gameAudio=new AudioContext();
      if(gameAudio.state!=='running')gameAudio.resume().catch(function(){});
    }catch(error){}
  }
  function showCountdown(seconds,delay){
    if(run.lastSecond===seconds)return;
    run.lastSecond=seconds;
    timer.textContent=seconds+' s';
    if(seconds&&gameAudio&&gameAudio.state==='running')playTone(seconds<=5?880:520,delay||0,0.06,0.12);
  }
  function playTone(frequency,delay,duration,peak){
    if(!gameAudio)return;
    var start=gameAudio.currentTime+delay;
    var tone=gameAudio.createOscillator();
    var volume=gameAudio.createGain();
    tone.frequency.setValueAtTime(frequency,start);
    volume.gain.setValueAtTime(0.0001,start);
    volume.gain.exponentialRampToValueAtTime(peak,start+0.004);
    volume.gain.exponentialRampToValueAtTime(0.0001,start+duration);
    tone.connect(volume);
    volume.connect(gameAudio.destination);
    tone.start(start);
    tone.stop(start+duration);
    return tone;
  }
  function playAnswerCue(correct){
    if(correct){
      playTone(1046.50,0,0.13,0.12);
      playTone(1567.98,0.13,0.25,0.12);
    }else{
      playTone(311.13,0,0.075,0.14);
      playTone(196,0.08,0.12,0.14);
    }
  }
  function playCelebration(afterWrongAnswer){
    // C5, E5, G5, then C6.
    [523.25,659.25,783.99,1046.50].forEach(function(frequency,index){
      playTone(frequency,(afterWrongAnswer?0.22:0.07)+index*0.12,index===3?0.3:0.14,0.13);
    });
  }
  function playGameOver(afterWrongAnswer){
    [349.23,261.63,196,130.81].forEach(function(frequency,index){
      playTone(frequency,(afterWrongAnswer?0.22:0.04)+index*0.15,index===3?0.35:0.14,0.16);
    });
  }
  function setEarControls(active){
    earRoot.disabled=earOctave.disabled=earPlayback.disabled=active;
    earPreview.disabled=active;
    var earRun=active&&run.game==='ear';
    earReplay.disabled=!earRun||run.answered||run.replaysLeft===0;
    earReplay.textContent=earRun?'Replay tones ('+run.replaysLeft+' left)':'Replay tones';
  }
  function renderEarAnswers(){
    earAnswers.replaceChildren(...earIntervals[levelInput.value].slice().sort(function(a,b){return a-b}).map(function(semitones){
      var button=document.createElement('button');
      button.type='button';
      button.className='ear-answer';
      button.dataset.earInterval=semitones;
      button.textContent=intervals[semitones];
      return button;
    }));
  }
  function stopEarAudio(){
    clearTimeout(earPreviewTimer);
    earPreviewTimer=null;
    earPreview.textContent='Preview intervals';
    earTones.forEach(function(tone){tone.stop()});
    earTones=[];
    cancelAnimationFrame(earHighlightFrame);
    earHighlightFrame=null;
    earHighlights=[];
    setEarHighlight(null);
  }
  function setEarHighlight(button){
    if(earHighlightedButton===button)return;
    if(earHighlightedButton)earHighlightedButton.classList.remove('previewing');
    earHighlightedButton=button;
    if(button)button.classList.add('previewing');
  }
  function updateEarHighlight(){
    var now=gameAudio.currentTime;
    while(earHighlights.length&&earHighlights[0].end<=now)earHighlights.shift();
    var next=earHighlights[0];
    setEarHighlight(next&&next.start<=now?next.button:null);
    earHighlightFrame=next?requestAnimationFrame(updateEarHighlight):null;
  }
  function earRootMidi(){
    var pitch=earRoot.value==='random'?Math.floor(Math.random()*12):+earRoot.value;
    var octave=earOctave.value==='random'?3+Math.floor(Math.random()*3):+earOctave.value;
    return (octave+1)*12+pitch;
  }
  function playEarPair(root,semitones,delay,targetOnly,preview){
    var duration=0.54;
    function schedule(midi,offset){
      var tone=playTone(440*Math.pow(2,(midi-69)/12),delay+offset,duration,0.17);
      if(tone)earTones.push(tone);
    }
    if(!targetOnly)schedule(root,0);
    var targetOffset=targetOnly?0:0.63;
    schedule(root+semitones,targetOffset);
    if(preview&&gameAudio){
      var start=gameAudio.currentTime+delay+targetOffset;
      earHighlights.push({
        start:start,end:start+duration,
        button:earAnswers.querySelector('[data-ear-interval="'+semitones+'"]')
      });
      if(earHighlightFrame===null)earHighlightFrame=requestAnimationFrame(updateEarHighlight);
    }
  }
  function previewEarIntervals(){
    var wasPreviewing=earPreviewTimer!==null;
    stopEarAudio();
    if(wasPreviewing)return;
    prepareGameAudio();
    var root=earRootMidi(),choices=earIntervals[levelInput.value].slice().sort(function(a,b){return a-b});
    choices.forEach(function(interval,index){playEarPair(root,interval,0.04+index*1.35,false,true)});
    earPreview.textContent='Stop preview';
    earPreviewTimer=setTimeout(stopEarAudio,choices.length*1350);
  }
  function playEarQuestion(){
    stopEarAudio();
    prepareGameAudio();
    playEarPair(run.earRoot,run.target,0.04,earPlayback.value==='target');
  }
  function nextEarQuestion(){
    var choices=earIntervals[run.level];
    run.target=choices[chooseDifferent(choices.length,choices.indexOf(run.target))];
    run.earRoot=earRootMidi();
    run.answered=false;
    run.replaysLeft=2;
    earAnswers.querySelectorAll('button').forEach(function(button){
      button.disabled=false;
      button.classList.remove('correct','wrong');
    });
    status.textContent='';
    prompt.textContent='Which interval did you hear?';
    setEarControls(true);
    earAnswers.firstElementChild.focus();
    playEarQuestion();
  }
  function answerEar(button){
    if(run.answered)return;
    run.answered=true;
    var correct=+button.dataset.earInterval===run.target;
    stopEarAudio();
    playAnswerCue(correct);
    earAnswers.querySelector('[data-ear-interval="'+run.target+'"]').classList.add('correct');
    if(correct)addScore(1);
    else{
      button.classList.add('wrong');
      run.failures++;
      updateStrikes(run.failures);
    }
    var feedback=correct?'Correct. +1 point.':'The interval was '+intervals[run.target]+'.';
    if(run.failures>=failureLimit())finish(feedback,false,'wrong');
    else{
      status.textContent=feedback;
      earAnswers.querySelectorAll('button').forEach(function(answer){answer.disabled=true});
      setEarControls(true);
      run.roundPause=setTimeout(function(){
        run.roundPause=null;
        nextEarQuestion();
      },1000);
    }
  }
  function showFinderGoal(){
    prompt.textContent='Find '+notes[run.target]+' · '+run.found.size+' of '+run.goal;
  }
  function answerName(pitch){
    if(!ready('name'))return;
    var target=positions[run.target];
    run.attempts++;
    var correct=pitch===target.pitch;
    playAnswerCue(correct);
    if(correct){
      var earned=[10,5,2][run.attempts-1]*run.multiplier;
      addScore(earned);
      status.textContent='Correct. +'+earned+' points.';
      nextRound(0.39);
    }else{
      updateStrikes(run.attempts);
      var remaining=failureLimit()-run.attempts;
      if(!remaining)finish('Incorrect. The note was '+notes[target.pitch]+'.',false,'wrong');
      else status.textContent='Try again. '+remaining+' guess'+(remaining===1?'':'es')+' left.';
    }
  }
  function answerFinder(index){
    if(!ready('finder')||run.found.has(index))return;
    var position=positions[index];
    var correct=position.pitch===run.target;
    playAnswerCue(correct);
    if(!correct){
      if(!marked.includes(buttons[index]))mark(index,'skill-wrong','×','incorrect');
      run.failures++;
      updateStrikes(run.failures);
      var feedback='That was '+notes[position.pitch]+'. You were looking for '+notes[run.target]+'.';
      if(run.failures>=failureLimit())finish(feedback,false,'wrong');
      else status.textContent=feedback;
      return;
    }
    run.found.add(index);
    mark(index,'skill-found','✓','found');
    showFinderGoal();
    if(run.found.size===run.goal){
      addScore(1);
      status.textContent='Round complete. +1 point.';
      run.roundPause=setTimeout(function(){
        run.roundPause=null;
        nextRound();
      },450);
    }
  }
  function addScore(points){
    run.score+=points;
    score.textContent=run.score;
    saveBest();
  }
  function ready(game){
    if(!run||run.game!==game||run.roundPause!==null)return false;
    tick();
    return Boolean(run);
  }
  function tick(){
    if(!run||run.roundPause!==null)return;
    var remaining=Math.ceil((run.deadline-performance.now())/1000);
    showCountdown(Math.max(0,remaining));
    if(remaining<=0){
      var detail=run.game==='name'?' The note was '+notes[positions[run.target].pitch]+'.':'';
      finish('Time’s up.'+detail,false,'timeout');
    }
  }
  function finish(message,leaving,failure){
    if(!run)return;
    var completed=run;
    clearInterval(completed.clock);
    clearTimeout(completed.roundPause);
    if(completed.game==='ear')stopEarAudio();
    run=null;
    setControls(false);
    status.textContent=message+' Score: '+completed.score+'.';
    if(!leaving){
      startButton.focus({preventScroll:true});
      if(completed.score>completed.startingBest){
        celebration.dataset.level=completed.level;
        celebration.querySelector('[aria-hidden]').textContent=levels[completed.level].celebration;
        celebration.querySelector('strong').textContent='New '+levels[completed.level].name+' best: '+completed.score;
        celebration.showModal();
        playCelebration(failure==='wrong');
      }else if(failure){
        gameOverResult.textContent=status.textContent;
        gameOver.showModal();
        playGameOver(failure==='wrong');
      }
    }
  }
  earPreview.addEventListener('click',previewEarIntervals);
  earReplay.addEventListener('click',function(){
    if(!run||run.game!=='ear'||run.answered||!run.replaysLeft)return;
    run.replaysLeft--;
    setEarControls(true);
    playEarQuestion();
  });
  [earRoot,earOctave,earPlayback].forEach(function(control){control.addEventListener('change',stopEarAudio)});
  earAnswers.addEventListener('click',function(event){
    var button=event.target.closest('[data-ear-interval]');
    if(!button)return;
    if(run)answerEar(button);
    else{
      stopEarAudio();
      prepareGameAudio();
      playEarPair(earRootMidi(),+button.dataset.earInterval,0,false,true);
    }
  });
  window.openEarTrainer=function(){
    if(run&&run.game!=='ear')finish('Run ended.',true);
    if(gameInput.value!=='ear'){
      gameInput.value='ear';
      updateSettings();
    }
  };
  gameInput.addEventListener('change',updateSettings);
  levelInput.addEventListener('change',updateReadyView);
  stringPicker.addEventListener('change',function(){updateStringControls(Boolean(run),false)});
  clearRecordsButton.addEventListener('click',clearSelectedRecords);
  startButton.addEventListener('click',begin);
  stopButton.addEventListener('click',function(){finish('Run ended.')});
  answerPanel.addEventListener('click',function(event){
    var answer=event.target.closest('[data-note-answer]');
    if(answer)answerName(+answer.dataset.noteAnswer);
  });
  board.addEventListener('click',function(event){
    var button=event.target.closest('[data-fret-position]');
    if(button&&run&&run.game==='finder'){
      var index=+button.dataset.fretPosition;
      moveFocus(index);
      answerFinder(index);
    }
  });
  board.addEventListener('keydown',function(event){
    var button=event.target.closest('[data-fret-position]');
    if(!button||!run||run.game!=='finder')return;
    var index=+button.dataset.fretPosition,column=index%fretCount;
    var next={ArrowLeft:column>0?index-1:index,ArrowRight:column<fretCount-1?index+1:index,
      ArrowUp:Math.max(index-fretCount,column),ArrowDown:Math.min(index+fretCount,buttons.length-fretCount+column)}[event.key];
    if(next===undefined)return;
    event.preventDefault();
    moveFocus(next);
  });
  window.stopSkillGames=function(){
    celebration.close();
    gameOver.close();
    stopEarAudio();
    finish('Run ended.',true);
  };
  updateSettings();
})();
