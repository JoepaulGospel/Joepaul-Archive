const $ = (id) => document.getElementById(id);
const say = (t) => ($("msg").textContent = t);

async function upload(file, type) {
  const r = await fetch("/api/sign", { method: "POST" });
  if (!r.ok) throw new Error("Sign in again (open /login in a new tab)");
  const s = await r.json(), form = new FormData();
  form.set("file", file); form.set("api_key", s.apiKey); form.set("timestamp", s.timestamp);
  form.set("folder", s.folder); form.set("signature", s.signature);
  const u = await fetch(`https://api.cloudinary.com/v1_1/${s.cloud}/${type}/upload`, { method: "POST", body: form });
  if (!u.ok) throw new Error("Upload failed");
  return (await u.json()).secure_url;
}
async function busy(text, job) {
  $("save").disabled = true; say(text);
  try { await job(); say("Done."); } catch (e) { say(e.message); }
  $("save").disabled = false;
}

$("imageFile").onchange = (e) => e.target.files[0] && busy("Uploading image…", async () => { $("image").value = await upload(e.target.files[0], "image"); });
$("clearImage").onclick = () => { $("image").value = ""; $("imageFile").value = ""; };

if ($("record")) {
  let rec;
  $("record").onclick = async () => {
    if (rec?.state === "recording") return rec.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        $("record").textContent = "● Record again";
        const blob = new Blob(chunks, { type: rec.mimeType });
        $("preview").src = URL.createObjectURL(blob);
        busy("Uploading recording…", async () => { $("audio").value = await upload(blob, "video"); });
      };
      rec.start();
      $("save").disabled = true;
      $("record").textContent = "■ Stop";
      say("Recording…");
    } catch { say("Allow microphone access to record."); }
  };
  $("transcribe").onclick = () => busy("Transcribing…", async () => {
    const r = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audio: $("audio").value }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    $("body").value = ($("body").value + "\n\n" + d.text).trim();
  });
}
