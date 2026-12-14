import React, { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import "./install.css";
import { installState } from "./install-events.js";

const standalone = window.matchMedia("(display-mode: standalone)");
export function InstallApp({ className }) {
  const dialog = useRef(null);
  const [installed, setInstalled] = useState(
    () => standalone.matches || Boolean(navigator.standalone),
  );
  useEffect(() => {
    const hide = () => {
      installState.event = null;
      setInstalled(true);
    };
    window.addEventListener("appinstalled", hide);
    return () => window.removeEventListener("appinstalled", hide);
  }, []);
  if (installed) return null;

  async function install() {
    if (installState.event) {
      const prompt = installState.event;
      installState.event = null;
      try {
        await prompt.prompt();
        return;
      } catch {
        // An expired native prompt can still be followed by manual installation.
      }
    }
    dialog.current?.showModal();
  }

  return (
    <>
      <button type="button" className={className} onClick={install}>
        <Download aria-hidden="true" /> Install TalaKip
      </button>
      <dialog
        ref={dialog}
        className="install-help"
        aria-labelledby="install-title"
      >
        <img src="/icons/talakip.svg" width="60" height="60" alt="" />
        <h2 id="install-title">Install TalaKip</h2>
        <p>
          Open TalaKip from your home screen or desktop. Your books still need
          an internet connection.
        </p>
        <p>
          <strong>iPhone or iPad</strong>
          <br />
          In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App
          if shown, then tap Add.
        </p>
        <p>
          <strong>Android</strong>
          <br />
          In Chrome, open the menu and choose Add to Home screen, then Install.
        </p>
        <p>
          <strong>Desktop</strong>
          <br />
          In Chrome or Edge, use the install icon in the address bar. In Safari
          on Mac, choose File → Add to Dock.
        </p>
        <button type="button" onClick={() => dialog.current.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}
