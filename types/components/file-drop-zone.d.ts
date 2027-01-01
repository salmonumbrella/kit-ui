/** Whether a file name ends in one of the extensions in an accept list such as
 * `.vcf,.csv`, in any letter case. The list takes extensions only, not MIME
 * types. */
export declare function fileMatchesAccept(fileName: string, accept: string): boolean;
