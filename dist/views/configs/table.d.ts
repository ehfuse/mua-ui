import type { DataColumn } from "@ehfuse/mui-virtual-data-table";
import type { MailLabel, MailMessageListItem } from "../../models/types";
import { type MailDateRange } from "../components/MailDateHead";
export interface MailListSelection {
    checked: Set<number>;
    allChecked: boolean;
    someChecked: boolean;
    onToggle: (seq: number) => void;
    onToggleAll: () => void;
}
/** 목록 컬럼을 만든다. */
export declare function getMailColumns(onToggleStar: (row: MailMessageListItem) => void, selection: MailListSelection, search?: string, showSnippet?: boolean, labels?: MailLabel[], // 색상 라벨(config.labels) — 비어 있으면 칩을 그리지 않는다
onLabelClick?: (row: MailMessageListItem, anchorEl: HTMLElement) => void, counterpartIsRecipient?: boolean, dateFilter?: {
    value: MailDateRange;
    onChange: (range: MailDateRange) => void;
}, folderNameOf?: (row: MailMessageListItem) => string | null): DataColumn<MailMessageListItem>[];
