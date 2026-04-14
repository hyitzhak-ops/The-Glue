"use client";

import { useCallback, useRef, useState } from "react";

type Props = {
  onCsvText: (text: string, fileName: string) => void;
  disabled?: boolean;
};

export default function CsvDropZone({ onCsvText, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === "string" ? reader.result : "";
        onCsvText(text, file.name);
      };
      reader.readAsText(file);
    },
    [onCsvText]
  );

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
      onClick={() => !disabled && inputRef.current?.click()}
      onDragEnter={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (disabled) return;
        const f = e.dataTransfer.files?.[0];
        if (f) void handleFile(f);
      }}
      className={`relative flex min-h-[176px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-12 transition-all duration-200 ${
        dragOver
          ? "border-violet-400 bg-white shadow-clay"
          : "border-sky-200/90 bg-white/70 hover:border-violet-300 hover:bg-white"
      } ${disabled ? "pointer-events-none opacity-50" : ""}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-violet-100 shadow-sm ring-1 ring-white/80">
        <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
      </div>
      <p className="text-center text-sm font-semibold text-slate-900">
        Drop Jira export <span className="text-blue-600">.csv</span> here
      </p>
      <p className="mt-2 max-w-sm text-center text-xs leading-relaxed text-slate-500">
        or click to browse — Board → Export, then upload the file
      </p>
    </div>
  );
}
