import { useRef, type ReactNode } from 'react';

/** A hidden field: the phone opens its file picker from a menu or a button. */
export function useFilePicker(onFile: (file: File) => void): [field: ReactNode, pick: () => void] {
  const input = useRef<HTMLInputElement>(null);
  return [
    <input
      key="file"
      ref={input}
      type="file"
      hidden
      aria-label="Файл пакета"
      accept=".json,.txt,application/json,text/plain"
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) onFile(file);
      }}
    />,
    () => input.current?.click(),
  ];
}
