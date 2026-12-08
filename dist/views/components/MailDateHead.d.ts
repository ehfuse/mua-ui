/**
 * 메일 목록 "일시" 머리 칸의 기간 거르기(0.4.128, 2026-12-08 사용자 지시 "이메일 목록표에서 일시에 기간필터 되게").
 *
 * 머리글을 누르면 표의 공용 머리 메뉴(VDT HeaderMenu)로 빠른 기간(오늘 · 최근 7일 · 1개월 · 3개월 · 1년)과 시작일 · 종료일 칸을 띄운다.
 * 걸려 있으면 머리글이 강조색 + 거르기 아이콘으로 선다 — 걸린 줄 모르고 "메일이 왜 없지" 하지 않게(업무함 머리 거르기와 같은 규칙).
 * 거르는 일은 서버가 한다(date_from · date_to) — 여기서는 로컬 날짜 "YYYY-MM-DD" 만 고른다.
 * 시작일 · 종료일 칸은 메뉴를 닫을 때 한 번에 건다 — 값이 바뀌면 표가 머리 칸을 다시 그려 메뉴가 닫히므로, 칸마다 걸면 종료일을 못 넣는다.
 */
export interface MailDateRange {
    from: string;
    to: string;
}
interface MailDateHeadProps {
    label: string;
    value: MailDateRange;
    onChange: (range: MailDateRange) => void;
}
export declare function MailDateHead({ label, value, onChange }: MailDateHeadProps): import("react").JSX.Element;
export {};
