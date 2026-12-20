"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { Download, Monitor, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type InstallGuide = {
  mobile: boolean;
  browser: string;
  steps: string[];
};

const STORAGE_KEY = "mymentor-install-guide-seen";
const InstallContext = createContext({ available: false, openGuide: () => {} });

export function usePwaInstall() {
  return useContext(InstallContext);
}

function getInstallGuide(): InstallGuide {
  const agent = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(agent) || (/Macintosh/i.test(agent) && navigator.maxTouchPoints > 1);
  if (ios) {
    return {
      mobile: true,
      browser: "iPhone or iPad · Safari",
      steps: [
        "Open My Mentor in Safari.",
        "Tap the Share icon (the square with an upward arrow), or find Share in the page menu.",
        "Choose Add to Home Screen. If available, enable Open as Web App, then tap Add.",
      ],
    };
  }

  if (/Android|Mobile/i.test(agent)) {
    return {
      mobile: true,
      browser: "Mobile · Chrome",
      steps: [
        "Open My Mentor in Chrome.",
        "Tap the three-dot menu beside the address bar.",
        "Select Install app, Install and create shortcut, or Add to Home screen. Choose Install when offered.",
      ],
    };
  }

  if (/Edg\//i.test(agent)) {
    return {
      mobile: false,
      browser: "Desktop · Microsoft Edge",
      steps: [
        "Click the three-dot menu at the top right of Edge.",
        "Under More tools, open Apps and select Install this site as an app.",
        "Confirm the installation.",
      ],
    };
  }

  if (/Macintosh.*Safari/i.test(agent) && !/Chrome|Chromium/i.test(agent)) {
    return {
      mobile: false,
      browser: "Mac · Safari",
      steps: [
        "In Safari on macOS Sonoma or newer, open the File menu or click Share.",
        "Select Add to Dock.",
        "Click Add to save My Mentor to your Dock.",
      ],
    };
  }

  return {
    mobile: false,
    browser: "Desktop · Chrome",
    steps: [
      "Open My Mentor in Chrome and click the three-dot menu at the top right.",
      "Find Cast, save, and share (or Save and share), then select Install page as app or Install My Mentor.",
      "Click Install to confirm. You can then launch My Mentor from your apps.",
    ],
  };
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [guide, setGuide] = useState<InstallGuide | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const seen = useRef(false);
  const previousFocus = useRef<HTMLElement | null>(null);

  const openGuide = useCallback(() => {
    previousFocus.current = document.activeElement as HTMLElement | null;
    seen.current = true;
    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // The in-memory flag covers browsers with storage disabled.
    }
    setIsOpen(true);
  }, []);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    function updateDisplayMode() {
      const isStandalone = standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      setInstalled(isStandalone);
      if (isStandalone) setIsOpen(false);
    }
    function onBeforeInstallPrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    }
    function onInstalled() {
      setInstalled(true);
      setInstallPrompt(null);
      setIsOpen(false);
    }
    setGuide(getInstallGuide());
    updateDisplayMode();
    try {
      seen.current = localStorage.getItem(STORAGE_KEY) === "true";
    } catch {
      // Installation guidance remains available without storage.
    }
    standalone.addEventListener("change", updateDisplayMode);
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      standalone.removeEventListener("change", updateDisplayMode);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!guide || installed || seen.current || (pathname !== "/" && pathname !== "/today")) return;
    const timer = window.setTimeout(() => {
      if (!seen.current && document.visibilityState === "visible" && !document.querySelector('[role="dialog"]')) {
        openGuide();
      }
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [guide, installed, pathname, openGuide]);

  async function installApp() {
    if (!installPrompt) return;
    setInstallPrompt(null);
    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === "accepted") {
        setInstalled(true);
        setIsOpen(false);
      }
    } catch {
      // The manual steps remain visible if the native prompt is unavailable.
    }
  }

  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          void registration.unregister();
        }
      });
      return;
    }

    void navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((registration) => registration.update());
  }, []);

  const available = guide !== null && !installed;

  return (
    <InstallContext.Provider value={{ available, openGuide }}>
      {children}
      {available && guide && (
        <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-[150] bg-[#14251b]/65 backdrop-blur-sm" />
            <Dialog.Content
              className="fixed left-1/2 top-1/2 z-[151] max-h-[calc(100dvh-2rem)] w-[calc(100%_-_2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-3xl border border-mist bg-cream p-5 text-text shadow-2xl sm:p-7"
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                previousFocus.current?.focus();
              }}
            >
              <Dialog.Close aria-label="Close installation guide" className="absolute right-3 top-3 grid size-11 place-items-center rounded-full text-muted hover:bg-mist focus-visible:outline-2 focus-visible:outline-sage">
                <X size={20} aria-hidden="true" />
              </Dialog.Close>
              <Image src="/assets/icons/pwa-192.png" alt="" width={56} height={56} className="rounded-2xl border border-mist" />
              <Dialog.Title className="mt-4 pr-8 font-serif text-2xl font-semibold text-forest sm:text-3xl">Install My Mentor</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm leading-6 text-muted">
                Keep My Mentor one tap away by adding it to your device.
              </Dialog.Description>

              <div className="mt-5 rounded-2xl border border-sage/25 bg-sand p-4">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-forest">
                  {guide.mobile ? <Smartphone size={18} aria-hidden="true" /> : <Monitor size={18} aria-hidden="true" />}
                  {guide.browser}
                </h3>
                <ol className="mt-4 space-y-3">
                  {guide.steps.map((step, index) => (
                    <li key={step} className="flex items-start gap-3 text-sm leading-6">
                      <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-forest text-xs font-semibold text-cream">{index + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {installPrompt ? (
                <div className="mt-5 grid gap-2">
                  <Button onClick={installApp} fullWidth><Download size={18} aria-hidden="true" /> Install app</Button>
                  <Dialog.Close asChild><Button variant="ghost" fullWidth>Maybe later</Button></Dialog.Close>
                </div>
              ) : (
                <Dialog.Close asChild><Button fullWidth className="mt-5">Got it</Button></Dialog.Close>
              )}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </InstallContext.Provider>
  );
}
