(function() {
  const errors = [];
  
  window.onerror = function(msg, url, line, col, error) {
    errors.push(`Error: ${msg}\nFile: ${url}\nLine: ${line}`);
  };
  
  window.onunhandledrejection = function(e) {
    errors.push(`Promise Rejection: ${e.reason}`);
  };

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.createElement('button');
    btn.textContent = '🐞 SHOW JS LOGS';
    btn.style.cssText = 'position:fixed; top:0; left:50%; transform:translateX(-50%); z-index:999999; background:red; color:white; padding:8px 16px; font-weight:bold; border-radius:0 0 10px 10px; box-shadow:0 0 10px rgba(0,0,0,0.5); font-family:sans-serif; font-size:12px;';
    
    btn.onclick = () => {
      if (errors.length === 0) {
        alert('✅ No JavaScript errors detected.\n\nThe issue is likely an invisible CSS overlay blocking clicks (like the command palette) or a Service Worker cache issue.');
      } else {
        alert('❌ Errors caught:\n\n' + errors.join('\n\n'));
      }
    };
    
    document.body.appendChild(btn);
  });
})();
