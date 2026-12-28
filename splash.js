// The opening screen: the school's own picture and a loading bar, over the app while it gets ready.
(() => {
  const box = document.getElementById("splash");
  // Coming back from Google sign-in, or an immediate reload, should not make anyone wait again.
  let recent = false;
  try { recent = Date.now() - sessionStorage.getItem("tqcSplash") < 20000; sessionStorage.setItem("tqcSplash", Date.now()); } catch (e) {}
  if (recent || /[?&#](code|access_token|error)=/.test(location.search + location.hash)) return box.remove();
  const began = Date.now();
  let gone = false;
  const ready = () => { const s = document.getElementById("status"); return !!s && s.hidden; };
  const close = () => {
    if (gone) return;
    gone = true;
    clearInterval(timer);
    box.classList.add("bye");
    setTimeout(() => box.remove(), 450);
  };
  // Gone as soon as the app is open (after 2 seconds at least); never longer than 9 seconds.
  const timer = setInterval(() => {
    const waited = Date.now() - began;
    if (waited > 9000 || ready() && waited >= 2000) close();
  }, 100);
  box.onclick = () => { if (ready()) close(); };
})();
