"use client";

import * as React from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { StyleProfile } from "@/lib/styles/profiles";

export interface StyleProfileEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: StyleProfile;
  onApplyProfileChanges: (updated: StyleProfile) => void;
  onSaveCustomProfile: (profile: StyleProfile) => void;
  onDeleteCustomProfile?: (id: string) => void;
}

export function StyleProfileEditorDialog({
  open,
  onOpenChange,
  profile,
  onApplyProfileChanges,
  onSaveCustomProfile,
  onDeleteCustomProfile,
}: StyleProfileEditorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <StyleProfileEditorDialogBody
          key={profile.id}
          profile={profile}
          onClose={() => onOpenChange(false)}
          onApplyProfileChanges={onApplyProfileChanges}
          onSaveCustomProfile={onSaveCustomProfile}
          onDeleteCustomProfile={onDeleteCustomProfile}
        />
      ) : null}
    </Dialog>
  );
}

function StyleProfileEditorDialogBody({
  profile,
  onClose,
  onApplyProfileChanges,
  onSaveCustomProfile,
  onDeleteCustomProfile,
}: {
  profile: StyleProfile;
  onClose: () => void;
  onApplyProfileChanges: (updated: StyleProfile) => void;
  onSaveCustomProfile: (profile: StyleProfile) => void;
  onDeleteCustomProfile?: (id: string) => void;
}) {
  const [draft, setDraft] = React.useState<StyleProfile>(profile);
  const [newColor, setNewColor] = React.useState("#2563eb");

  const addColor = () => {
    const hex = newColor.trim().toLowerCase();
    if (!hex || draft.colorPalette.includes(hex)) return;
    setDraft((prev) => ({
      ...prev,
      colorPalette: [...prev.colorPalette, hex].slice(0, 12),
    }));
  };

  const removeColor = (hex: string) => {
    setDraft((prev) => ({
      ...prev,
      colorPalette: prev.colorPalette.filter((c) => c !== hex),
    }));
  };

  const handleSaveAsNew = () => {
    const cleanName = draft.name.trim() || "Custom Style";
    const id = draft.isBuiltIn ? `custom-${Date.now()}` : draft.id;
    const saved: StyleProfile = {
      ...draft,
      id,
      name: draft.isBuiltIn ? `${cleanName} (Custom)` : cleanName,
      isBuiltIn: false,
    };
    onSaveCustomProfile(saved);
    onClose();
  };

  const handleUseForSession = () => {
    onApplyProfileChanges(draft);
    onClose();
  };

  return (
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>Style Profile Specification</DialogTitle>
            <Badge variant={draft.isBuiltIn ? "secondary" : "default"}>
              {draft.isBuiltIn ? "Built-in" : "Saved Custom"}
            </Badge>
          </div>
          <DialogDescription>
            Define perspective, palette, outlines, shading, detail, background,
            and composition. Save custom profiles locally for reuse across
            prompts and asset collections.
          </DialogDescription>
        </DialogHeader>

        <div className="playground-scroll max-h-[68vh] space-y-3 overflow-y-auto pr-1 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Profile name
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, name: e.target.value }))
                }
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Detail level
              </label>
              <input
                type="text"
                value={draft.detailLevel}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, detailLevel: e.target.value }))
                }
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
              Perspective
            </label>
            <input
              type="text"
              value={draft.perspective}
              onChange={(e) =>
                setDraft((p) => ({ ...p, perspective: e.target.value }))
              }
              className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          {/* Palette */}
          <div className="space-y-1.5 rounded-md border border-border bg-muted/25 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Colour palette ({draft.colorPalette.length})
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Add palette colour"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0.5"
                />
                <Button type="button" variant="outline" size="xs" onClick={addColor}>
                  <Plus className="h-3 w-3" />
                  <span>Add</span>
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {draft.colorPalette.map((hex) => (
                <span
                  key={hex}
                  className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px]"
                >
                  <span
                    className="h-3 w-3 rounded-xs border border-black/15"
                    style={{ backgroundColor: hex }}
                  />
                  <span>{hex}</span>
                  <button
                    type="button"
                    onClick={() => removeColor(hex)}
                    className="text-muted-foreground hover:text-destructive cursor-pointer"
                    aria-label={`Remove ${hex}`}
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
            <input
              type="text"
              value={draft.colorPaletteDescription}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  colorPaletteDescription: e.target.value,
                }))
              }
              placeholder="Palette description for Gemini (e.g. warm earthy tones)"
              className="h-7 w-full rounded border border-border bg-background px-2 text-[11px] text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Outline style
              </label>
              <input
                type="text"
                value={draft.outlineStyle}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, outlineStyle: e.target.value }))
                }
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Shading
              </label>
              <input
                type="text"
                value={draft.shading}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, shading: e.target.value }))
                }
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Background
              </label>
              <input
                type="text"
                value={draft.background}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, background: e.target.value }))
                }
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Composition
              </label>
              <input
                type="text"
                value={draft.composition}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, composition: e.target.value }))
                }
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
          {!draft.isBuiltIn && onDeleteCustomProfile ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => {
                onDeleteCustomProfile(draft.id);
                onClose();
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          ) : (
            <span className="text-[10px] text-muted-foreground">
              Saved custom profiles persist in local browser storage.
            </span>
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleUseForSession}
            >
              Apply for session
            </Button>
            <Button type="button" size="sm" onClick={handleSaveAsNew}>
              <Save className="h-3.5 w-3.5" />
              <span>
                {draft.isBuiltIn ? "Save as custom profile" : "Save changes"}
              </span>
            </Button>
          </div>
        </div>
      </DialogContent>
  );
}
