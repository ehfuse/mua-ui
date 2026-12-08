interface MailSourceDialogProps {
    open: boolean;
    seq: number;
    onClose: () => void;
}
/** 원문 보기 창이다. */
export declare function MailSourceDialog({ open, seq, onClose }: MailSourceDialogProps): import("react").JSX.Element;
export {};
