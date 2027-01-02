// A single media timeline lets the OS play the bell without waiting for the
// page's next timer callback. It isn't a system alarm; browsers can suspend it.
const rate = 12000;
const quietSecond = new Blob([new Uint8Array(rate).fill(128)]);

export function notesFor(tone: string) {
  if (tone === "Birdsong") return [1350, 1620, 1410];
  if (tone === "Warm bell") return [330, 495];
  return [523.25, 659.25, 784];
}

// 8-bit mono PCM. Reuse the same small Blob for whole seconds instead of
// allocating a full hour of samples on the JavaScript heap.
function bellTrack(seconds: number, tone: string) {
  const bird = tone === "Birdsong";
  const notes = notesFor(tone);
  const tail = new Uint8Array(rate * (bird ? 1 : 2)).fill(128);
  const rest = Math.round(seconds * rate);
  const header = new DataView(new ArrayBuffer(44));
  const size = rest + tail.length;
  const label = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++)
      header.setUint8(offset + i, value.charCodeAt(i));
  };
  label(0, "RIFF");
  header.setUint32(4, 36 + size + (size % 2), true);
  label(8, "WAVEfmt ");
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, rate, true);
  header.setUint32(28, rate, true);
  header.setUint16(32, 1, true);
  header.setUint16(34, 8, true);
  label(36, "data");
  header.setUint32(40, size, true);
  notes.forEach((frequency, index) => {
    const start = Math.round(rate * index * (bird ? 0.21 : 0.28));
    const length = bird ? 0.19 : 1.4;
    for (let i = 0; i < rate * length; i++) {
      const t = i / rate;
      const volume = Math.min(1, t / 0.035) * Math.exp((-6 * t) / length);
      const phase = frequency * t * (bird ? 1 + 1.4 * t : 1);
      tail[start + i] += Math.round(
        (bird ? 22 : 46) * volume * Math.sin(2 * Math.PI * phase),
      );
    }
  });
  return new Blob(
    [
      header,
      ...Array(Math.floor(rest / rate)).fill(quietSecond),
      quietSecond.slice(0, rest % rate),
      tail,
      new Uint8Array(size % 2),
    ],
    { type: "audio/wav" },
  );
}

export function armBell(end: number, tone: string, failed: () => void) {
  const delay = Math.max(0, (end - Date.now()) / 1000);
  const media = new Audio();
  const url = URL.createObjectURL(bellTrack(delay, tone));
  let released = false;
  let sounded = false;
  function cancel() {
    if (released) return;
    released = true;
    media.onended = media.onerror = media.onpause = null;
    media.pause();
    media.removeAttribute("src");
    media.load();
    URL.revokeObjectURL(url);
  }
  function fail() {
    if (released) return;
    cancel();
    failed();
  }
  media.title = "STRESSCARE timer";
  media.onended = () => {
    sounded = true;
    cancel();
  };
  media.onerror = fail;
  media.onpause = () => {
    if (!media.ended && media.currentTime < delay) fail();
  };
  media.src = url;
  try {
    void media.play().catch(fail);
  } catch {
    fail();
  }
  return {
    cancel,
    finish() {
      if (sounded) return true;
      if (
        !released &&
        (media.ended ||
          media.currentTime >= delay ||
          (!media.paused &&
            media.readyState >= 3 &&
            media.currentTime >= delay - 0.35))
      ) {
        // Don't cut the bell off when the foreground UI reaches zero.
        setTimeout(cancel, 3500);
        return true;
      }
      cancel();
      return false;
    },
  };
}

export const notificationsSupported = () =>
  window.isSecureContext &&
  "Notification" in window &&
  "serviceWorker" in navigator;

export async function registerAlerts() {
  await navigator.serviceWorker.register(
    new URL("alerts.js", document.baseURI),
  );
  return navigator.serviceWorker.ready;
}

export async function notifyHidden() {
  if (
    !document.hidden ||
    !notificationsSupported() ||
    Notification.permission !== "granted"
  )
    return;
  const registration = await registerAlerts();
  if (!document.hidden) return;
  await registration.showNotification("STRESSCARE", {
    body: "Your timer has finished.",
    icon: new URL("lotus.svg", document.baseURI).href,
    silent: true,
    tag: "stresscare-finished",
  });
}
