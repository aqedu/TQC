// The opening screen: the school's own short film (no sound), over the app while it gets ready.
(() => {
  const box = document.getElementById("splash"), video = box.querySelector("video");
  // Coming back from Google sign-in, or an immediate reload, should not make anyone wait again.
  let recent = false;
  try { recent = Date.now() - sessionStorage.getItem("tqcSplash") < 20000; sessionStorage.setItem("tqcSplash", Date.now()); } catch (e) {}
  if (recent || /[?&#](code|access_token|error)=/.test(location.search + location.hash)) return box.remove();
  const began = Date.now();
  let gone = false, src = "";
  const ready = () => { const s = document.getElementById("status"); return !!s && s.hidden; };
  const close = () => {
    if (gone) return;
    gone = true;
    clearInterval(timer);
    box.classList.add("bye");
    setTimeout(() => { box.remove(); if (src) URL.revokeObjectURL(src); }, 450);
  };
  // Gone as soon as the app is open (after 2 seconds at least); never longer than 9 seconds.
  const timer = setInterval(() => {
    const waited = Date.now() - began;
    if (waited > 9000 || ready() && waited >= 2000) close();
  }, 100);
  box.onclick = () => { if (ready()) close(); };
  video.muted = true;
  // Fetched whole, so the copy kept for use without internet plays too.
  fetch(box.dataset.film).then(r => r.ok ? r.blob() : Promise.reject()).then(b => {
    if (gone) return;
    video.src = src = URL.createObjectURL(b);
    return video.play();
  }).catch(() => {});
})();
