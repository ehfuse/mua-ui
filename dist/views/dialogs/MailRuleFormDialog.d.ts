import type { MailRule, MailRuleFormPrefill, MailLabel, MailUserFolder, MailAccount } from "../../models/types";
interface MailRuleFormDialogProps {
    open: boolean;
    rule: MailRule | null;
    prefill?: MailRuleFormPrefill | null;
    folders: MailUserFolder[];
    sharedAccounts?: MailAccount[];
    labels?: MailLabel[];
    onFoldersChanged?: () => void;
    onLabelsChanged?: () => void;
    onClose: () => void;
    onSaved: () => void;
}
/** 규칙 폼 다이얼로그 */
export declare function MailRuleFormDialog({ open, rule, prefill, folders: folderProp, sharedAccounts, labels: labelProp, onFoldersChanged, onLabelsChanged, onClose, onSaved }: MailRuleFormDialogProps): import("react").JSX.Element;
export {};
