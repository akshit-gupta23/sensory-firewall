const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// Risk is shown by shape and word, not colour alone.
const ICONS: Record<string, { color: string; label: string; svg: string }> = {
  calm: { color: "#2EC4A6", label: "Calm", svg: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12.5l3 3 5-6" fill="none" stroke="currentColor" stroke-width="2"/>' },
  moderate: { color: "#5AA9E6", label: "Moderate", svg: '<path d="M12 3l9 17H3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 10v4" stroke="currentColor" stroke-width="2"/>' },
  intense: { color: "#E5604D", label: "Intense", svg: '<rect x="4" y="4" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" stroke-width="2"/>' },
};

async function tab() { return (await chrome.tabs.query({ active: true, currentWindow: true }))[0]; }

async function render() {
  const t = await tab();
  const icon = $("icon");
  try {
    const s = await chrome.tabs.sendMessage(t?.id ?? -1, { type: "stats" });
    const worst = s.static.score <= s.live.score ? s.static : s.live;
    const i = ICONS[worst.band] ?? ICONS.moderate;
    icon.innerHTML = i.svg; icon.style.color = i.color;
    $("num").textContent = String(worst.score);
    $("band").textContent = `${i.label}. 100 is calmest.`;
    $("factors").innerHTML = "";
    for (const f of [...s.static.factors, ...s.live.factors]) {
      const li = document.createElement("li");
      li.textContent = `${f.label}: ${f.detail}`;
      $("factors").appendChild(li);
    }
    $("note").textContent = s.unanalysed
      ? `${s.unanalysed} video(s) come from another site and cannot be checked for flashing.`
      : s.videos ? `${s.videos} video(s) watched.` : "";
  } catch {
    $("num").textContent = "-";
    $("band").textContent = "This page can't be read. Try reloading it.";
    $("calm").setAttribute("disabled", "");
  }
}

async function init() {
  const s = await chrome.storage.sync.get({ profile: "photosensitive-strict", enabled: true, calm: false });
  $<HTMLInputElement>("enabled").checked = s.enabled;
  $<HTMLSelectElement>("profile").value = s.profile;
  $("calm").setAttribute("aria-pressed", String(s.calm));
  $("calm").textContent = s.calm ? "Restore motion and sound" : "Make this page static and silent";
  $("enabled").onchange = (e) => chrome.storage.sync.set({ enabled: (e.target as HTMLInputElement).checked });
  $("profile").onchange = (e) => chrome.storage.sync.set({ profile: (e.target as HTMLSelectElement).value });
  $("calm").onclick = async () => {
    const on = $("calm").getAttribute("aria-pressed") !== "true";
    await chrome.storage.sync.set({ calm: on });
    $("calm").setAttribute("aria-pressed", String(on));
    $("calm").textContent = on ? "Restore motion and sound" : "Make this page static and silent";
  };
  await render();
}
void init();
