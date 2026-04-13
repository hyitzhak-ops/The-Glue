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
      className={`relative flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 transition-colors ${
        dragOver
          ? "border-accent-blue bg-accent-blue/10"
          : "border-surface-border bg-black/20 hover:border-accent-blue/50 hover:bg-black/30"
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
      <p className="text-center text-sm font-medium text-[#c9d1d9]">
        Drop Jira export <span className="text-accent-blue">.csv</span> here
      </p>
      <p className="mt-2 text-center text-xs text-[#6e7681]">
        or click to browse — Board → Export, then upload the file
      </p>
    </div>
  );
}
