if (window.isSecureContext && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .catch((error) => console.warn("TalaKip offline setup failed", error));
}

export const installState = { event: null };
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installState.event = event;
});
