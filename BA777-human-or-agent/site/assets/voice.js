// Voice for the insight card and the chatbot (BA777 Team B06).
// Speaking uses the browser's built-in speechSynthesis; voice questions use SpeechRecognition where the
// browser has it (Chrome, Edge). No external services or keys. Off until the viewer turns it on; the
// choice is remembered in localStorage. Speech only starts from a click or key press (autoplay rules).
window.B06Voice = (function () {
  const KEY = "b06-voice";
  const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let on = false;
  try { on = localStorage.getItem(KEY) === "on"; } catch (e) { /* storage blocked: stays off */ }
  const toggles = new Set();

  // Turn on-screen text into something that sounds natural: "$1.95" → "1 dollar 95".
  function money(_, sign, whole, cents) {
    let w = +whole.replace(/,/g, ""), c = cents ? Math.round(+("0." + cents) * 100) : 0;
    if (c === 100) { w += 1; c = 0; whole = w.toLocaleString("en-US"); }
    const neg = sign ? "minus " : "";
    if (w === 0 && c) return `${neg}${c} cent${c === 1 ? "" : "s"}`;
    const dollars = `${whole} dollar${w === 1 ? "" : "s"}`;
    if (!c) return neg + dollars;
    return neg + dollars + (c < 10 ? ` and ${c} cent${c === 1 ? "" : "s"}` : ` ${c}`);
  }
  function speakable(t) {
    return String(t)
      .replace(/(−|-)?\$(\d[\d,]*)(?:\.(\d{1,3}))?/g, money)
      .replace(/±\s?/g, "plus or minus ")
      .replace(/\s?(→|->)\s?/g, " to ")
      .replace(/\s·\s/g, " on ")
      .replace(/\bvs\.?\s/g, "versus ")
      .replace(/\(H\)/g, "")
      .replace(/\bH\b/g, "the human cost")
      .replace(/smolagents_code/g, "smol agents code")
      .replace(/_/g, " ")
      .replace(/GPT-(\d)/g, "G P T $1")
      .replace(/DeepSeek-V/g, "DeepSeek V")
      .replace(/Kimi-K/g, "Kimi K")
      .replace(/(\d)–(\d)/g, "$1 to $2");
  }

  function canSpeak() {
    if (!synth || !on) return false;
    const ua = navigator.userActivation;
    return !ua || ua.hasBeenActive;      // never speak before the viewer has clicked or typed
  }
  function speak(text) {
    if (!canSpeak() || !text) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(speakable(text));
    u.lang = "en-US"; u.rate = 1;
    synth.speak(u);
  }
  function stop() { if (synth) synth.cancel(); }

  function render() {
    toggles.forEach((b) => {
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", on ? "Read answers aloud: on" : "Read answers aloud: off");
      b.title = on ? "Reading aloud is on. Click to mute." : "Read answers aloud";
      b.classList.toggle("on", on);
      b.innerHTML = on
        ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8h3l4-3v10l-4-3H3z" fill="currentColor"/><path d="M13 7a4 4 0 0 1 0 6M15 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
        : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8h3l4-3v10l-4-3H3z" fill="currentColor"/><path d="M13 8l4 4M17 8l-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    });
  }
  function set(v) {
    on = v; try { localStorage.setItem(KEY, v ? "on" : "off"); } catch (e) { /* ignore */ }
    if (!v) stop();
    render();
  }
  // A speaker button: click to switch reading aloud on or off (shared by the card and the chat).
  function makeToggle(onTurnOn) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "voice-toggle";
    if (!synth) { b.hidden = true; return b; }
    b.addEventListener("click", () => { set(!on); if (on && onTurnOn) onTurnOn(); });
    toggles.add(b); render();
    return b;
  }

  // Microphone: one question per click. Returns null where the browser has no speech recognition.
  function makeMic(onText, onState) {
    if (!Rec) return null;
    const b = document.createElement("button");
    b.type = "button"; b.className = "mic-btn"; b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", "Ask by voice"); b.title = "Ask by voice (uses your browser's speech service)";
    b.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="2" width="6" height="10" rx="3" fill="currentColor"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    let rec = null;
    b.addEventListener("click", () => {
      if (rec) { rec.abort(); return; }
      stop();
      rec = new Rec(); rec.lang = "en-US"; rec.interimResults = false; rec.maxAlternatives = 1;
      let errMsg = "";
      const done = () => { rec = null; b.setAttribute("aria-pressed", "false"); b.classList.remove("listening"); onState && onState(errMsg); };
      rec.onresult = (e) => { const t = e.results[0][0].transcript; if (t) onText(t); };
      rec.onerror = (e) => { errMsg = e.error === "not-allowed" || e.error === "service-not-allowed" ? "Microphone access is blocked in this browser." : e.error === "no-speech" ? "I didn't hear a question. Try again." : e.error === "aborted" ? "" : "Voice input is not available right now."; };
      rec.onend = done;
      try { rec.start(); b.setAttribute("aria-pressed", "true"); b.classList.add("listening"); onState && onState("Listening…"); }
      catch (e) { done(); }
    });
    return b;
  }

  return { speak, stop, speakable, makeToggle, makeMic, isOn: () => on, supported: !!synth, micSupported: !!Rec };
})();
