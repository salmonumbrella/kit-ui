interface Props {
    /** Extensions the app takes, such as `.vcf` or `.vcf,.csv`. */
    accept: string;
    /** What the app accepts, in words ("vCard (.vcf) files only"). */
    hint: string;
    disabled?: boolean;
    /** A picked or dropped file whose name matches `accept`. */
    onfile: (file: File) => void;
    /** A picked or dropped file whose name does not match `accept`. */
    onreject?: (file: File) => void;
    /** Several files were dropped at once, and none was taken. */
    onmultiple?: () => void;
    label?: string;
    /** Follows `label` on devices with a precise pointer. */
    dropLabel?: string;
}
declare const FileDropZone: import("svelte").Component<Props, {}, "">;
type FileDropZone = ReturnType<typeof FileDropZone>;
export default FileDropZone;
