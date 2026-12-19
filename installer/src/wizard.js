(() => {
  const copy = {
    ko: {
      lang: "언어",
      close: "닫기",
      location: "설치 위치",
      intro: "내 폴더의 참고 사진으로\n30초 크로키부터 27분 클래스까지 연습하세요.",
      upgrade: "새 버전으로 업데이트합니다.\n루틴과 연습 기록, 설정은 그대로 유지됩니다.",
      reinstall: "같은 버전을 다시 설치합니다.\n루틴과 연습 기록은 그대로 유지됩니다.",
      busy: "잠시만 기다려 주세요.\n보통 몇 초면 끝납니다.",
      done: "설치가 완료되었습니다.\n첫 크로키를 시작해 보세요.",
      launchError: "설치가 완료되었습니다.\n시작 메뉴에서 Croquis Timer를 열어 주세요.",
      failed: "설치를 마치지 못했습니다.\nCroquis Timer를 닫은 뒤 다시 시도해 주세요.",
      integrity: "설치 파일이 손상되었습니다.\nshrimpdev.win에서 다시 내려받아 주세요.",
      optionsError: "설치는 끝났지만 옵션을 적용하지 못했습니다.\n다시 시도하거나 그대로 닫아도 됩니다.",
      cancelled: "설치가 취소되었습니다.\n준비되면 다시 시작해 주세요.",
      newer: "이미 더 새로운 버전을 사용하고 있습니다.",
      newerTitle: "더 새로운 버전이 설치되어 있습니다",
      newerDetail: (v) => "설치된 버전(v" + v + ")을 계속 사용하세요.",
      desk: "바탕 화면 바로가기",
      deskHint: "바탕 화면에서 바로 실행합니다",
      auto: "Windows 시작 시 자동 실행",
      autoHint: "로그인하면 Croquis Timer가 열립니다",
      verify: "설치 파일 무결성 확인",
      installing: "Croquis Timer 설치",
      options: "선택한 옵션 적용",
      code: (c) => "오류 코드 " + c,
      install: "설치",
      update: "업데이트",
      again: "다시 설치",
      working: "설치 중…",
      launch: "Croquis Timer 열기",
      retry: "다시 시도",
      license: "GPL-3.0 라이선스",
      legal:
        "Croquis Timer는 GNU 일반 공중 사용 허가서 3.0(GPL-3.0-only)에 따라 배포되는 자유 소프트웨어입니다. 누구나 사용·수정·재배포할 수 있으며, 법이 허용하는 범위에서 어떠한 보증도 제공하지 않습니다. 현재 Windows 계정에만 설치되고, 참고 사진은 이 PC 밖으로 전송되지 않습니다.",
      back: "확인",
    },
    en: {
      lang: "Language",
      close: "Close",
      location: "Install location",
      intro: "Draw from reference photos in your own folders,\n30-second gestures to 27-minute classes.",
      upgrade: "Updates to the new version.\nYour routines, history and settings stay as they are.",
      reinstall: "Reinstalls this version.\nYour routines and history stay as they are.",
      busy: "Hang tight — this usually\ntakes just a few seconds.",
      done: "All set.\nReady for your first croquis.",
      launchError: "Installed.\nOpen Croquis Timer from the Start menu.",
      failed: "Setup couldn’t finish.\nClose Croquis Timer and try again.",
      integrity: "This installer is damaged.\nDownload a fresh copy from shrimpdev.win.",
      optionsError: "Installed, but your choices weren’t applied.\nTry again, or close and carry on.",
      cancelled: "Setup was cancelled.\nStart again whenever you’re ready.",
      newer: "You already have a newer version.",
      newerTitle: "A newer version is installed",
      newerDetail: (v) => "Keep using v" + v + " — no update needed.",
      desk: "Desktop shortcut",
      deskHint: "Open it straight from your desktop",
      auto: "Start with Windows",
      autoHint: "Opens Croquis Timer when you sign in",
      verify: "Verify installer integrity",
      installing: "Install Croquis Timer",
      options: "Apply your choices",
      code: (c) => "Error code " + c,
      install: "Install",
      update: "Update",
      again: "Reinstall",
      working: "Installing…",
      launch: "Open Croquis Timer",
      retry: "Try again",
      license: "GPL-3.0 License",
      legal:
        "Croquis Timer is free software released under the GNU General Public License v3.0 (GPL-3.0-only). You may use, study, modify and share it; it comes with no warranty to the extent permitted by law. Setup installs for this Windows account only, and your reference photos never leave this PC.",
      back: "Done",
    },
  };

  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const body = document.body;
  const send = (action, fields = {}) => window.ipc.postMessage(JSON.stringify({ action, ...fields }));

  const STEPS = ["verify", "installing", "options"];
  const BUSY = STEPS;
  const FATAL = ["integrity", "missing"];
  const CHOICES = ["start", "optionsError", "cancelled"];
  const DONE = ["done", "launchError"];
  // Stage-driven determinate progress on the compositor (transform: scaleX only).
  const PROGRESS = {
    verify: [0.14, "700ms", "cubic-bezier(0.23, 1, 0.32, 1)"],
    installing: [0.86, "16s", "cubic-bezier(0.08, 0.6, 0.2, 1)"],
    options: [0.95, "500ms", "cubic-bezier(0.23, 1, 0.32, 1)"],
    done: [1, "420ms", "cubic-bezier(0.23, 1, 0.32, 1)"],
  };

  root.dataset.theme = boot.theme === "light" ? "light" : "dark";
  body.classList.add("intro");

  const installed = boot.installedVersion;
  const same = !!installed && (installed === boot.version || installed === boot.version + ".0");
  const upgrade = !!installed && !same && !boot.newerInstalled;

  let lang = boot.lang === "ko" ? "ko" : "en";
  let t = copy[lang];
  let stage = "start";
  let code = 0;
  let lastBusy = "verify";

  const close = $("close");
  const go = $("btn-go");
  const goLabel = $("go-label");
  const meter = document.querySelector(".meter");
  const fill = meter.querySelector("i");
  const sheet = $("sheet");
  const steps = $("p-steps");
  const segButtons = [...document.querySelectorAll("#lang button")];

  // Version chip: "v1.1.0", or "v1.0.0 → v1.1.0" when upgrading an older install.
  $("chip").classList.toggle("upgrade", upgrade);
  $("from").textContent = upgrade ? "v" + installed : "";
  $("to").textContent = "v" + boot.version;

  const pathEl = $("path");
  pathEl.querySelector("span").textContent = boot.path;

  const toggle = (id, initial) => {
    const el = $(id);
    el.setAttribute("aria-checked", String(!!initial));
    el.onclick = () => el.setAttribute("aria-checked", String(el.getAttribute("aria-checked") !== "true"));
    return () => el.getAttribute("aria-checked") === "true";
  };
  const desktop = toggle("o-desk", boot.desktopShortcut);
  const autostart = toggle("o-auto", boot.autostart);

  function setRow(id, title, hint) {
    const row = $(id);
    row.querySelector("b").textContent = title;
    row.querySelector("small").textContent = hint;
    row.setAttribute("aria-label", title);
    row.setAttribute("aria-description", hint);
  }

  function applyLanguage(next) {
    lang = next;
    t = copy[lang];
    root.lang = lang;
    document.title = lang === "ko" ? "Croquis Timer 설치" : "Croquis Timer Setup";
    $("lang").setAttribute("aria-label", t.lang);
    segButtons.forEach((b, i) => {
      const on = b.dataset.lang === lang;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      if (on) $("lang").style.setProperty("--seg", String(i));
    });
    close.setAttribute("aria-label", t.close);
    pathEl.title = t.location + " · " + boot.path;
    setRow("o-desk", t.desk, t.deskHint);
    setRow("o-auto", t.auto, t.autoHint);
    steps.querySelectorAll("li").forEach((li) => {
      li.querySelector(".label").textContent = t[li.dataset.step];
    });
    $("n-title").textContent = t.newerTitle;
    $("n-detail").textContent = t.newerDetail(installed || "");
    $("license").textContent = t.license;
    $("legal").textContent = t.legal;
    $("back").textContent = t.back;
    render(stage, code);
  }

  function setProgress(key) {
    const target = PROGRESS[key];
    if (!target) return;
    fill.style.setProperty("--p-dur", target[1]);
    fill.style.setProperty("--p-ease", target[2]);
    fill.style.setProperty("--p", String(target[0]));
    meter.setAttribute("aria-valuenow", String(Math.round(target[0] * 100)));
  }

  function render(next, nextCode = 0) {
    stage = next;
    code = nextCode;
    const busy = BUSY.includes(next);
    const done = DONE.includes(next);
    const fatal = FATAL.includes(next);
    const choices = CHOICES.includes(next);
    const notice = next === "newer";
    const failed = !busy && !done && !choices && !notice;

    body.dataset.stage = next;
    body.dataset.busy = String(busy);
    close.disabled = busy;
    go.disabled = busy;

    $("p-options").hidden = !choices;
    $("p-notice").hidden = !notice;
    steps.hidden = choices || notice;
    steps.dataset.kind = failed ? "error" : done ? "done" : "busy";

    if (busy) lastBusy = next;
    const at = done ? STEPS.length : STEPS.indexOf(busy ? next : lastBusy);
    steps.querySelectorAll("li").forEach((li, i) => {
      li.dataset.state = i < at ? "done" : i > at ? "pending" : failed ? "error" : busy ? "active" : "done";
    });
    if (busy) setProgress(next);
    if (done) setProgress("done");
    meter.setAttribute("aria-label", t[busy ? next : lastBusy]);
    $("detail").textContent = failed && code ? t.code(code) : "";

    $("message").textContent = choices
      ? next === "start"
        ? same
          ? t.reinstall
          : upgrade
            ? t.upgrade
            : t.intro
        : t[next]
      : busy
        ? t.busy
        : notice
          ? t.newer
          : fatal
            ? t.integrity
            : t[next] || t.failed;

    const closing = fatal || notice || next === "launchError";
    go.classList.toggle("secondary", closing);
    goLabel.textContent = busy
      ? t.working
      : done && next === "done"
        ? t.launch
        : closing
          ? t.close
          : next === "optionsError" || failed
            ? t.retry
            : same
              ? t.again
              : installed
                ? t.update
                : t.install;
    if (!busy && next !== "start") go.focus({ preventScroll: true });
  }

  go.onclick = () => {
    if (go.disabled) return;
    if (stage === "done") return send("launch");
    if (FATAL.includes(stage) || stage === "newer" || stage === "launchError") return send("close");
    const options = { autostart: autostart(), desktopShortcut: desktop() };
    if (stage === "optionsError") {
      render("options");
      return send("retryOptions", options);
    }
    render("verify");
    send("install", options);
  };
  close.onclick = () => send("close");
  $("license").onclick = () => sheet.showModal();
  sheet.addEventListener("click", (e) => {
    if (e.target === sheet) {
      const r = sheet.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) sheet.close();
    }
  });

  segButtons.forEach((b) => {
    b.onclick = () => applyLanguage(b.dataset.lang);
  });
  $("lang").addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const i = segButtons.findIndex((b) => b.dataset.lang === lang);
    const next = segButtons[(i + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) + segButtons.length) % segButtons.length];
    applyLanguage(next.dataset.lang);
    next.focus();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !close.disabled && !sheet.open) send("close");
  });
  document.addEventListener("mousedown", (e) => {
    if (e.button === 0 && e.target.closest("#drag,#hero") && !e.target.closest("button")) send("drag");
  });
  document.addEventListener("contextmenu", (e) => e.preventDefault());

  window.setupUpdate = render;
  window.recheckFit = () => send("fitSize", { cssWidth: innerWidth, cssHeight: innerHeight });
  window.addEventListener("resize", window.recheckFit);

  stage = boot.newerInstalled ? "newer" : "start";
  applyLanguage(lang);
  requestAnimationFrame(window.recheckFit);
})();
