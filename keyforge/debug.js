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
    btn.textContent = '🐞';
    // MOVED TO BOTTOM LEFT so it doesn't block the top-right menu
    btn.style.cssText = 'position:fixed; bottom:12px; left:12px; z-index:999999; background:red; color:white; width:28px; height:28px; border-radius:50%; font-size:14px; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 6px rgba(0,0,0,0.5); cursor:pointer; border:none; padding:0; line-height:1; opacity:0.8;';
    
    btn.onclick = () => {
      if (errors.length === 0) {
        alert('✅ No JavaScript errors detected.');
      } else {
        alert('❌ Errors caught:\n\n' + errors.join('\n\n'));
      }
    };
    
    document.body.appendChild(btn);
  });
})();
