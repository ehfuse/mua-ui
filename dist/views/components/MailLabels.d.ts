import type { MailLabel } from "../../models/types";
/**
 * 고르는 색 9가지 — 사람마다 아무 색이나 고르게 두면 칩 글자가 안 읽히는 색(연노랑 바탕에 흰 글자 등)이 생긴다.
 * 칩은 색 바탕 + 흰 글자라 흰 글자가 읽히는 진한 쪽만 둔다. 노랑만 밝은 노랑 + 검은 글자다(labelTextColor) —
 * 예전 노랑(#b45309)은 갈색에 가까워 "노랑이 노랑이 아니다" 는 지적을 받았다(2026-11-12, 0.4.76).
 */
export declare const LABEL_COLORS: {
    color: string;
    name: string;
}[];
/** 바탕색에 올릴 글자색 — 밝은 바탕(서버에 견본 밖 색이 들어온 경우)이면 진한 글자. */
export declare function labelTextColor(hex: string): string;
/** 라벨 색(빈 값이면 회색) */
export declare const labelColor: (label: Pick<MailLabel, "color">) => string;
/** 라벨 칩 — 목록 행의 제목 앞(지메일처럼 색 바탕 · 이름). 글자는 앱 규칙(14px 이상)에 맞춰 14px. */
export declare function MailLabelChip({ label, maxWidth }: {
    label: MailLabel;
    maxWidth?: number;
}): import("react").JSX.Element;
/**
 * 메일이 든 메일함 칩(0.4.131) — 받은편지함 검색 결과에서 사용자 메일함(「팝빌」 등)으로 옮겨 둔 메일을 가른다.
 * 라벨 칩과 같은 모양(14px · 사각)에 테두리만 — 색 라벨과 헷갈리지 않게 바탕은 비운다.
 */
export declare function MailFolderChip({ name, maxWidth }: {
    name: string;
    maxWidth?: number;
}): import("react").JSX.Element;
/**
 * 결재에 실린 임시보관 메일의 상태 칩 — 결재 중(파랑) · 승인 때 못 보냄(빨강). 라벨 칩과 같은 모양(색 바탕 사각 칩, 14px)
 * (업무함 2026-11-29 사용자 지시 "결재중은 색상 사각칩으로" — 글자만 칠했더니 제목과 잘 갈리지 않았다).
 */
export declare function MailApprovalChip({ state }: {
    state: string | null | undefined;
}): import("react").JSX.Element | null;
/** 메일 한 통의 라벨 칩들 — label_seqs 가운데 지금 있는 라벨만, 라벨 순서대로. */
export declare function MailLabelChips({ seqs, labels, maxWidth, }: {
    seqs: number[] | undefined;
    labels: MailLabel[];
    maxWidth?: number;
}): import("react").JSX.Element | null;
/** 라벨 색 점(탭 · 메뉴 · 관리 목록) */
/** 자동 분류 라벨인가(0.4.119) — 서버가 다는 갈래(kind). 꺼 둔 것("partner:off")은 서버가 보내지 않는다. */
export declare const isAutoLabel: (label: Pick<MailLabel, "kind">) => boolean;
/** 자동 분류를 앞으로 — 별표 · 라벨 탭보다 먼저(0.4.119). 같은 갈래 안 차례는 그대로. */
export declare function autoLabelsFirst<L extends Pick<MailLabel, "kind">>(labels: L[]): L[];
/** 라벨 표시 — 자동 분류면 갈래 아이콘, 사람이 만든 라벨이면 꼬리표(MailLabelDot). 색은 라벨 색. */
export declare function MailLabelMark({ label, size }: {
    label: Pick<MailLabel, "kind" | "color">;
    size?: number;
}): import("react").JSX.Element;
export declare function MailLabelDot({ color, size }: {
    color: string;
    size?: number;
}): import("react").JSX.Element;
/** 고른 메일들이 그 라벨을 달고 있는 정도 — 모두 · 일부 · 없음 */
export type LabelCheckState = "all" | "some" | "none";
/** 고른 메일들(label_seqs)에서 라벨마다 체크 상태를 낸다. */
export declare function labelCheckStates(rows: {
    label_seqs?: number[];
}[], labels: MailLabel[]): Map<number, LabelCheckState>;
/** 체크 상태 아이콘(라벨 색으로 칠한다) */
export declare function LabelCheckIcon({ state, color }: {
    state: LabelCheckState;
    color: string;
}): import("react").JSX.Element;
/**
 * 라벨 고르기 메뉴(머리 툴바 [라벨]) — 내 라벨마다 체크(고른 메일이 모두 달았으면 체크, 일부면 반쯤).
 * 누르면 바로 달거나 뗀다(모두 달린 것 = 떼기, 그 밖 = 모두에게 달기). 메뉴는 열어 둔 채라 여러 개를 이어 고른다.
 * 맨 아래 "새 라벨 만들기"(만들면 고른 메일에 바로 단다) · "라벨 관리".
 * 애니메이션은 없다(transitionDuration 0) — 누른 자리에서 메뉴가 늦게 따라오는 것처럼 보인다(앱 공통 규칙).
 * anchorPosition 을 주면 그 좌표에 띄운다 — 목록 행의 단추처럼 메뉴를 여는 순간 다시 그려져 사라지는 단추에 붙이면
 * MUI 가 기준점을 잃고 화면 왼쪽 위에 띄운다(2026-10-16).
 */
export declare function MailLabelMenu({ anchorEl, anchorPosition, onClose, labels, states, onToggle, onCreate, onManage, }: {
    anchorEl?: HTMLElement | null;
    anchorPosition?: {
        top: number;
        left: number;
    } | null;
    onClose: () => void;
    labels: MailLabel[];
    states: Map<number, LabelCheckState>;
    onToggle: (label: MailLabel, add: boolean) => void;
    onCreate: () => void;
    onManage?: () => void;
}): import("react").JSX.Element;
