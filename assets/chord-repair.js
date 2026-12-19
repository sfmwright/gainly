// Movable voicings on adjacent strings, shown in a five-fret window.
const ChordRepair = (function(){
  'use strict';
  const tuning = [64,59,55,50,45,40];
  const names = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
  const triads = [['Major'],['Minor']];
  const sevenths = [['Dominant 7'],['Major 7'],['Minor 7']];
  const extensions = [['Major',14],['Minor',14],['Major',18],['Half diminished 7'],['Diminished 7']];
  const pick = list => list[Math.floor(Math.random()*list.length)];
  const pitch = (row,fret) => (tuning[row]+fret)%12;
  const distance = (a,b) => a.reduce((count,fret,i) => count + Number(fret!==b[i]),0);
  const fits = frets => Math.max(...frets)-Math.min(...frets)<=3;

  // Each tone occurs once. Search only the frets available to the player.
  function voicings(tones,top,first){
    const results = [];
    function visit(frets,remaining){
      if(!remaining.length){
        results.push(frets);
        return;
      }
      const row=top+frets.length;
      for(let fret=first;fret<first+5;fret++){
        const note=pitch(row,fret);
        if(remaining.includes(note) && fits([...frets,fret])){
          visit([...frets,fret],remaining.filter(n=>n!==note));
        }
      }
    }
    visit([],tones);
    return results;
  }

  // Spell the requested degrees, e.g. the minor third of B♭ is D♭.
  function spell(root,chord){
    const letters='CDEFGAB',natural=[0,2,4,5,7,9,11];
    const labels={};
    chord.unique.forEach(([,degree],i)=>{
      const step=degree==='R'?1:Number(degree.match(/\d+/)[0]);
      const letter=(letters.indexOf(root[0])+step-1)%7;
      const pc=chord.pitchSet[i];
      const delta=(pc-natural[letter]+18)%12-6;
      labels[pc]=letters[letter]+(delta<0?'♭':'♯').repeat(Math.abs(delta));
    });
    return labels;
  }

  function candidates(types,top,first){
    const choices=[];
    for(const [quality,extra] of types){
      names.forEach((name,root)=>{
        const chord=GainlyTheory.buildChord(root,quality,extra?[extra]:[]);
        const shapes=voicings(chord.pitchSet,top,first);
        if(!shapes.length)return;
        const suffix=extra===14?' add9':extra===18?' add♯11':'';
        const roots={1:['C♯','D♭'],3:['E♭','D♯'],6:['F♯','G♭'],8:['A♭','G♯'],10:['B♭','A♯']};
        const spellings=(roots[root]||[name]).map(label=>({label,labels:spell(label,chord)}));
        const complexity=entry=>Object.values(entry.labels).join('').length;
        const best=spellings.sort((a,b)=>complexity(a)-complexity(b))[0];
        choices.push({name:best.label+' '+quality.toLowerCase()+suffix,labels:best.labels,tones:chord.pitchSet,shapes});
      });
    }
    return choices;
  }

  function puzzle(level,previous){
    const transform=level==='god';
    const types=level==='advanced'?extensions:level==='intermediate'||transform?sevenths:triads;
    const top=level==='beginner'?0:Math.floor(Math.random()*3);
    const first=1+Math.floor(Math.random()*(level==='beginner'?5:12));
    const chords=candidates(types,top,first);
    const options=[];
    for(const target of chords){
      if(transform){
        for(const source of chords){
          if(source===target)continue;
          for(const original of source.shapes){
            const minimum=Math.min(...target.shapes.map(shape=>distance(original,shape)));
            if(minimum===2)options.push({target,original,source:source.name,minimum});
          }
        }
      }else{
        for(const shape of target.shapes){
          shape.forEach((fret,i)=>{
            for(const delta of [-1,1]){
              const changed=fret+delta;
              if(changed<first||changed>=first+5||target.tones.includes(pitch(top+i,changed)))continue;
              const original=shape.slice();
              original[i]=changed;
              if(fits(original))options.push({target,original,fault:i,minimum:1});
            }
          });
        }
      }
    }
    const fresh=options.filter(option=>option.target.name!==previous);
    return {...pick(fresh.length?fresh:options),top,first};
  }

  function solved(round,frets){
    return round.target.shapes.some(shape=>distance(shape,frets)===0);
  }
  return {puzzle,solved,tuning,names,pitch};
})();
