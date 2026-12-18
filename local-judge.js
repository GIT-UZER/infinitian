// The in-browser AI judge was removed (Dec 2026): it froze slower computers. Pages still cached from before load this file,
// so it only frees the model it saved (about 2 GB) and does nothing else.
try{caches.keys().then(ks=>ks.filter(k=>k.startsWith('webllm')).forEach(k=>caches.delete(k))).catch(()=>{})}catch{}
