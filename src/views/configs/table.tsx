import { t } from "../../i18n";
/**
 * 메일 목록 컬럼 설정 — 중요 · 상대 · 제목/미리보기 · 첨부 · 일시.
 */

import { ThreadCount } from "../components/MailMobileList";
import type { DataColumn } from "@ehfuse/mui-virtual-data-table";
import { Box, Checkbox, IconButton, Typography } from "@mui/material";
import { StarRoundedIcon } from "../../internal/icons";
import { HighlightText } from "../../internal/HighlightText";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import LabelIcon from "@mui/icons-material/Label";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";
import type { MailLabel, MailMessageListItem } from "../../models/types";
import { MailApprovalChip, MailFolderChip, MailLabelChips } from "../components/MailLabels";
import { MailDateHead, type MailDateRange } from "../components/MailDateHead";
import { formatCounterpart, formatMailListDate, scheduledPrefix, sendStateColor, sendStateLabel } from "../../utils/format";

/** 복수 선택 상태(체크박스 컬럼) */
/**
 * 체크박스 · 별/라벨 · 첨부 칸 — 단추가 칸의 좌우 안쪽 여백(14px)까지 들어가면 넘친다.
 * 표(VDT 1.19.1~)가 넘치는 칸을 "…" 로 자르게 되어 단추 옆에 "…" 가 붙었다(업무함 2026-11-18 사용자 지적) — 아이콘 칸은 안쪽 여백 없이 가운데(머리 칸 여백은 그대로).
 */
const ICON_CELL_STYLE = { textAlign: "center" } as const;
/** 노션풍 표는 칸 여백을 !important 로 주므로 style 로는 못 덮는다 — cellPadding(본문) · headerPadding(머리, VDT 1.21.0)을 준 칸만 그 여백에서 빠진다. */
const ICON_CELL_PADDING = 0;

/** 체크 칸의 체크박스 — 안쪽 여백을 빼야 머리 칸과 줄 칸의 가운데가 맞는다(업무함 TABLE_CHECK_SX 와 같은 값). */
const CHECK_SX = { p: 0, "&:hover": { bgcolor: "transparent" } } as const;

export interface MailListSelection {
    checked: Set<number>; // 선택된 seq
    allChecked: boolean; // 현재 목록 전부 선택
    someChecked: boolean; // 일부 선택
    onToggle: (seq: number) => void; // 행 토글
    onToggleAll: () => void; // 전체 토글
}

/** 목록 컬럼을 만든다. */
export function getMailColumns(
    onToggleStar: (row: MailMessageListItem) => void,
    selection: MailListSelection,
    search = "",
    showSnippet = true,
    labels: MailLabel[] = [], // 색상 라벨(config.labels) — 비어 있으면 칩을 그리지 않는다
    // 행의 라벨 단추(0.3.159) — 주면 별표 옆에 라벨 아이콘을 두고 누르면 그 메일의 라벨 메뉴를 연다(지메일처럼 한 통에 바로 단다).
    onLabelClick?: (row: MailMessageListItem, anchorEl: HTMLElement) => void,
    // 상대 칸 머리글 — 보낸편지함 · 임시보관 · 예약 메일함은 칸에 받는 사람이 보이므로 "받는 사람"(2026-11-01 사용자 지시)
    counterpartIsRecipient = false,
    // 일시 기간 거르기(0.4.128) — 주면 "일시" 머리글이 기간 메뉴를 연다.
    dateFilter?: { value: MailDateRange; onChange: (range: MailDateRange) => void },
    // 줄이 든 메일함 이름(0.4.131) — 받은편지함 검색은 사용자 메일함(「팝빌」 등)으로 옮긴 메일까지 찾으므로, 그 줄 제목 앞에 메일함 칩을 단다. null 이면 달지 않는다.
    folderNameOf?: (row: MailMessageListItem) => string | null
): DataColumn<MailMessageListItem>[] {
    return [
        {
            id: "_check",
            text: (
                <Checkbox
                    size="small"
                    checked={selection.allChecked}
                    indeterminate={!selection.allChecked && selection.someChecked}
                    onChange={selection.onToggleAll}
                    onClick={(event) => event.stopPropagation()}
                    disableRipple
                    sx={CHECK_SX}
                    inputProps={{ "aria-label": t("selectAll") }}
                />
            ),
            // 업무함 문자 주소록 표의 체크 칸과 같은 꼴(0.4.92, 2026-11-18 사용자 지시 "이메일 목록 체크도 같은 스타일로") — 칸 폭 52 · 칸 여백은 표 기본 ·
            // 체크박스 안쪽 여백 없이(체크 아이콘만, 20px) · 물결 · 호버 바탕 없이. 줄 앞 손잡이(rowDrag)가 서면 표가 이 칸 앞에 손잡이 자리를 더한다.
            width: 52,
            align: "center",
            render: (row) => (
                <Checkbox
                    size="small"
                    checked={selection.checked.has(row.seq)}
                    onChange={() => selection.onToggle(row.seq)}
                    onClick={(event) => event.stopPropagation()}
                    disableRipple
                    sx={CHECK_SX}
                    inputProps={{ "aria-label": t("select") }}
                />
            ),
        },
        {
            id: "is_starred",
            text: "",
            width: onLabelClick ? 76 : 44,
            align: "center",
            style: ICON_CELL_STYLE,
            cellPadding: ICON_CELL_PADDING,
            headerPadding: ICON_CELL_PADDING,
            render: (row) => (
                <Box sx={{ display: "inline-flex", alignItems: "center" }}>
                <IconButton
                    size="small"
                    aria-label={row.is_starred ? t("unstar") : t("star")}
                    onClick={(event) => {
                        event.stopPropagation();
                        onToggleStar(row);
                    }}
                    sx={{ p: 0.5 }}
                >
                    <StarRoundedIcon
                        sx={{
                            fontSize: 20,
                            ...(row.is_starred ? { color: "#f59e0b", fill: "currentColor" } : { color: "#94a3b8" }),
                        }}
                    />
                </IconButton>
                {onLabelClick ? (
                    <IconButton
                        size="small"
                        aria-label={t("label")}
                        onClick={(event) => {
                            event.stopPropagation();
                            onLabelClick(row, event.currentTarget);
                        }}
                        sx={{ p: 0.5 }}
                    >
                        {/* 단 라벨이 있으면 첫 라벨 색으로 채운다 — 비어 있으면 별표와 같은 회색 테두리. */}
                        {(() => {
                            const first = labels.find((label) => row.label_seqs?.includes(label.seq));
                            return first ? (
                                <LabelIcon sx={{ fontSize: 20, color: first.color || "#64748b" }} />
                            ) : (
                                <LabelOutlinedIcon sx={{ fontSize: 20, color: "#94a3b8" }} />
                            );
                        })()}
                    </IconButton>
                ) : null}
                </Box>
            ),
        },
        {
            id: "from_name",
            text: counterpartIsRecipient ? t("to") : t("from"),
            // 분할형 상세가 열려 목록이 좁아지면 보낸 사람 컬럼도 줄인다
            width: showSnippet ? 200 : 140,
            render: (row) => (
                <Typography
                    noWrap
                    sx={{ fontWeight: row.is_read ? 400 : 700, fontSize: "14px" }}
                    title={row.from_address ?? undefined}
                >
                    <HighlightText text={formatCounterpart(row)} query={search} />
                    <ThreadCount row={row} fontSize="14px" />
                </Typography>
            ),
        },
        {
            id: "subject",
            text: t("subject"),
            render: (row) => (
                <Box sx={{ minWidth: 0, display: "flex", alignItems: "baseline", gap: 1 }}>
                    {/* 색상 라벨 칩 — 지메일처럼 제목 앞. 칩이 많아도 제목 자리를 다 먹지 않게 칩마다 폭을 묶는다. */}
                    {folderNameOf?.(row) ? <MailFolderChip name={folderNameOf(row) as string} maxWidth={showSnippet ? 120 : 90} /> : null}
                    <MailLabelChips seqs={row.label_seqs} labels={labels} maxWidth={showSnippet ? 120 : 90} />
                    <Typography
                        noWrap
                        sx={{
                            fontWeight: row.is_read ? 400 : 700,
                            fontSize: "14px",
                            // 미리보기를 같이 그릴 때만 제목 폭을 제한한다(분할형 상세가 열리면 제목이 폭을 다 쓴다)
                            ...(showSnippet ? { flexShrink: 0, maxWidth: "60%" } : { minWidth: 0 }),
                        }}
                    >
                        {/* 번역본 보기 상태인 메일은 번역 제목을 보인다("원문 보기"로 되돌리면 원문 제목). */}
                        {scheduledPrefix(row.send_at)}
                        {/* 뒤에서 보내는 메일 — 보내는 중 · 발송 실패를 제목 앞에 세운다. */}
                        {sendStateLabel(row.send_state) ? (
                            <Box component="span" sx={{ color: sendStateColor(row.send_state), fontWeight: 700, mr: 0.75 }}>
                                {sendStateLabel(row.send_state)}
                            </Box>
                        ) : null}
                        {/* 결재에 실린 임시보관 메일 — 결재 중(잠김) · 승인 때 못 보냄. 라벨 칩과 같은 색 사각 칩. */}
                        <MailApprovalChip state={row.approval_state} />
                        <HighlightText text={row.translated_subject || row.subject || t("noSubject")} query={search} />
                    </Typography>
                    {showSnippet ? (
                        // 앞의 "—" 대신 간격으로 제목과 가른다(2026-10-31 사용자 지정) — 제목과 20px(줄 gap 8 + 여기 12). 업무함 게시판 표의 본문 미리보기와 같은 간격.
                        <Typography noWrap sx={{ color: "#64748b", fontSize: "13.5px", minWidth: 0, ml: 1.5 }}>
                            {row.snippet ?? ""}
                        </Typography>
                    ) : null}
                </Box>
            ),
        },
        {
            id: "has_attachment",
            text: "",
            // 칸 폭 = 클립 아이콘(20) + 칸 좌우 여백(28) — 36 이면 아이콘이 칸 밖으로 넘쳐 가운데에서 비켜 섰다(2026-11-03).
            width: 48,
            align: "center",
            style: ICON_CELL_STYLE,
            cellPadding: ICON_CELL_PADDING,
            headerPadding: ICON_CELL_PADDING,
            render: (row) =>
                row.has_attachment ? <AttachFileIcon fontSize="small" sx={{ color: "#64748b" }} /> : null,
        },
        {
            id: "date_time",
            text: dateFilter ? <MailDateHead label={t("date")} value={dateFilter.value} onChange={dateFilter.onChange} /> : t("date"),
            width: 110,
            align: "right",
            style: { textAlign: "right" },
            render: (row) => (
                <Typography noWrap sx={{ fontWeight: row.is_read ? 400 : 700, fontSize: "13.5px", color: "#111" }}>
                    {formatMailListDate(row.date_time)}
                </Typography>
            ),
        },
    ];
}
