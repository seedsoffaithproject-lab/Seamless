import { useState } from 'react';
import { Download, MonitorDown, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Install seamless as an app"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-blue-200 dark:border-blue-800/80 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <MonitorDown className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Install App</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                  <Download className="w-4 h-4" />
                </span>
                <h2
                  id="pwa-install-title"
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Install seamless
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-slate-600 dark:text-slate-300">
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Install <strong className="text-slate-900 dark:text-slate-100">seamless</strong> on
                your home screen or desktop dock for instant launch and offline workspace access.
              </p>

              {isIOS ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                    <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>iPhone &amp; iPad (Safari)</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-slate-300">
                    <li>
                      Tap the <Share className="inline w-3.5 h-3.5 mx-0.5" /> <strong>Share</strong>{' '}
                      button in the Safari toolbar.
                    </li>
                    <li>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </li>
                    <li>
                      Tap <strong>Add</strong> to finish installing.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                    <MonitorDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Desktop &amp; Android (Chrome / Edge)</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-slate-300">
                    <li>
                      {isInIframe
                        ? 'Open the app directly in its own browser tab (outside the embedded preview frame).'
                        : 'Click the Install icon in the browser address bar, or open the browser menu (⋮).'}
                    </li>
                    <li>
                      Select <strong>Install seamless</strong> or <strong>Add to Home screen</strong>.
                    </li>
                  </ol>
                </div>
              )}

              <div className="flex items-center justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
