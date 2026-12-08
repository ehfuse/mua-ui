/**
 * 메일 목록 "일시" 머리 칸의 기간 거르기(0.4.128, 2026-12-08 사용자 지시 "이메일 목록표에서 일시에 기간필터 되게").
 *
 * 머리글을 누르면 표의 공용 머리 메뉴(VDT HeaderMenu)로 빠른 기간(오늘 · 최근 7일 · 1개월 · 3개월 · 1년)과 시작일 · 종료일 칸을 띄운다.
 * 걸려 있으면 머리글이 강조색 + 거르기 아이콘으로 선다 — 걸린 줄 모르고 "메일이 왜 없지" 하지 않게(업무함 머리 거르기와 같은 규칙).
 * 거르는 일은 서버가 한다(date_from · date_to) — 여기서는 로컬 날짜 "YYYY-MM-DD" 만 고른다.
 * 시작일 · 종료일 칸은 메뉴를 닫을 때 한 번에 건다 — 값이 바뀌면 표가 머리 칸을 다시 그려 메뉴가 닫히므로, 칸마다 걸면 종료일을 못 넣는다.
 */

import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { Box, TextField } from "@mui/material";
import { HeaderFilterIcon, HeaderMenu, HeaderMenuDivider, HeaderMenuItem, headerMenuAnchor } from "@ehfuse/mui-virtual-data-table";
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

const pad = (n: number) => String(n).padStart(2, "0");
const dayText = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** 빠른 기간 — 오늘을 끝으로 거슬러 센다. */
const PRESETS: Array<{ key: string; from: (today: Date) => Date }> = [
    { key: "dateToday", from: (d) => d },
    { key: "dateLast7Days", from: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6) },
    { key: "dateLast1Month", from: (d) => new Date(d.getFullYear(), d.getMonth() - 1, d.getDate() + 1) },
    { key: "dateLast3Months", from: (d) => new Date(d.getFullYear(), d.getMonth() - 3, d.getDate() + 1) },
    { key: "dateLast1Year", from: (d) => new Date(d.getFullYear() - 1, d.getMonth(), d.getDate() + 1) },
];

/** 짧은 기간 글("12.01 ~ 12.08") — 머리글 풍선 · 단추 이름에 쓴다. */
function rangeText({ from, to }: MailDateRange): string {
    const short = (v: string) => (v ? `${v.slice(2, 4)}.${v.slice(5, 7)}.${v.slice(8, 10)}` : "");
    return `${short(from)} ~ ${short(to)}`;
}

export function MailDateHead({ label, value, onChange }: MailDateHeadProps) {
    const [point, setPoint] = useState<{ left: number; top: number } | null>(null);
    const [draft, setDraft] = useState<MailDateRange>(value);
    const active = Boolean(value.from || value.to);
    const today = new Date();
    const todayText = dayText(today);
    const pickedPreset = PRESETS.find((p) => value.to === todayText && value.from === dayText(p.from(today)))?.key;

    const pick = (from: string, to: string) => {
        // 시작이 끝보다 뒤면 바꿔 넣는다(끝을 먼저 고르다 생긴다).
        if (from && to && from > to) [from, to] = [to, from];
        onChange({ from, to });
    };

    const closeWithDraft = () => {
        setPoint(null);
        if (draft.from !== value.from || draft.to !== value.to) pick(draft.from, draft.to);
    };

    // 메뉴의 글자 찾기(타이핑 이동)가 날짜 칸 입력을 가로채지 않게.
    const stopKeys = (event: KeyboardEvent) => {
        if (event.key === "Enter") closeWithDraft();
        if (event.key !== "Escape") event.stopPropagation();
    };

    return (
        <>
            <Box
                component="button"
                type="button"
                aria-haspopup="menu"
                aria-expanded={Boolean(point)}
                aria-label={active ? `${label} ${rangeText(value)}` : t("dateFilter")}
                title={active ? rangeText(value) : undefined}
                onClick={(event: MouseEvent<HTMLElement>) => {
                    event.stopPropagation();
                    const cell = event.currentTarget.closest("th") ?? event.currentTarget;
                    setDraft(value);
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
            <HeaderMenu open={Boolean(point)} anchorPosition={point} onClose={closeWithDraft} minWidth={240}>
                {PRESETS.map((preset) => (
                    <HeaderMenuItem
                        key={preset.key}
                        selected={pickedPreset === preset.key}
                        onClick={() => {
                            pick(dayText(preset.from(today)), todayText);
                            setPoint(null);
                        }}
                    >
                        {t(preset.key)}
                    </HeaderMenuItem>
                ))}
                <HeaderMenuDivider />
                <Box onKeyDown={stopKeys} sx={{ display: "flex", flexDirection: "column", gap: 1, px: 1.5, py: 1 }}>
                    <TextField
                        type="date"
                        size="small"
                        label={t("dateFrom")}
                        value={draft.from}
                        onChange={(event) => setDraft((d) => ({ ...d, from: event.target.value }))}
                        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: draft.to || undefined } }}
                    />
                    <TextField
                        type="date"
                        size="small"
                        label={t("dateTo")}
                        value={draft.to}
                        onChange={(event) => setDraft((d) => ({ ...d, to: event.target.value }))}
                        slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: draft.from || undefined } }}
                    />
                </Box>
                {draft.from !== value.from || draft.to !== value.to ? <HeaderMenuItem onClick={closeWithDraft}>{t("dateApply")}</HeaderMenuItem> : null}
                {active ? <HeaderMenuDivider /> : null}
                {active ? (
                    <HeaderMenuItem
                        muted
                        onClick={() => {
                            onChange({ from: "", to: "" });
                            setPoint(null);
                        }}
                    >
                        {t("dateFilterClear")}
                    </HeaderMenuItem>
                ) : null}
            </HeaderMenu>
        </>
    );
}
