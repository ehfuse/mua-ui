/**
 * 메일 목록 "일시" 머리 칸의 기간 거르기(0.4.128, 2026-12-08 사용자 지시 "이메일 목록표에서 일시에 기간필터 되게").
 *
 * 머리글을 누르면 mfc 기간 판(PeriodPanel — PeriodPicker 와 같은 판)을 머리 칸 아래 띄운다(0.4.130, 사용자 지시 "mfc 기간칸처럼").
 *   ◀ 어제 · 오늘 · 내일 ▶ / 주 · 달 / 분기 · 반기 / 해 / 전체 기간 / 시작 ~ 끝 / 취소 · 확인
 * 걸려 있으면 머리글이 강조색 + 거르기 아이콘으로 선다 — 걸린 줄 모르고 "메일이 왜 없지" 하지 않게(업무함 머리 거르기와 같은 규칙).
 * 거르는 일은 서버가 한다(date_from · date_to) — 여기서는 로컬 날짜 "YYYY-MM-DD" 만 고른다. 판은 [확인] 때만 알린다.
 */

import { useState, type MouseEvent } from "react";
import { Box, Popover } from "@mui/material";
import { HeaderFilterIcon, headerMenuAnchor } from "@ehfuse/mui-virtual-data-table";
import { PeriodPanel } from "@ehfuse/mui-form-controls";
import { t } from "../../i18n";

export interface MailDateRange {
    from: string; // "YYYY-MM-DD" · 빈 값 = 열림
    to: string;
}

interface MailDateHeadProps {
    label: string;
    value: MailDateRange;
    onChange: (range: MailDateRange) => void;
}

/** 기간 글("2026-12-01 ~ 2026-12-08") — 머리글 풍선 · 읽어 주기에 쓴다. */
const rangeText = ({ from, to }: MailDateRange) => `${from || "…"} ~ ${to || "…"}`;

export function MailDateHead({ label, value, onChange }: MailDateHeadProps) {
    const [point, setPoint] = useState<{ left: number; top: number } | null>(null);
    const active = Boolean(value.from || value.to);

    return (
        <>
            <Box
                component="button"
                type="button"
                aria-haspopup="dialog"
                aria-expanded={Boolean(point)}
                aria-label={active ? `${label} ${rangeText(value)}` : t("dateFilter")}
                title={active ? rangeText(value) : undefined}
                onClick={(event: MouseEvent<HTMLElement>) => {
                    event.stopPropagation();
                    const cell = event.currentTarget.closest("th") ?? event.currentTarget;
                    setPoint(headerMenuAnchor(cell, event.currentTarget.getBoundingClientRect().left));
                }}
                sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.5,
                    maxWidth: "100%",
                    p: 0,
                    border: "none",
                    background: "none",
                    cursor: "pointer",
                    // 머리글 글자 모양을 그대로 따른다.
                    font: "inherit",
                    color: active ? "primary.main" : "inherit",
                    fontWeight: active ? 600 : "inherit",
                    "&:hover": { color: "primary.main" },
                }}
            >
                <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {label}
                </Box>
                <HeaderFilterIcon active={active} />
            </Box>
            <Popover
                open={Boolean(point)}
                anchorReference="anchorPosition"
                anchorPosition={point ?? undefined}
                onClose={() => setPoint(null)}
                onClick={(event) => event.stopPropagation()}
                slotProps={{ paper: { sx: { mt: 0.5 } } }}
            >
                <PeriodPanel
                    value={value}
                    onCancel={() => setPoint(null)}
                    onApply={(next) => {
                        setPoint(null);
                        onChange(next);
                    }}
                />
            </Popover>
        </>
    );
}
