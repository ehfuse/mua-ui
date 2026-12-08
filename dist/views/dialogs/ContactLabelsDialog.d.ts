import type { MailLabel } from "../../models/types";
export declare function ContactLabelsDialog({ open, labels, onClose, onChanged, }: {
    open: boolean;
    labels: MailLabel[];
    onClose: () => void;
    onChanged: (items?: MailLabel[]) => void;
}): import("react").JSX.Element;
