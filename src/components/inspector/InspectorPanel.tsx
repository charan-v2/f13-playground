"use client";

import * as React from "react";
import { Code2, Info, Layers, SlidersHorizontal } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LayersPanel } from "@/components/inspector/LayersPanel";
import { MetadataPanel } from "@/components/inspector/MetadataPanel";
import { PropertiesPanel } from "@/components/inspector/PropertiesPanel";
import { SvgSourcePanel } from "@/components/source-editor/SvgSourcePanel";
import type { StyleProfile } from "@/lib/styles/profiles";
import type { SvgDiagnostics } from "@/lib/svg/metadata";
import type { SvgNormalizationOptions } from "@/lib/svg/normalize";
import type { SvgNodeInfo } from "@/lib/svg/parser";
import type {
  ElementTransformState,
  GlobalTransformState,
} from "@/lib/svg/transforms";
import type { ActiveSvgDocument, InspectorTab } from "@/types/playground";

export interface InspectorPanelProps {
  activeTab: InspectorTab;
  doc: ActiveSvgDocument;
  currentSvg: string;
  rootNode: SvgNodeInfo | null;
  selectedNode: SvgNodeInfo | null;
  selectedEditorId: string | null;
  hoveredEditorId: string | null;
  selectedTransform: ElementTransformState;
  globalTransform: GlobalTransformState;
  currentDiagnostics: SvgDiagnostics;
  activeStyleProfile: StyleProfile | null;
  hasEdits: boolean;
  onTabChange: (tab: InspectorTab) => void;
  onSelectElement: (editorId: string | null) => void;
  onHoverElement: (editorId: string | null) => void;
  onUpdateAttributes: (
    editorId: string,
    updates: Record<string, string | null>
  ) => void;
  onUpdateText: (editorId: string, text: string) => void;
  onToggleVisibility: (editorId: string) => void;
  onUpdateTransform: (editorId: string, next: ElementTransformState) => void;
  onDuplicateElement: (editorId: string) => void;
  onDeleteElement: (editorId: string) => void;
  onReorderElement: (editorId: string, dir: "forward" | "backward") => void;
  onResetElement: (editorId: string) => void;
  onGlobalTransformChange: (next: GlobalTransformState) => void;
  onReplaceColorGlobally: (fromColor: string, toColor: string) => void;
  onRecolorGlobally: (color: string) => void;
  onApplyNormalization: (options: SvgNormalizationOptions) => void;
  onPrintColoringPage: () => void;
  onResetAllEdits: () => void;
  onApplyEditedSource: (sanitizedSvg: string) => void;
}

export function InspectorPanel({
  activeTab,
  doc,
  currentSvg,
  rootNode,
  selectedNode,
  selectedEditorId,
  hoveredEditorId,
  selectedTransform,
  globalTransform,
  currentDiagnostics,
  activeStyleProfile,
  hasEdits,
  onTabChange,
  onSelectElement,
  onHoverElement,
  onUpdateAttributes,
  onUpdateText,
  onToggleVisibility,
  onUpdateTransform,
  onDuplicateElement,
  onDeleteElement,
  onReorderElement,
  onResetElement,
  onGlobalTransformChange,
  onReplaceColorGlobally,
  onRecolorGlobally,
  onApplyNormalization,
  onPrintColoringPage,
  onResetAllEdits,
  onApplyEditedSource,
}: InspectorPanelProps) {
  return (
    <aside className="flex h-full flex-col border-l border-border bg-panel">
      <Tabs
        value={activeTab}
        onValueChange={(v) => onTabChange(v as InspectorTab)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="border-b border-border px-2 py-1.5">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="properties" className="gap-1 px-1.5 text-[11px]">
              <SlidersHorizontal className="h-3 w-3" />
              <span>Props</span>
            </TabsTrigger>
            <TabsTrigger value="layers" className="gap-1 px-1.5 text-[11px]">
              <Layers className="h-3 w-3" />
              <span>Layers</span>
            </TabsTrigger>
            <TabsTrigger value="source" className="gap-1 px-1.5 text-[11px]">
              <Code2 className="h-3 w-3" />
              <span>Source</span>
            </TabsTrigger>
            <TabsTrigger value="metadata" className="gap-1 px-1.5 text-[11px]">
              <Info className="h-3 w-3" />
              <span>Meta</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="properties" className="min-h-0 flex-1 overflow-hidden">
          <PropertiesPanel
            selectedNode={selectedNode}
            selectedTransform={selectedTransform}
            globalTransform={globalTransform}
            palette={currentDiagnostics.uniqueColors}
            activeStyleProfile={activeStyleProfile}
            hasEdits={hasEdits}
            onSelectElement={onSelectElement}
            onUpdateAttributes={onUpdateAttributes}
            onUpdateText={onUpdateText}
            onToggleVisibility={onToggleVisibility}
            onUpdateTransform={onUpdateTransform}
            onDuplicateElement={onDuplicateElement}
            onDeleteElement={onDeleteElement}
            onReorderElement={onReorderElement}
            onResetElement={onResetElement}
            onGlobalTransformChange={onGlobalTransformChange}
            onReplaceColorGlobally={onReplaceColorGlobally}
            onRecolorGlobally={onRecolorGlobally}
            onApplyNormalization={onApplyNormalization}
            onPrintColoringPage={onPrintColoringPage}
            onResetAllEdits={onResetAllEdits}
          />
        </TabsContent>

        <TabsContent value="layers" className="min-h-0 flex-1 overflow-hidden">
          <LayersPanel
            root={rootNode}
            selectedEditorId={selectedEditorId}
            hoveredEditorId={hoveredEditorId}
            onSelectElement={onSelectElement}
            onHoverElement={onHoverElement}
            onToggleVisibility={onToggleVisibility}
          />
        </TabsContent>

        <TabsContent value="source" className="min-h-0 flex-1 overflow-hidden">
          <SvgSourcePanel
            rawOriginalSvg={doc.rawOriginalSvg}
            currentSvg={currentSvg}
            onApplyEditedSource={onApplyEditedSource}
          />
        </TabsContent>

        <TabsContent value="metadata" className="min-h-0 flex-1 overflow-hidden">
          <MetadataPanel
            doc={doc}
            currentDiagnostics={currentDiagnostics}
            hasEdits={hasEdits}
          />
        </TabsContent>
      </Tabs>
    </aside>
  );
}
