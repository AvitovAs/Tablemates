import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { errorMessage } from './error-message';
import styles from './Toasts.module.css';

type Run = (action: () => Promise<unknown>) => Promise<boolean>;

const RunContext = createContext<Run>(async () => false);

/** Returns a function that runs a harness call and shows its error, if any. It answers true on success. */
export function useRun(): Run {
  return useContext(RunContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const box = useRef<HTMLDivElement>(null);

  const run = useCallback<Run>(async (action) => {
    try {
      await action();
      return true;
    } catch (error) {
      setMessage(errorMessage(error));
      return false;
    }
  }, []);

  useEffect(() => {
    if (!message) return;
    // A popover sits above open dialogs, so an error is never hidden behind one.
    const element = box.current!;
    element.showPopover();
    const timer = setTimeout(() => setMessage(''), 8000);
    return () => {
      clearTimeout(timer);
      element.hidePopover();
    };
  }, [message]);

  return (
    <RunContext.Provider value={run}>
      {children}
      <div ref={box} popover="manual" role="alert" className={styles.toast}>
        <span dir="auto">{message}</span>
        <button type="button" onClick={() => setMessage('')}>
          Dismiss
        </button>
      </div>
    </RunContext.Provider>
  );
}
