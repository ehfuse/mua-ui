/**
 * 메일 목록 "일시" 머리 칸의 기간 거르기(0.4.128, 2026-12-08 사용자 지시 "이메일 목록표에서 일시에 기간필터 되게").
 *
 * 머리글을 누르면 mfc 기간 판(PeriodPanel — PeriodPicker 와 같은 판)을 머리 칸 아래 띄운다(0.4.130, 사용자 지시 "mfc 기간칸처럼").
 *   ◀ 어제 · 오늘 · 내일 ▶ / 주 · 달 / 분기 · 반기 / 해 / 전체 기간 / 시작 ~ 끝 / 취소 · 확인
 * 걸려 있으면 머리글이 강조색 + 거르기 아이콘으로 선다 — 걸린 줄 모르고 "메일이 왜 없지" 하지 않게(업무함 머리 거르기와 같은 규칙).
 * 거르는 일은 서버가 한다(date_from · date_to) — 여기서는 로컬 날짜 "YYYY-MM-DD" 만 고른다. 판은 [확인] 때만 알린다.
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
