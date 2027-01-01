export type * from "./pierre-diff-viewer.js";
import type { ComponentProps } from "svelte";
import DiffViewer from "./DiffViewer.svelte";
import type { PierreDiffViewerOptions } from "./pierre-diff-viewer.js";
type Props = ComponentProps<typeof DiffViewer> & PierreDiffViewerOptions;
declare const PierreDiffViewer: import("svelte").Component<Props, {}, "query" | "selectedPath" | "viewMode" | "wordWrap" | "viewedPaths" | "fileViews" | "filter" | "sidebarCollapsed">;
type PierreDiffViewer = ReturnType<typeof PierreDiffViewer>;
export default PierreDiffViewer;
