const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// Risk is shown by shape and word, not colour alone.
const ICONS: Record<string, { label: string; svg: string }> = {
  calm: { label: "Calm", svg: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12.5l3 3 5-6" fill="none" stroke="currentColor" stroke-width="2"/>' },
  moderate: { label: "Moderate", svg: '<path d="M12 3l9 17H3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 10v4" stroke="currentColor" stroke-width="2"/>' },
  intense: { label: "Intense", svg: '<rect x="4" y="4" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" stroke-width="2"/>' },
};

async function tab() { return (await chrome.tabs.query({ active: true, currentWindow: true }))[0]; }

async function render() {
  const t = await tab();
  try {
    const s = await chrome.tabs.sendMessage(t?.id ?? -1, { type: "stats" });
    const worst = s.static.score <= s.live.score ? s.static : s.live;
    const i = ICONS[worst.band] ?? ICONS.moderate;
    $("icon").innerHTML = i.svg;
    $("card").dataset.band = worst.band;
    $("num").textContent = String(worst.score);
    $("band").textContent = i.label;
    $("factors").innerHTML = "";
    for (const f of [...s.static.factors, ...s.live.factors]) {
      const li = document.createElement("li");
      li.textContent = `${f.label}: ${f.detail}`;
      $("factors").appendChild(li);
    }
    $("note").textContent = s.unanalysed
      ? `${s.unanalysed} from other sites can't be checked`
      : s.videos ? `${s.videos} watched` : "None found";
    $("calm").removeAttribute("disabled");
  } catch {
    $("num").textContent = "-";
    $("band").textContent = "Can't read";
    $("note").textContent = "Try reloading the page";
    $("calm").setAttribute("disabled", "");
  }
}

async function init() {
  const s = await chrome.storage.sync.get({ profile: "photosensitive-strict", enabled: true, calm: false });
  const chips = document.querySelectorAll<HTMLElement>("#chips button");
  const setOn = (on: boolean) => {
    $("enabled").setAttribute("aria-pressed", String(on));
    $("enabled").setAttribute("aria-label", on ? "Protection on" : "Protection off");
    $("state").textContent = on ? "On" : "Off";
  };
  const setProfile = (p: string) => chips.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.p === p)));
  const setCalm = (on: boolean) => {
    $("calm").setAttribute("aria-pressed", String(on));
    $("calm").textContent = on ? "Restore" : "Static & silent";
  };
  setOn(s.enabled); setProfile(s.profile); setCalm(s.calm);
  $("enabled").onclick = () => {
    const on = $("enabled").getAttribute("aria-pressed") !== "true";
    setOn(on); void chrome.storage.sync.set({ enabled: on });
  };
  chips.forEach((b) => (b.onclick = () => { setProfile(b.dataset.p!); void chrome.storage.sync.set({ profile: b.dataset.p }); }));
  $("calm").onclick = async () => {
    const on = $("calm").getAttribute("aria-pressed") !== "true";
    await chrome.storage.sync.set({ calm: on }); setCalm(on);
  };
  $("refresh").onclick = () => void render();
  await render();
}
void init();
