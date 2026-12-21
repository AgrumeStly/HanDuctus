(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const {manifest, makeLine, reference} = InkGeometry;
  const {lines, source: {imageSize: [w,h]}} = manifest;
  const ref = el("source").getContext("2d", {willReadFrequently: true});
  ref.putImageData(new ImageData(reference(), w, h), 0, 0);
  const expected = ref.getImageData(0, 0, w, h).data;
  const ctx = el("frame").getContext("2d", {willReadFrequently: true});
  const loaded = new Set();
  const seconds = ms => (ms/1000).toFixed(3);
  const report = error => { el("error").textContent = error.message; };

  function loadLine(line) {
    const tile = makeLine(line);
    loaded.add(line.id);
    el("loaded").textContent = "回放已載入 " + loaded.size + " / " + lines.length + " 行";
    return tile;
  }

  function compare() {
    const actual = ctx.getImageData(0, 0, w, h).data;
    let count = 0;
    for (let i = 0; i < actual.length; i += 4) {
      if (actual[i] !== expected[i] || actual[i+1] !== expected[i+1] ||
          actual[i+2] !== expected[i+2] || actual[i+3] !== expected[i+3]) count++;
    }
    return count;
  }

  function refresh(ms, playing) {
    const index = lines.findLastIndex(line => line.startMs <= ms);
    const local = ms - lines[index].startMs;
    const stage = local < 2200 ? "第一道弧" : local < 2300 ? "停頓" :
      ms < lines[index].endMs ? "第二道弧" : index === lines.length-1 ? "完筆" : "換行";
    el("phase").textContent = "第 " + (index+1) + " 行　·　" + stage;
    el("play").classList.toggle("running", playing);
    el("play").textContent = playing ? "暫停" : ms === player.durationMs ? "重播" : "播放";
    el("time").textContent = seconds(ms);
    el("position").value = Math.round(ms);
    el("position").setAttribute("aria-valuetext", seconds(ms) + " 秒");
    for (const button of document.querySelectorAll("[data-ms]")) {
      button.classList.toggle("active", Number(button.dataset.ms) === ms);
    }
    el("diff").textContent = playing ? "暫停後比對像素" :
      "與來源圖相差 " + compare().toLocaleString("zh-Hant") + " 像素";
  }

  const player = InkPlayback.mount(el("frame"), manifest, loadLine, refresh, report);
  el("position").max = player.durationMs;
  el("end").dataset.ms = player.durationMs;
  el("total").textContent = " / " + seconds(player.durationMs) + " s";
  el("play").onclick = () => player.playing ? player.pause() : player.play().catch(report);
  el("restart").onclick = async () => {
    try { if (await player.seek(0)) await player.play(); } catch (error) { report(error); }
  };
  el("position").oninput = event => player.seek(event.target.valueAsNumber).catch(report);
  for (const button of document.querySelectorAll("[data-ms]")) {
    button.onclick = () => player.seek(Number(button.dataset.ms)).catch(report);
  }
  const speeds = document.querySelectorAll("[data-rate]");
  for (const button of speeds) {
    button.onclick = () => {
      player.setRate(Number(button.dataset.rate));
      for (const item of speeds) item.setAttribute("aria-pressed", String(button === item));
    };
  }
  player.seek(7189).catch(report);
})();
