"use client";

import * as React from "react";
import { AlertCircle, Check, Copy, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatSvg, minifySvg } from "@/lib/svg/export";
import { sanitizeSvg } from "@/lib/svg/sanitize";

export interface SvgSourcePanelProps {
  rawOriginalSvg: string;
  currentSvg: string;
  onApplyEditedSource: (sanitizedSvg: string) => void;
}

/**
 * Lightweight zero-dependency XML/SVG syntax highlighter.
 */
function highlightXmlLine(line: string, lineIndex: number) {
  const parts: React.ReactNode[] = [];
  const regex =
    /(<!--[\s\S]*?-->|<\/?[a-zA-Z0-9:_-]+|\/?>|[a-zA-Z0-9:_-]+="[^"]*")/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    key += 1;
    if (token.startsWith("<!--")) {
      parts.push(
        <span key={`${lineIndex}-${key}`} className="text-muted-foreground italic">
          {token}
        </span>
      );
    } else if (token.startsWith("<") || token === ">" || token === "/>") {
      parts.push(
        <span
          key={`${lineIndex}-${key}`}
          className="text-sky-700 dark:text-sky-400"
        >
          {token}
        </span>
      );
    } else if (token.includes("=")) {
      const eqIdx = token.indexOf("=");
      const attrName = token.slice(0, eqIdx);
      const attrVal = token.slice(eqIdx);
      parts.push(
        <span key={`${lineIndex}-${key}`}>
          <span className="text-violet-700 dark:text-violet-400">{attrName}</span>
          <span className="text-emerald-700 dark:text-emerald-400">{attrVal}</span>
        </span>
      );
    } else {
      parts.push(token);
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

export function SvgSourcePanel({
  rawOriginalSvg,
  currentSvg,
  onApplyEditedSource,
}: SvgSourcePanelProps) {
  const [sourceKind, setSourceKind] = React.useState<"edited" | "original">(
    "edited"
  );
  const [formatMode, setFormatMode] = React.useState<"formatted" | "minified">(
    "formatted"
  );
  const [isEditing, setIsEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [parseError, setParseError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const displaySource = React.useMemo(() => {
    if (sourceKind === "original") {
      return formatMode === "formatted"
        ? formatSvg(rawOriginalSvg)
        : minifySvg(rawOriginalSvg);
    }
    return formatMode === "formatted"
      ? formatSvg(currentSvg)
      : minifySvg(currentSvg);
  }, [sourceKind, formatMode, rawOriginalSvg, currentSvg]);

  const startEditing = () => {
    setSourceKind("edited");
    setDraft(formatSvg(currentSvg));
    setParseError(null);
    setIsEditing(true);
  };

  const handleApply = () => {
    const result = sanitizeSvg(draft);
    if (!result.ok) {
      setParseError(result.error);
      return;
    }
    setParseError(null);
    setIsEditing(false);
    onApplyEditedSource(result.svg);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(isEditing ? draft : displaySource);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard error
    }
  };

  const lines = React.useMemo(() => displaySource.split("\n"), [displaySource]);

  return (
    <div className="flex h-full flex-col">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border p-2">
        <div className="inline-flex rounded border border-border bg-muted/60 p-0.5">
          <button
            type="button"
            onClick={() => {
              setIsEditing(false);
              setSourceKind("edited");
            }}
            className={`rounded px-2 py-0.5 text-[11px] cursor-pointer ${
              sourceKind === "edited"
                ? "bg-background font-medium text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Edited
          </button>
          <button
            type="button"
            onClick={() => {
              setIsEditing(false);
              setSourceKind("original");
            }}
            className={`rounded px-2 py-0.5 text-[11px] cursor-pointer ${
              sourceKind === "original"
                ? "bg-background font-medium text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Original API
          </button>
        </div>

        <div className="flex items-center gap-1">
          {!isEditing && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() =>
                setFormatMode((m) =>
                  m === "formatted" ? "minified" : "formatted"
                )
              }
            >
              {formatMode === "formatted" ? "Minify" : "Format"}
            </Button>
          )}
          {!isEditing && (
            <Button variant="ghost" size="xs" onClick={startEditing}>
              <Pencil className="h-3 w-3" />
              <span>Edit</span>
            </Button>
          )}
          <Button variant="ghost" size="xs" onClick={handleCopy}>
            {copied ? (
              <Check className="h-3 w-3 text-emerald-600" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            <span>{copied ? "Copied" : "Copy"}</span>
          </Button>
        </div>
      </div>

      {sourceKind === "original" && !isEditing && (
        <div className="border-b border-border/60 bg-muted/40 px-2.5 py-1 text-[10px] text-muted-foreground">
          Unmodified original SVG markup (read-only; never rendered unsanitized).
        </div>
      )}

      {isEditing ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {parseError && (
            <div
              role="alert"
              className="flex items-start gap-1.5 border-b border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] text-destructive"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            spellCheck={false}
            className="playground-scroll flex-1 resize-none bg-background p-2.5 font-mono text-[11px] leading-relaxed text-foreground focus:outline-none"
          />
          <div className="flex items-center justify-between border-t border-border bg-panel p-2">
            <span className="text-[10px] text-muted-foreground">
              Validated &amp; sanitized on apply
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  setIsEditing(false);
                  setParseError(null);
                }}
              >
                Cancel
              </Button>
              <Button size="xs" onClick={handleApply}>
                Apply SVG
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <pre className="playground-scroll flex-1 overflow-auto bg-background p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
          <code>
            {lines.slice(0, 1200).map((line, idx) => (
              <div key={idx} className="flex gap-2.5">
                <span className="w-7 shrink-0 select-none text-right text-[10px] text-muted-foreground/60">
                  {idx + 1}
                </span>
                <span className="whitespace-pre-wrap break-all">
                  {highlightXmlLine(line, idx)}
                </span>
              </div>
            ))}
            {lines.length > 1200 && (
              <div className="mt-2 text-muted-foreground">
                … truncated preview ({lines.length.toLocaleString()} lines total;
                use Copy or Export for full markup)
              </div>
            )}
          </code>
        </pre>
      )}
    </div>
  );
}
