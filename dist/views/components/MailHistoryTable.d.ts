import type { MailThreadEntry } from "../../models/types";
export declare function MailHistoryTable({ title, items, currentSeq, onSelect, note, hideWho, }: {
    /** 표 위 제목 — 없으면 그리지 않는다(같은 대화 표는 제목 없이, 2026-11-03 사용자 지시). */
    title?: string;
    items: MailThreadEntry[];
    currentSeq: number;
    onSelect?: (seq: number) => void;
    /** 표 아래 작은 안내(최근 N통만 보일 때 등) */
    note?: string;
    /** 보낸 사람 칸을 뺀다 — 한 상대와 주고받은 메일 표는 상대가 정해져 있다(2026-11-03 사용자 지시). 받음 · 보냄 구분은 남는다. */
    hideWho?: boolean;
}): import("react").JSX.Element;
