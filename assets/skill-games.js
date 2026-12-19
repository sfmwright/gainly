(function(){
  'use strict';
  var page=document.getElementById('skillgames');
  if(!page)return;
  function find(selector){return page.querySelector(selector)}
  var selectedGame='name',levelInput=find('#skillLevel'),startButton=find('#skillStart'),stopButton=find('#skillStop');
  var status=find('#skillStatus'),prompt=find('#skillPrompt'),timer=find('#skillTime'),score=find('#skillScore');
  var answerPanel=find('#skillAnswers'),board=find('#skillBoard'),records=find('#skillRecords'),celebration=find('#skillCelebration');
  var gameOver=find('#skillGameOver'),gameOverResult=find('#skillGameOverResult');
  var highScores=find('#skillHighScores'),showScores=find('#skillShowScores');
  var clearRecordsButton=find('#skillClearRecords');
  var strikeIcons=find('#skillStrikeIcons'),strikeStatus=find('#skillStrikeStatus');
  var stringPicker=find('#skillStrings'),stringMultiplier=find('#skillStringMultiplier');
  var earPanel=find('#skillEar'),earRoot=find('#skillEarRoot'),earOctave=find('#skillEarOctave'),earPlayback=find('#skillEarPlayback');
  var earAnswers=find('#skillEarAnswers'),earPreview=find('#skillEarPreview'),earReplay=find('#skillEarReplay');
  var earTones=[],earPreviewTimer=null,earHighlights=[],earHighlightFrame=null,earHighlightedButton=null;
  var intervals=['Unison','Minor 2nd','Major 2nd','Minor 3rd','Major 3rd','Perfect 4th','Tritone','Perfect 5th','Minor 6th','Major 6th','Minor 7th','Major 7th'];
  var beginnerIntervals=[0,4,7];
  var noviceIntervals=beginnerIntervals.concat(3,5,2);
  var allIntervals=intervals.map(function(_,index){return index});
  var earIntervals={
    beginner:beginnerIntervals,
    novice:noviceIntervals,
    intermediate:noviceIntervals.concat(1,9,10),
    advanced:allIntervals,
    god:allIntervals
  };
  var notes=['C','C♯ / D♭','D','D♯ / E♭','E','F','F♯ / G♭','G','G♯ / A♭','A','A♯ / B♭','B'];
  var tuning=[4,11,7,2,9,4],strings=['High E','B','G','D','A','Low E'];
  var earPoints=[10,7,5],finderPoints=10,completionPoints=25;
  var levels={
    beginner:{name:'Beginner',strikes:5,seconds:20,goal:2,finderSeconds:20,replays:2,celebration:'✦'},
    novice:{name:'Novice',strikes:4,seconds:15,goal:4,finderSeconds:20,replays:2,celebration:'✧'},
    intermediate:{name:'Intermediate',strikes:3,seconds:10,goal:6,finderSeconds:20,replays:2,celebration:'★'},
    advanced:{name:'Advanced',strikes:2,seconds:7,goal:10,finderSeconds:25,replays:1,celebration:'⚡'},
    god:{name:'God mode',strikes:1,seconds:5,goal:'all',replays:0,celebration:'♛'}
  };
  var modes={
    name:{title:'Name That Note'},
    finder:{title:'Fretboard Finder'},
    ear:{title:'Ear Trainer'},
    repair:{title:'Chord Repair Shop'}
  };
  var levelKeys=Object.keys(levels);
  var readyBanner=find('#skillReady');
  function stringMultiplierFor(count){return (count+4)/5}
  var strike=find('#skillStrike'),strikeTimer,buzzer=[],strikeDuration=720;
  var gameButtons=Object.keys(modes).map(function(game){
    var button=document.createElement('button');
    button.type='button';
    button.className='skill-stage';
    button.dataset.game=game;
    button.setAttribute('aria-label',modes[game].title);
    var banner=document.createElement('span');
    banner.className='skill-marquee';
    var emblem=find('#skillStage .skill-emblem:last-child').cloneNode(true);
    emblem.querySelector('use').setAttribute('href','#skill-icon-'+game);
    banner.append(emblem,gameLogo(game),emblem.cloneNode(true));
    button.append(banner);
    button.addEventListener('click',function(){
      if(run||selectedGame===game)return;
      selectedGame=game;
      updateSettings();
    });
    find('#skillGames').append(button);
    return button;
  });
  var gameStrip=find('#skillGames'),previousGame=find('#skillPrevious'),nextGame=find('#skillNext');
  function revealGame(){
    var current=gameStrip.querySelector('[aria-pressed=true]');
    if(!current||!gameStrip.clientWidth)return;
    gameStrip.scrollLeft=current.offsetLeft-(gameStrip.clientWidth-current.offsetWidth)/2;
  }
  function stepGame(delta,focus){
    if(run)return;
    var current=gameButtons.findIndex(button=>button.dataset.game===selectedGame);
    var button=gameButtons[(current+delta+gameButtons.length)%gameButtons.length];
    button.click();
    if(focus)button.focus({preventScroll:true});
  }
  previousGame.onclick=function(){stepGame(-1,false)};
  nextGame.onclick=function(){stepGame(1,false)};
  gameStrip.addEventListener('keydown',function(event){
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();
    stepGame(event.key==='ArrowLeft'?-1:1,true);
  });
  if(window.ResizeObserver)new ResizeObserver(revealGame).observe(gameStrip);
  var bests=GainlyStorage.bests.load(),run=null;
  var positions=[],buttons=[],fretCount=25,marked=[],selectedCell=0;
  var inlayFrets=new Set([3,5,7,9,12,15,17,19,21,24]);
  var gameAudio;
  find('.skill-string-options').innerHTML=strings.map(function(string,index){
    return '<label><input type="checkbox" value="'+index+'" checked> '+string+'</label>';
  }).join('');
  var stringInputs=Array.from(stringPicker.querySelectorAll('input'));
  earRoot.replaceChildren(new Option('Random','random'),...notes.map(function(note,index){return new Option(note,index)}));
  var modeInput=find('#skillMode'),unlimited=find('#skillUnlimited'),hint=find('#skillHint');
  var finderNote=find('#skillTargetNote'),settings=GainlyStorage.skillSettings.load();
  finderNote.replaceChildren(new Option('Random','random'),...notes.map((note,index)=>new Option(note,index)));
  modeInput.value=settings.mode==='challenge'?'challenge':'practice';
  unlimited.checked=settings.unlimited!==false;
  function practice(){return modeInput.value==='practice'}
  function untimed(){return practice()&&unlimited.checked}
  function restore(input,value,fallback){
    input.value=value;
    if(input.selectedIndex<0)input.value=fallback;
  }
  function configureMode(){
    var custom=practice();
    stringInputs.forEach(function(input){
      input.checked=!custom||!Array.isArray(settings.strings)||settings.strings.includes(+input.value);
    });
    restore(finderNote,custom?settings.note:'random','random');
    repairAuto.checked=!custom||settings.auto!==false;
    if(custom){
      restore(earRoot,settings.root,'0');
      restore(earOctave,settings.octave,'4');
      restore(earPlayback,settings.playback,'both');
    }
  }
  function rememberSettings(){
    if(!practice())return;
    Object.assign(settings,{strings:[...activeStrings()],note:finderNote.value,auto:repairAuto.checked,
      root:earRoot.value,octave:earOctave.value,playback:earPlayback.value,unlimited:unlimited.checked});
    GainlyStorage.skillSettings.save(settings);
  }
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
    if(run.practice||run.score<=best(run.game,run.level))return;
    bests[run.game+'-'+run.level]=run.score;
    writeBests();
    updateRecords();
  }
  function writeBests(){
    GainlyStorage.bests.save(bests);
  }
  function clearSelectedRecords(){
    var game=selectedGame;
    if(practice()||run||!window.confirm('Clear all high scores for '+modes[game].title+'?'))return;
    levelKeys.forEach(function(level){delete bests[game+'-'+level]});
    writeBests();
    updateRecords();
    status.textContent='High scores cleared for '+modes[game].title+'.';
  }
  function updateRecords(){
    var game=selectedGame;
    records.innerHTML=levelKeys.map(function(level){
      return '<div><dt>'+levels[level].name+'</dt><dd>'+best(game,level)+'</dd></div>';
    }).join('');
    clearRecordsButton.disabled=Boolean(run)||!levelKeys.some(function(level){return best(game,level)>0});
  }
  function gameLogo(game){
    var words=modes[game].title.split(' ');
    var accent=document.createElement('b');
    accent.textContent=words.pop();
    var logo=document.createElement('span');
    logo.className='skill-logo';
    logo.append(words.join(' ')+' ',accent);
    return logo;
  }
  function updateSettings(){
    var game=selectedGame,previous=levelInput.value;
    var stage=find('#skillStage');
    if(stage.dataset.game!==game){
      stage.dataset.game=game;
      find('#skillScoresGame').textContent=modes[game].title;
      showScores.setAttribute('aria-label',modes[game].title+' – view High Scores');
      find('#skillIcon').setAttribute('href','#skill-icon-'+game);
      find('#skillTitle').replaceChildren(gameLogo(game));
      gameButtons.forEach(function(button){
        button.setAttribute('aria-pressed',String(button.dataset.game===game));
      });
    }
    revealGame();
    levelInput.replaceChildren(...levelKeys.map(function(key){
      return new Option(levels[key].name,key);
    }));
    if(!previous)previous=settings.level;
    if(levelKeys.includes(previous))levelInput.value=previous;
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
    stringPicker.disabled=active||!practice();
    startButton.disabled=active||(!finder&&count===0);
    stringMultiplier.textContent=count?'Score multiplier: ×'+stringMultiplierFor(count).toFixed(1):'Select at least one string to start.';
  }
  function setControls(active){
    var finder=selectedGame==='finder',ear=selectedGame==='ear';
    var repair=selectedGame==='repair';
    previousGame.disabled=nextGame.disabled=active;
    gameButtons.forEach(function(button){button.disabled=active});
    levelInput.disabled=modeInput.disabled=unlimited.disabled=active;
    find('#skillRetryOption').hidden=!practice();
    find('#skillTargetOption').hidden=!practice();
    finderNote.disabled=active;
    hint.hidden=!active||!practice();
    hint.disabled=false;
    clearRecordsButton.hidden=practice();
    find('#skillScoreLabel').textContent=practice()?'Practice score':'Challenge score';
    find('.skill-strikes').hidden=untimed();
    showScores.disabled=active;
    updateStringControls(active,finder||ear||repair);
    stopButton.disabled=!active;
    clearRecordsButton.disabled=active||!levelKeys.some(function(level){return best(selectedGame,level)>0});
    answerPanel.hidden=finder||ear||repair;
    board.hidden=ear||repair;
    find('#repairSettings').hidden=!repair;
    repairAuto.disabled=active||!practice();
    repairPanel.hidden=!repair||!active;
    earPanel.hidden=!ear;
    find('#skillEarSettings').hidden=!ear;
    find('#skillFinderSettings').hidden=!finder;
    find('#skillTimerPanel').hidden=ear||repair||untimed();
    setEarControls(active);
    answerButtons.forEach(function(button){button.disabled=!active});
    buttons.forEach(function(button,index){
      button.disabled=!active||!finder;
      button.tabIndex=active&&finder&&index===selectedCell?0:-1;
    });
  }
  function resetTimer(){
    var level=levels[levelInput.value];
    var seconds=selectedGame==='finder'?level.finderSeconds:level.seconds;
    timer.textContent=seconds?seconds+' s':'24–28 s';
  }
  function updateReadyView(){
    var finder=selectedGame==='finder',level=levels[levelInput.value];
    clearMarks();
    stopEarAudio();
    clearStrike();
    celebration.close();
    gameOver.close();
    score.textContent='0';
    resetTimer();
    updateStrikes(0);
    updateRules(level);
    find('#skillFinderTarget').hidden=!finder;
    if(finder)showFinderGoal();
    prompt.textContent='';
    if(selectedGame==='ear')renderEarAnswers();
    status.textContent='';
    setControls(false);
    updateRecords();
  }
  function updateRules(level){
    var strikes=level.strikes===1?'One strike ends the game.':level.strikes+' strikes end the game.';
    if(untimed())strikes='Try again on the same question until you get it right.';
    var timed=' A wrong answer or timeout costs one strike. '+strikes;
    var rules,scoring;
    if(selectedGame==='repair'){
      rules=repairDescriptions[levelInput.value]+' Use at most four consecutive frets. '+(untimed()?'':'Each incorrect check costs one strike. ')+strikes;
      scoring='Earn 10 points for a repair and 5 extra for the fewest moves. Changing one string counts as one move.';
    }else if(selectedGame==='name'){
      rules=untimed()?'Name the marked note. '+strikes:'Name the marked note in '+level.seconds+' seconds. One guess per note.'+timed;
      scoring=untimed()?'Earn 10 points per note, then apply the string multiplier.':'Earn 10 points plus up to 5 for speed, then apply the string multiplier.';
    }else if(selectedGame==='finder'){
      var target=level.goal==='all'?'every position':level.goal+' different positions';
      var time=level.finderSeconds?level.finderSeconds+' seconds':'2 seconds per position';
      rules='Find '+target+' for the requested note'+(untimed()?'':' in '+time)+'. Repeated taps are ignored.'+(untimed()?' '+strikes:timed);
      scoring='Earn '+finderPoints+' points per match. Finish the round for '+completionPoints+' extra points'+(untimed()?'.':' plus 1 per whole second left.');
      find('#skillFinderGoal').textContent=level.goal==='all'?'All positions per round':level.goal+' positions per round';
    }else{
      rules='Identify the interval from '+earIntervals[levelInput.value].length+' choices. No time limit. '+
        (practice()||level.replays?'':'Random root and octave. ')+strikes;
      scoring='Earn '+earPoints[0]+' points for a correct answer. '+
        (untimed()?'Unlimited replays.':level.replays===0?'No replays.':level.replays===1?'One replay reduces this to 7.':'One replay reduces this to 7, two to 5.');
    }
    find('#skillRules').textContent=rules;
    find('#skillScoring').textContent=scoring+(practice()?' Practice scores are for this session only.':' Challenge scores count towards your high score.');
  }
  function failureLimit(){return levels[levelInput.value].strikes}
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
    var game=selectedGame,level=levelInput.value;
    var enabled=activeStrings();
    if(game==='name'&&!enabled.size)return;
    run={game:game,practice:practice(),unlimited:untimed(),level:level,score:0,startingBest:best(game,level),target:-1,found:new Set(),failures:0,roundPause:null};
    if(game==='name'){
      run.multiplier=stringMultiplierFor(enabled.size);
      run.eligiblePositions=positions.filter(function(position){return enabled.has(position.row)});
    }
    selectedCell=0;
    score.textContent='0';
    status.textContent='';
    updateStrikes(0);
    if(game==='ear')run.replaysLeft=levels[level].replays;
    setControls(true);
    if(game==='repair'){
      nextRepair();
      find('.skill-controls').scrollIntoView({block:'start',behavior:'instant'});
      return;
    }
    if(game==='ear'){
      nextEarQuestion();
      return;
    }
    prepareGameAudio();
    clearMarks();
    prompt.textContent='';
    if(game==='finder'){
      run.goal=levels[level].goal;
      showFinderGoal();
    }
    timer.textContent='—';
    var remaining=run.unlimited?0:3;
    function countIn(){
      readyBanner.hidden=remaining===0;
      if(remaining){
        readyBanner.textContent='Get ready · '+remaining;
        if(gameAudio)practiceClick(gameAudio,remaining===3,false);
        remaining--;
        run.roundPause=setTimeout(countIn,1000);
        return;
      }
      run.roundPause=null;
      nextRound();
      if(game==='finder')moveFocus(0);
      else answerButtons[0].focus({preventScroll:true});
      if(!run.unlimited)run.clock=setInterval(tick,100);
    }
    countIn();
    find('.skill-controls').scrollIntoView({block:'start',behavior:'instant'});
  }
  function nextRound(countdownDelay){
    clearMarks();
    run.found.clear();
    var finder=run.game==='finder',level=levels[run.level];
    if(finder){
      run.target=finderNote.value==='random'?chooseDifferent(notes.length,run.target):+finderNote.value;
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
    if(run.unlimited)return;
    var seconds=finder?(level.finderSeconds||run.goal*2):level.seconds;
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
  function playTone(frequency,delay,duration,peak,wave,sustain){
    if(!gameAudio)return;
    var start=gameAudio.currentTime+delay;
    var tone=gameAudio.createOscillator();
    var volume=gameAudio.createGain();
    if(wave)tone.type=wave;
    tone.frequency.setValueAtTime(frequency,start);
    volume.gain.setValueAtTime(0.0001,start);
    volume.gain.exponentialRampToValueAtTime(peak,start+0.004);
    if(sustain||wave)volume.gain.setValueAtTime(peak,start+duration-0.08);
    volume.gain.exponentialRampToValueAtTime(0.0001,start+duration);
    tone.connect(volume);
    volume.connect(gameAudio.destination);
    tone.start(start);
    tone.stop(start+duration);
    return tone;
  }
  function clearStrike(){
    clearTimeout(strikeTimer);
    strike.hidden=true;
    buzzer.forEach(function(tone){tone.stop()});
    buzzer=[];
  }
  function showStrike(){
    clearStrike();
    strike.hidden=false;
    strike.getAnimations().forEach(function(animation){animation.currentTime=0});
    strikeTimer=setTimeout(clearStrike,strikeDuration);
    [98,104].forEach(function(frequency){
      var tone=playTone(frequency,0,0.56,0.055,'sawtooth');
      if(tone)buzzer.push(tone);
    });
  }
  function finalStrike(message){
    run.roundPause=setTimeout(function(){finish(message,false,'wrong')},strikeDuration);
  }
  function playAnswerCue(correct){
    if(correct){
      playTone(1046.50,0,0.13,0.12);
      playTone(1567.98,0.13,0.25,0.12);
    }else{
      showStrike();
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
    var locked=!practice();
    if(locked){
      earRoot.value=['beginner','novice'].includes(levelInput.value)?'0':'random';
      earOctave.value=levelInput.value==='god'?'random':'4';
      earPlayback.value='both';
    }
    var random=earRoot.value==='random';
    if(random)earPlayback.value='both';
    earPlayback.querySelector('[value="target"]').disabled=random;
    earRoot.disabled=earOctave.disabled=active||locked;
    earPlayback.disabled=active||locked||random;
    earPreview.disabled=active;
    var earRun=active&&run.game==='ear';
    earReplay.disabled=!earRun||run.answered||!run.replaysLeft;
    earReplay.textContent=earRun&&!run.unlimited?'Replay tones ('+run.replaysLeft+' left)':'Replay tones';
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
  var previewDuration=0.5,pairGap=0.09;
  function playEarPair(root,semitones,delay,targetOnly,preview){
    var duration=preview?previewDuration:0.54;
    function schedule(interval,offset){
      var tone=playTone(440*Math.pow(2,(root+interval-69)/12),delay+offset,duration,0.17,'sine',preview);
      if(!tone)return;
      earTones.push(tone);
      if(preview){
        var start=gameAudio.currentTime+delay+offset;
        earHighlights.push({
          start:start,end:start+duration,
          button:earAnswers.querySelector('[data-ear-interval="'+interval+'"]')
        });
        if(earHighlightFrame===null)earHighlightFrame=requestAnimationFrame(updateEarHighlight);
      }
    }
    if(!targetOnly)schedule(0,0);
    schedule(semitones,targetOnly?0:duration+pairGap);
  }
  function previewEarIntervals(){
    if(run)return;
    if(earPreviewTimer!==null){
      stopEarAudio();
      return;
    }
    stopEarAudio();
    prepareGameAudio();
    if(!gameAudio)return;
    var root=earRootMidi(),choices=earIntervals[levelInput.value].slice().sort(function(a,b){return a-b});
    var spacing=2*previewDuration+pairGap+0.21;
    choices.forEach(function(interval,index){playEarPair(root,interval,0.04+index*spacing,false,true)});
    earPreview.textContent='Stop preview';
    earAnswers.scrollIntoView({block:'nearest'});
    earPreviewTimer=setTimeout(stopEarAudio,choices.length*spacing*1000);
  }
  function playEarQuestion(){
    stopEarAudio();
    prepareGameAudio();
    playEarPair(run.earRoot,run.target,0.04,earPlayback.value==='target');
  }
  function nextEarQuestion(){
    var choices=earIntervals[run.level];
    run.target=choices[Math.floor(Math.random()*choices.length)];
    run.earRoot=earRootMidi();
    run.answered=false;
    run.replaysLeft=run.unlimited?Infinity:levels[run.level].replays;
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
    var correct=+button.dataset.earInterval===run.target;
    stopEarAudio();
    if(!correct&&run.unlimited){
      button.classList.add('wrong');
      status.textContent='Try a '+(+button.dataset.earInterval<run.target?'wider':'narrower')+' interval. Replay the tones to compare.';
      return;
    }
    run.answered=true;
    playAnswerCue(correct);
    earAnswers.querySelector('[data-ear-interval="'+run.target+'"]').classList.add('correct');
    var earned=run.unlimited?earPoints[0]:earPoints[levels[run.level].replays-run.replaysLeft];
    if(correct)addScore(earned);
    else{
      button.classList.add('wrong');
      run.failures++;
      updateStrikes(run.failures);
    }
    var feedback=correct?'Correct. +'+earned+' points.':'The interval was '+intervals[run.target]+'.';
    if(run.failures>=failureLimit())finalStrike(feedback);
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
    var goal=run?run.goal:levels[levelInput.value].goal;
    var count=run?run.found.size:0;
    find('#skillFinderNote').textContent=run&&run.target>=0?notes[run.target]:'—';
    find('#skillFinderCount').textContent=goal==='all'?'All positions':count+' of '+goal+' found';
    var progress=find('#skillFinderProgress');
    progress.replaceChildren();
    if(goal==='all')return;
    for(var i=0;i<goal;i++){
      var marker=document.createElement('i');
      if(i<count)marker.textContent='✓';
      progress.append(marker);
    }
  }
  function advanceAfter(delay){
    run.roundPause=setTimeout(function(){
      run.roundPause=null;
      nextRound();
    },delay);
  }
  function timedStrike(message,advance){
    if(run.unlimited){
      status.textContent=message;
      return;
    }
    showStrike();
    updateStrikes(++run.failures);
    status.textContent=message;
    if(run.failures>=failureLimit())finalStrike(message);
    else if(advance)advanceAfter(strikeDuration);
  }
  function answerName(pitch){
    if(!ready('name'))return;
    var target=positions[run.target];
    if(pitch!==target.pitch){
      if(run.unlimited){
        var gap=Math.abs(pitch-target.pitch);
        var distance=Math.min(gap,12-gap);
        status.textContent=notes[pitch]+' is '+distance+' half step'+(distance===1?'':'s')+' away. Try again.';
        return;
      }
      timedStrike('Incorrect. The note was '+notes[target.pitch]+'.',true);
      return;
    }
    var fraction=run.unlimited?0:Math.max(0,run.deadline-performance.now())/(levels[run.level].seconds*1000);
    var earned=Math.round((10+Math.round(5*fraction))*run.multiplier);
    playAnswerCue(true);
    addScore(earned);
    status.textContent='Correct. +'+earned+' points.';
    nextRound(0.39);
  }
  function answerFinder(index){
    if(!ready('finder')||marked.includes(buttons[index]))return;
    var position=positions[index];
    if(position.pitch!==run.target){
      mark(index,'skill-wrong','×','incorrect');
      timedStrike('That was '+notes[position.pitch]+'. You were looking for '+notes[run.target]+'.',false);
      return;
    }
    playAnswerCue(true);
    run.found.add(index);
    mark(index,'skill-found','✓','found');
    showFinderGoal();
    var complete=run.found.size===run.goal;
    var bonus=complete?completionPoints+(run.unlimited?0:Math.max(0,Math.floor((run.deadline-performance.now())/1000))):0;
    addScore(finderPoints+bonus);
    status.textContent='Match! +'+finderPoints+' points.'+(complete?' Round complete. +'+bonus+' bonus points.':'');
    if(complete)advanceAfter(450);
  }
  function addScore(points){
    run.score+=points;
    score.textContent=run.score;
    saveBest();
  }
  function ready(game){
    if(!run||run.game!==game||run.roundPause!==null)return false;
    if(!run.unlimited)tick();
    return Boolean(run&&run.roundPause===null);
  }
  function tick(){
    if(!run||run.roundPause!==null)return;
    var remaining=Math.ceil((run.deadline-performance.now())/1000);
    showCountdown(Math.max(0,remaining));
    if(remaining<=0){
      var detail=run.game==='name'?' The note was '+notes[positions[run.target].pitch]+'.':'';
      timedStrike('Time’s up.'+detail,true);
    }
  }
  function finish(message,leaving,failure){
    if(!run)return;
    clearStrike();
    highScores.close();
    if(!readyBanner.hidden){
      readyBanner.hidden=true;
      resetTimer();
    }
    var completed=run;
    clearInterval(completed.clock);
    clearTimeout(completed.roundPause);
    if(completed.game==='repair'){
      hideRepairSuccess();
      stopRepairSounds();
      prompt.textContent='';
    }
    if(completed.game==='ear'){
      stopEarAudio();
      earAnswers.querySelectorAll('button').forEach(function(button){button.disabled=false});
    }
    run=null;
    setControls(false);
    status.textContent=message+' Score: '+completed.score+'.';
    if(!leaving){
      startButton.focus({preventScroll:true});
      if(!completed.practice&&completed.score>completed.startingBest){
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
  var repairPanel=find('#repairPanel'),repairBoard=find('#repairBoard');
  var repairCheck=find('#repairCheck'),repairReset=find('#repairReset');
  var repairAuto=find('#repairAutoPlay'),repairSounds=[];
  var repairDescriptions={
    beginner:'Repair a major or minor chord. The faulty string is marked in amber. Match the target notes.',
    novice:'Repair a major or minor chord. Use the target notes and fret numbers to find the wrong string without note labels on the fretboard.',
    intermediate:'Repair a seventh chord. Use the fret numbers to identify the missing chord tone.',
    advanced:'Repair a chord with an added or altered tone. Work out the notes from its name.',
    god:'Transform the original seventh chord into the target chord. Two moves are enough.'
  };

  function stopRepairSounds(){
    repairSounds.forEach(function(tone){tone.stop()});
    repairSounds=[];
  }
  function soundRepair(frets,delay){
    frets.forEach(function(fret,i){
      var midi=ChordRepair.tuning[run.puzzle.top+i]+fret;
      var tone=playTone(440*Math.pow(2,(midi-69)/12),delay+(frets.length-i-1)*0.045,1.35,0.14);
      if(tone)repairSounds.push(tone);
    });
  }
  function playRepair(original,compare){
    stopRepairSounds();
    prepareGameAudio();
    if(original||compare)soundRepair(run.puzzle.original,0);
    if(!original)soundRepair(run.frets,compare?1.45:0);
  }
  var repairSuccess=find('#repairSuccess'),repairSuccessTimer;
  function hideRepairSuccess(){
    clearTimeout(repairSuccessTimer);
    repairSuccess.hidden=true;
  }
  function nextRepair(){
    hideRepairSuccess();
    stopRepairSounds();
    var level=run.level;
    run.puzzle=ChordRepair.puzzle(level,run.puzzle?.target.name);
    var puzzle=run.puzzle;
    run.frets=puzzle.original.slice();
    run.moves=0;
    run.solved=false;
    hint.disabled=false;
    run.checked=false;
    status.textContent='';
    find('#repairTarget').textContent=puzzle.target.name;
    var guide=level==='beginner'||level==='novice';
    find('#repairGuideLabel').textContent=guide?'Target notes':puzzle.source?'Original chord':'Goal';
    find('#repairGuide').textContent=guide?puzzle.target.tones.map(n=>puzzle.target.labels[n]).join(' · '):puzzle.source||'Move one note';
    prompt.textContent='Choose a fret on a sounding string to move its note.';
    repairPanel.hidden=false;
    drawRepair();
    if(repairAuto.checked)playRepair(true,false);
  }
  function drawRepair(focusRow){
    var puzzle=run.puzzle;
    var labelled=run.level==='beginner'||(run.solved&&run.level!=='novice');
    var frets=Array.from({length:5},(_,i)=>puzzle.first+i);
    var html='<table aria-label="Chord repair fretboard"><thead><tr><th>String</th>'+
      frets.map(f=>'<th scope="col">'+f+'</th>').join('')+'</tr></thead><tbody>';
    strings.forEach(function(name,row){
      var i=row-puzzle.top,active=run.frets[i]!==undefined;
      var hint=!run.solved&&run.level==='beginner'&&i===puzzle.fault;
      html+='<tr class="'+(!active?'repair-muted':hint?'repair-hint':'')+'"><th scope="row">'+name+'</th>';
      frets.forEach(function(fret){
        var selected=run.frets[i]===fret;
        var pc=ChordRepair.pitch(row,fret);
        var pitch=puzzle.target.labels[pc]||ChordRepair.names[pc];
        var text=selected?(labelled?pitch:'●'):'';
        var label=name+' string, fret '+fret+(labelled?', '+pitch:'')+(hint?', string to repair':'');
        html+='<td>';
        if(active){
          html+='<button type="button" data-row="'+row+'" data-fret="'+fret+'" aria-label="'+label+
            '" aria-pressed="'+selected+'"'+(run.solved?' disabled':'')+'><span>'+text+'</span></button>';
        }
        html+='</td>';
      });
      html+='</tr>';
    });
    repairBoard.innerHTML=html+'</tbody></table>';
    find('#repairMoves').textContent=run.moves+' / '+puzzle.minimum+' ideal';
    repairCheck.textContent=run.solved?'Next chord →':'Check chord';
    repairCheck.disabled=!run.solved&&(!run.moves||run.checked);
    repairReset.disabled=run.solved||!run.moves;
    if(focusRow!==undefined)repairBoard.querySelector('[data-row="'+focusRow+'"][aria-pressed=true]').focus({preventScroll:true});
  }
  repairBoard.addEventListener('click',function(event){
    var button=event.target.closest('button[data-fret]');
    if(!button||!run||run.solved||run.roundPause!==null)return;
    var row=+button.dataset.row,i=row-run.puzzle.top,fret=+button.dataset.fret;
    if(run.frets[i]===fret)return;
    run.frets[i]=fret;
    run.moves++;
    run.checked=false;
    status.textContent='';
    drawRepair(row);
  });
  find('#repairBefore').onclick=function(){playRepair(true,false)};
  find('#repairAfter').onclick=function(){playRepair(false,false)};
  repairReset.onclick=function(){
    run.frets=run.puzzle.original.slice();
    run.checked=true;
    status.textContent='Original shape restored. Your move count is unchanged.';
    drawRepair();
  };
  repairCheck.onclick=function(){
    if(!run||run.roundPause!==null)return;
    if(run.solved){nextRepair();return}
    if(!ChordRepair.solved(run.puzzle,run.frets)){
      run.checked=true;
      stopRepairSounds();
      timedStrike('Try another shape. Include every chord tone within four consecutive frets.',false);
      drawRepair();
      return;
    }
    run.solved=true;
    hint.disabled=true;
    clearStrike();
    repairSuccess.hidden=false;
    repairSuccessTimer=setTimeout(repairAuto.checked?nextRepair:hideRepairSuccess,1100);
    var perfect=run.moves===run.puzzle.minimum,points=perfect?15:10;
    addScore(points);
    drawRepair();
    prompt.textContent=perfect?'Perfect repair! +15 points.':'Chord repaired! +10 points.';
    if(repairAuto.checked){
      stopRepairSounds();
      status.textContent='Next chord coming up…';
    }else{
      status.textContent='Listen to the original chord, then your repair.';
      playRepair(false,true);
    }
  };

  earPreview.addEventListener('click',previewEarIntervals);
  earReplay.addEventListener('click',function(){
    if(!run||run.game!=='ear'||run.answered||!run.replaysLeft)return;
    run.replaysLeft--;
    setEarControls(true);
    playEarQuestion();
  });
  earRoot.addEventListener('change',function(){setEarControls(Boolean(run))});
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
    if(run&&run.game!=='ear')finish('Game ended.',true);
    if(selectedGame!=='ear'){
      selectedGame='ear';
      updateSettings();
    }
  };
  levelInput.addEventListener('change',function(){
    settings.level=levelInput.value;
    GainlyStorage.skillSettings.save(settings);
    updateReadyView();
  });
  stringPicker.addEventListener('change',function(){updateStringControls(Boolean(run),false)});
  showScores.addEventListener('click',function(){if(!run)highScores.showModal()});
  clearRecordsButton.addEventListener('click',clearSelectedRecords);
  startButton.addEventListener('click',begin);
  stopButton.addEventListener('click',function(){finish('Game ended.')});
  answerPanel.addEventListener('click',function(event){
    var answer=event.target.closest('[data-note-answer]');
    if(answer)answerName(+answer.dataset.noteAnswer);
  });
  board.addEventListener('click',function(event){
    var button=event.target.closest('[data-fret-position]');
    if(button&&run&&run.game==='finder'&&run.roundPause===null){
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
    highScores.close();
    celebration.close();
    gameOver.close();
    stopEarAudio();
    finish('Game ended.',true);
  };
  hint.onclick=function(){
    if(!run||!run.practice||run.roundPause!==null||run.solved)return;
    if(run.game==='name'){
      var position=positions[run.target],steps=position.index%fretCount%12;
      status.textContent=steps?'Start at '+notes[tuning[position.row]]+' and count up '+steps+' half steps.':'This is the same note as the open string.';
    }else if(run.game==='finder'){
      var match=positions.find(p=>p.pitch===run.target&&!run.found.has(p.index));
      var fret=match.index%fretCount;
      status.textContent='Try the '+strings[match.row]+' string between frets '+Math.max(0,fret-2)+' and '+Math.min(24,fret+2)+'.';
      reveal(match.index);
    }else if(run.game==='ear'){
      status.textContent=run.target?'The second note is '+run.target+' half step'+(run.target===1?'':'s')+' above the root.':'Both notes have the same pitch.';
    }else{
      var puzzle=run.puzzle;
      var moves=shape=>shape.filter((fret,i)=>fret!==run.frets[i]).length;
      var closest=puzzle.target.shapes.reduce((a,b)=>moves(a)<=moves(b)?a:b);
      var row=closest.findIndex((fret,i)=>fret!==run.frets[i]);
      status.textContent=row<0?'The shape looks right. Check your chord.':
        'Try moving the '+strings[puzzle.top+row]+' string to a '+(closest[row]>run.frets[row]?'higher':'lower')+' fret.';
    }
  };
  modeInput.addEventListener('change',function(){
    settings.mode=modeInput.value;
    GainlyStorage.skillSettings.save(settings);
    configureMode();
    updateReadyView();
  });
  [unlimited,stringPicker,finderNote,earRoot,earOctave,earPlayback,repairAuto].forEach(function(control){
    control.addEventListener('change',rememberSettings);
  });
  unlimited.addEventListener('change',updateReadyView);
  configureMode();
  updateSettings();
})();
