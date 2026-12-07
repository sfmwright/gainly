(function(){
  var key='gainly-theme';
  var root=document.documentElement;
  var saved;
  try{saved=localStorage.getItem(key)}catch(e){}
  var initial=saved==='dark'||saved==='light'?saved:(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  root.setAttribute('data-theme',initial);
  function updateButton(){var button=document.getElementById('themeToggle');if(!button)return;var dark=root.getAttribute('data-theme')==='dark';button.setAttribute('aria-pressed',String(dark));button.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');button.innerHTML=dark?'☀ <span>Light mode</span>':'☾ <span>Dark mode</span>'}
  document.addEventListener('DOMContentLoaded',function(){updateButton();var button=document.getElementById('themeToggle');if(button)button.addEventListener('click',function(){var next=root.getAttribute('data-theme')==='dark'?'light':'dark';root.setAttribute('data-theme',next);try{localStorage.setItem(key,next)}catch(e){}updateButton()})});
})();
