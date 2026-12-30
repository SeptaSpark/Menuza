import { useEffect, useRef, useState } from 'react';

/** Call `focusInvalid` after setting field errors: once they are on the page, focus goes to the first one. */
export function useFocusInvalid() {
  const formRef = useRef<HTMLFormElement>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!attempt) return;
    const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    field?.focus();
    // The browser counts a field behind the sticky save bar as visible.
    field?.scrollIntoView({ block: 'center' });
  }, [attempt]);
  return { formRef, focusInvalid: () => setAttempt((count) => count + 1) };
}
