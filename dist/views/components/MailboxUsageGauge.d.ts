import type { MailAccount } from "../../models/types";
export declare function MailboxUsageGauge({ accounts, mailAccountSeq, refreshKey, onOpenSpam, }: {
    accounts: MailAccount[];
    mailAccountSeq: number;
    refreshKey: string;
    onOpenSpam: () => void;
}): import("react").JSX.Element | null;
