export declare const TABBABLE_SELECTOR: string;
/** Elements whose press activates the surrounding control rather than a
 * passive descendant, including composite-widget rows that are not tabbable
 * through a native element. */
export declare const PRESS_CONTROL_SELECTOR: string;
export declare function trapFocus(surface: HTMLElement): () => void;
